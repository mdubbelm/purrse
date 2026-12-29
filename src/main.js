/**
 * Purrse - Main App
 */

import './styles/main.css';
import JsBarcode from 'jsbarcode';
import { addCard, addCards, getAllCards, getCard, updateCard, toggleFavorite, deleteCard } from './services/db.js';
import { QR, SCANFORMATEN, tekenPogingen } from './services/barcode.js';
import { createQr } from './services/qr.js';
import { createBackup, backupFileName, parseBackup, newCards } from './services/backup.js';
import { hexToRgb, needsLightText } from './services/color.js';
import { detectStore } from './data/stores.js';
import { version as APP_VERSION } from '../package.json';

// Hoe lang het kattenintro blijft staan (alleen zonder pasjes)
const INTRO_MS = 2200;

// Vanaf zoveel pasjes is zoeken sneller dan kijken
const SEARCH_FROM = 8;

// DOM elementen
const splash = document.getElementById('splash');
const playIntroBtn = document.getElementById('play-intro-btn');
const main = document.getElementById('main');
const addBtn = document.getElementById('add-btn');
const addFormScreen = document.getElementById('add-form-screen');
const closeFormBtn = document.getElementById('close-form-btn');
const addCardForm = document.getElementById('add-card-form');
const formTitle = document.getElementById('form-title');
const formSubmitBtn = document.getElementById('form-submit-btn');
const headerCat = document.getElementById('header-cat');
const cardsList = document.getElementById('cards-list');
const searchBox = document.getElementById('search-box');
const searchInput = document.getElementById('search-input');
const noResults = document.getElementById('no-results');
const listStatus = document.getElementById('list-status');
const emptyState = document.getElementById('empty-state');

// Barcode scherm elementen
const barcodeScreen = document.getElementById('barcode-screen');
const backBtn = document.getElementById('back-btn');
const barcodeSvg = document.getElementById('barcode-svg');
const barcodeCardName = document.getElementById('barcode-card-name');
const barcodeNumber = document.getElementById('barcode-number');
const barcodeError = document.getElementById('barcode-error');
const favoriteCardBtn = document.getElementById('favorite-card-btn');
const editCardBtn = document.getElementById('edit-card-btn');
const deleteCardBtn = document.getElementById('delete-card-btn');

// Scanner elementen
const openScannerBtn = document.getElementById('open-scanner-btn');
const scannerScreen = document.getElementById('scanner-screen');
const closeScannerBtn = document.getElementById('close-scanner-btn');

// Color picker elementen
const colorPicker = document.getElementById('color-picker');
const colorCustomRadio = document.getElementById('color-custom');
const colorCustomSwatch = document.querySelector('.color-swatch-custom');

// Form input elementen
const cardNameInput = document.getElementById('card-name');
const cardBarcodeInput = document.getElementById('card-barcode');
const typeBarcodeRadio = document.getElementById('type-barcode');
const typeQrRadio = document.getElementById('type-qr');

// Settings scherm elementen
const settingsBtn = document.getElementById('settings-btn');
const settingsScreen = document.getElementById('settings-screen');
const closeSettingsBtn = document.getElementById('close-settings-btn');
const appVersionEl = document.getElementById('app-version');
const checkUpdateBtn = document.getElementById('check-update-btn');
const updateStatusEl = document.getElementById('update-status');

// Reservekopie elementen
const exportBtn = document.getElementById('export-btn');
const importBtn = document.getElementById('import-btn');
const importFile = document.getElementById('import-file');
const backupStatus = document.getElementById('backup-status');

// Update banner elementen
const updateBanner = document.getElementById('update-banner');
const updateBtn = document.getElementById('update-btn');
const dismissUpdateBtn = document.getElementById('dismiss-update-btn');

// Scanner instance
let html5QrCode = null;
let scanSession = 0; // Verandert bij openen en sluiten, zodat een late camerastart zichzelf stopt

// Herkomst van de code in het formulier (scan of bestaand pasje). Het invoerveld
// laat regeleinden weg, dus de echte code onthouden we hier apart.
let codeSource = null; // { barcode, scanFormat, shown }

// Houdt het scherm aan zolang de streepjescode in beeld is
let wakeLock = null;

let introTimer = null;

// Service Worker update state
let waitingServiceWorker = null;
let swRegistration = null;

// Huidig getoonde kaart
let currentCardId = null;
let currentCardFavorite = false;

// Pasje dat in het formulier bewerkt wordt, of null bij een nieuw pasje
let editingCard = null;

// App starten
document.addEventListener('DOMContentLoaded', () => {
  headerCat.append(document.querySelector('.cat-icon').cloneNode(true));
  headerCat.addEventListener('click', () => playAnimations(headerCat));
  start();

  // Kattenintro: tik ergens om over te slaan
  splash.addEventListener('click', closeIntro);
  playIntroBtn.addEventListener('click', () => {
    closeSettings();
    showIntro();
  });

  // Event listeners
  addBtn.addEventListener('click', openForm);
  document.getElementById('empty-add-btn').addEventListener('click', openForm);
  document.getElementById('empty-import-btn').addEventListener('click', openSettings);
  searchInput.addEventListener('input', filterCards);
  closeFormBtn.addEventListener('click', closeForm);
  addCardForm.addEventListener('submit', handleSubmit);

  // Scanner
  openScannerBtn.addEventListener('click', openScanner);
  closeScannerBtn.addEventListener('click', closeScanner);

  // Color picker
  colorPicker.addEventListener('input', handleColorPickerChange);
  colorPicker.addEventListener('click', (e) => {
    e.stopPropagation(); // Voorkom dat radio wordt getriggerd
    colorCustomRadio.checked = true;
  });

  // Barcode scherm sluiten via terug-knop
  backBtn.addEventListener('click', closeBarcodeAndRefresh);

  // Favoriet toggle op barcode scherm
  favoriteCardBtn.addEventListener('click', handleToggleFavorite);

  // Pasje bewerken
  editCardBtn.addEventListener('click', handleEditCard);

  // Pasje verwijderen
  deleteCardBtn.addEventListener('click', handleDeleteCard);

  // Escape toets sluit schermen
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!splash.classList.contains('hidden')) {
        closeIntro();
      } else if (!scannerScreen.classList.contains('hidden')) {
        closeScanner();
      } else if (!settingsScreen.classList.contains('hidden')) {
        closeSettings();
      } else if (!barcodeScreen.classList.contains('hidden')) {
        closeBarcodeAndRefresh();
      } else if (!addFormScreen.classList.contains('hidden')) {
        closeForm();
      }
    }
  });

  // Store detectie bij barcode invoer
  cardBarcodeInput.addEventListener('input', handleBarcodeInput);
  typeBarcodeRadio.addEventListener('change', updateCodeKeyboard);
  typeQrRadio.addEventListener('change', updateCodeKeyboard);

  // Het systeem laat de wake lock los zodra de app naar de achtergrond gaat
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && currentCardId) keepScreenOn();
  });

  // Settings scherm
  settingsBtn?.addEventListener('click', openSettings);
  closeSettingsBtn?.addEventListener('click', closeSettings);
  checkUpdateBtn?.addEventListener('click', checkForUpdates);

  // Reservekopie
  exportBtn.addEventListener('click', exportCards);
  importBtn.addEventListener('click', () => importFile.click());
  importFile.addEventListener('change', importCards);

  // Update banner
  updateBtn?.addEventListener('click', applyUpdate);
  dismissUpdateBtn?.addEventListener('click', dismissUpdateBanner);

  // Toon versienummer in settings
  if (appVersionEl) {
    appVersionEl.textContent = APP_VERSION;
  }

  // Registreer Service Worker met update detectie
  registerServiceWorker();
});

/**
 * Toon meteen de pasjes. Alleen wie er nog geen heeft, krijgt het kattenintro:
 * aan de kassa moet niets tussen de app en de streepjescode zitten.
 */
async function start() {
  const cards = await loadCards();
  if (!cards) return;

  if (cards.length === 0) {
    showIntro();
  } else {
    playAnimations(headerCat);
    protectStorage();
  }
}

/**
 * Speel de animaties binnen een element (opnieuw) af.
 * iOS-Safari start ze niet als het element in dezelfde stap zichtbaar wordt.
 * Daarom eerst laten opmaken en pas dan de klasse met de animaties zetten.
 */
function playAnimations(element) {
  element.classList.remove('playing');
  element.getBoundingClientRect();
  element.classList.add('playing');
}

/**
 * Speel het kattenintro
 */
function showIntro() {
  splash.classList.remove('hidden', 'leaving');
  playAnimations(splash);
  main.inert = true;
  clearTimeout(introTimer);
  introTimer = setTimeout(fadeIntro, INTRO_MS);
}

/**
 * Laat het kattenintro rustig uitfaden als het klaar is
 */
function fadeIntro() {
  splash.classList.add('leaving');
  introTimer = setTimeout(closeIntro, 250);
}

/**
 * Ga direct naar de pasjes, zonder overgang
 */
function closeIntro() {
  clearTimeout(introTimer);
  main.inert = false;
  splash.classList.add('hidden');
  splash.classList.remove('playing');
}

/**
 * Vraag de browser om de pasjes niet op te ruimen bij weinig opslagruimte
 */
function protectStorage() {
  navigator.storage?.persist?.().catch(() => {});
}

/**
 * Open het formulier scherm
 */
function openForm() {
  formTitle.textContent = editingCard ? 'Pasje bewerken' : 'Nieuw pasje';
  formSubmitBtn.textContent = editingCard ? 'Opslaan' : 'Pasje toevoegen';
  addFormScreen.classList.remove('hidden');
  // Kleine delay voor focus zodat het werkt na screen transitie
  setTimeout(() => {
    document.getElementById('card-name').focus();
  }, 100);
}

/**
 * Sluit het formulier scherm
 */
function closeForm() {
  addFormScreen.classList.add('hidden');
  addCardForm.reset();
  updateCodeKeyboard();
  codeSource = null;
  // Reset custom color swatch
  colorCustomSwatch.style.setProperty('--custom-color', '');

  // Bewerken begon op het pasje, dus daar ook weer terug
  const card = editingCard;
  editingCard = null;
  if (card) showBarcode(card);
}

/**
 * Bewerk het pasje dat in beeld is
 */
async function handleEditCard() {
  const id = currentCardId;
  const card = await getCard(id);
  if (!card || currentCardId !== id) return; // Intussen al teruggegaan

  closeBarcode();
  editingCard = card;
  cardNameInput.value = card.name;
  fillCode(card.barcode, card.scanFormat);
  selectColor(card.color);
  openForm();
}

/**
 * Handle color picker change
 */
function handleColorPickerChange(e) {
  const color = e.target.value;
  colorCustomSwatch.style.setProperty('--custom-color', color);
  colorCustomRadio.checked = true;
}

/**
 * Formulier verzenden
 */
async function handleSubmit(e) {
  e.preventDefault();

  const formData = new FormData(addCardForm);
  let selectedColor = formData.get('color');

  // Als custom kleur geselecteerd, gebruik de color picker waarde
  if (selectedColor === 'custom') {
    selectedColor = colorPicker.value;
  }

  const cardData = {
    name: formData.get('name').trim(),
    barcode: formData.get('barcode').trim(),
    color: selectedColor
  };

  const isQr = formData.get('codeType') === 'qr';
  cardData.scanFormat = isQr ? QR : null;

  // Niets aan de code veranderd: de oorspronkelijke code en soort behouden
  if (codeSource?.shown === cardData.barcode && isQr === (codeSource.scanFormat === QR)) {
    cardData.barcode = codeSource.barcode;
    cardData.scanFormat = codeSource.scanFormat;
  }

  if (!cardData.name || !cardData.barcode) {
    alert('Vul alle velden in');
    return;
  }

  try {
    if (editingCard) {
      editingCard = await updateCard({ ...editingCard, ...cardData });
    } else {
      await addCard(cardData);
    }
    closeForm();
    loadCards();
    protectStorage();
  } catch (error) {
    console.error('Fout bij opslaan:', error);
    alert('Er ging iets mis bij het opslaan');
  }
}

/**
 * Laad en toon alle pasjes
 *
 * @returns {Promise<Array|null>} De pasjes, of null als laden mislukte
 */
async function loadCards() {
  try {
    const cards = await getAllCards();
    renderCards(cards);
    return cards;
  } catch (error) {
    console.error('Fout bij laden:', error);
    alert('Je pasjes konden niet worden geladen. Sluit Purrse en open de app opnieuw.');
    return null;
  }
}

/**
 * Zet de pasjes in beeld: favorieten bovenaan, de rest op alfabet
 */
function renderCards(cards) {
  emptyState.classList.toggle('hidden', cards.length > 0);

  const showSearch = cards.length >= SEARCH_FROM;
  searchBox.classList.toggle('hidden', !showSearch);
  if (!showSearch) searchInput.value = '';

  // Alleen bij dezelfde naam is een stukje nummer nodig om ze uit elkaar te houden
  const names = cards.map(card => card.name.toLowerCase());
  const isDuplicate = card => names.filter(name => name === card.name.toLowerCase()).length > 1;

  const favorites = cards.filter(card => card.favorite);
  const others = cards.filter(card => !card.favorite);
  const groups = [
    { title: 'Favorieten', cards: favorites },
    { title: favorites.length > 0 ? 'Andere pasjes' : 'Je pasjes', cards: others }
  ].filter(group => group.cards.length > 0);

  cardsList.replaceChildren(...groups.map(group => {
    const section = document.createElement('section');
    const heading = document.createElement('h2');
    heading.className = 'cards-heading';
    heading.textContent = group.title;

    const list = document.createElement('ul');
    list.className = 'cards-grid';
    list.append(...group.cards.map(card => createCardElement(card, isDuplicate(card))));

    section.append(heading, list);
    return section;
  }));

  filterCards();
}

/**
 * Toon alleen pasjes waarvan de naam bij de zoekterm past
 */
function filterCards() {
  const normalize = text => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const query = normalize(searchInput.value.trim());
  let matches = 0;

  cardsList.querySelectorAll('section').forEach(section => {
    let inSection = 0;
    section.querySelectorAll('.card-item').forEach(item => {
      const isMatch = normalize(item.querySelector('.card-name').textContent).includes(query);
      item.classList.toggle('hidden', !isMatch);
      if (isMatch) inSection++;
    });
    section.classList.toggle('hidden', inSection === 0);
    matches += inSection;
  });

  noResults.classList.toggle('hidden', !query || matches > 0);
}

/**
 * Maak een pasje voor het overzicht
 */
function createCardElement(card, showNumber) {
  const item = document.createElement('li');
  item.className = `card-item ${needsLightText(card.color) ? 'light-text' : 'dark-text'}`;
  item.dataset.id = card.id;
  item.style.backgroundColor = card.color;

  item.innerHTML = `
    <button type="button" class="card-open">
      <span class="card-name">${escapeHtml(card.name)}</span>
      ${showNumber ? `<span class="card-number">nr. …${escapeHtml(card.barcode.slice(-4))}</span>` : ''}
    </button>
    <button type="button" class="card-favorite" aria-pressed="${card.favorite}">
      <svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
    </button>
  `;

  item.querySelector('.card-open').addEventListener('click', () => showBarcode(card));

  const favoriteBtn = item.querySelector('.card-favorite');
  favoriteBtn.setAttribute('aria-label', `${card.name} als favoriet`);
  favoriteBtn.addEventListener('click', async () => {
    await toggleFavorite(card.id);
    await loadCards();
    // Het pasje is verplaatst: focus en melding gaan mee
    cardsList.querySelector(`[data-id="${CSS.escape(card.id)}"] .card-favorite`)?.focus({ preventScroll: true });
    listStatus.textContent = card.favorite ? `${card.name} is geen favoriet meer` : `${card.name} staat bij je favorieten`;
  });

  return item;
}

/**
 * Toon barcode scherm
 */
function showBarcode(card) {
  // Vul de gegevens in
  barcodeCardName.textContent = card.name;
  barcodeNumber.textContent = card.barcode;

  const isQr = card.scanFormat === QR;
  barcodeScreen.classList.toggle('shows-qr', isQr);
  barcodeSvg.setAttribute('aria-label', isQr ? 'QR-code' : 'Streepjescode');
  const drawn = isQr ? drawQr(card) : drawBarcode(card);
  barcodeSvg.parentElement.classList.toggle('hidden', !drawn);
  barcodeError.classList.toggle('hidden', drawn);

  // Bewaar card gegevens
  currentCardId = card.id;
  currentCardFavorite = card.favorite;
  updateFavoriteButton();

  // Toon barcode scherm
  barcodeScreen.classList.remove('hidden');
  main.inert = true;
  backBtn.focus({ preventScroll: true });
  keepScreenOn();

  // Update lastUsed
  updateLastUsed(card.id);
}

/**
 * Teken de QR-code
 *
 * @returns {boolean} Of er een QR-code staat
 */
function drawQr(card) {
  try {
    const { size, path } = createQr(card.barcode);
    ['width', 'height', 'style', 'x', 'y'].forEach(name => barcodeSvg.removeAttribute(name)); // Van een vorige streepjescode
    barcodeSvg.setAttribute('viewBox', `0 0 ${size} ${size}`);
    barcodeSvg.innerHTML = `<path d="${path}" fill="#000000" shape-rendering="crispEdges"/>`;
    return true;
  } catch (error) {
    console.warn('Purrse: past niet in een QR-code:', error);
    return false;
  }
}

/**
 * Teken de streepjescode, met een terugval als de eerste soort niet past
 *
 * @returns {boolean} Of er een streepjescode staat
 */
function drawBarcode(card) {
  for (const { waarde, formaat } of tekenPogingen(card.barcode, card.scanFormat)) {
    try {
      JsBarcode(barcodeSvg, waarde, {
        format: formaat,
        width: 2,
        height: 100,
        displayValue: false,
        background: 'transparent',
        lineColor: '#000000',
        margin: 10
      });
      return true;
    } catch (error) {
      console.warn(`Purrse: past niet als ${formaat}:`, error);
    }
  }
  return false;
}

/**
 * Houd het scherm aan terwijl de kassa scant (niet elke browser kan dit)
 */
async function keepScreenOn() {
  if (wakeLock && !wakeLock.released) return;
  try {
    wakeLock = await navigator.wakeLock?.request('screen');
    if (!currentCardId) releaseScreen(); // Intussen al gesloten
  } catch {
    wakeLock = null;
  }
}

/**
 * Laat het scherm weer gewoon uitgaan
 */
function releaseScreen() {
  wakeLock?.release().catch(() => {});
  wakeLock = null;
}

/**
 * Sluit barcode scherm
 */
function closeBarcode() {
  barcodeScreen.classList.add('hidden');
  main.inert = false;
  releaseScreen();
  currentCardId = null;
  currentCardFavorite = false;
}

/**
 * Sluit barcode scherm en ververs de lijst
 */
function closeBarcodeAndRefresh() {
  closeBarcode();
  loadCards();
}

/**
 * Open de scanner
 */
async function openScanner() {
  // Check of camera API beschikbaar is
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    alert('Camera wordt niet ondersteund in deze browser.');
    return;
  }

  scannerScreen.classList.remove('hidden');
  const session = ++scanSession;
  const isClosed = () => session !== scanSession;

  try {
    // Vraag eerst expliciet camera permissie
    await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      .then(stream => {
        // Stop de stream direct, html5-qrcode maakt zijn eigen stream
        stream.getTracks().forEach(track => track.stop());
      });

    // Pas laden als er gescand wordt: voor het tonen van een pasje is dit niet nodig
    const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import('html5-qrcode');
    if (isClosed()) return;

    const scanner = new Html5Qrcode('scanner-viewport', {
      formatsToSupport: Object.keys(SCANFORMATEN).map(name => Html5QrcodeSupportedFormats[name]),
      verbose: false
    });
    html5QrCode = scanner;

    await scanner.start(
      { facingMode: 'environment' }, // Gebruik achter-camera
      {
        fps: 10,
        // Hoog genoeg voor een QR-code, breed genoeg voor een lange streepjescode
        qrbox: (width, height) => ({
          width: Math.max(50, Math.floor(Math.min(width * 0.85, 340))),
          height: Math.max(50, Math.floor(Math.min(height * 0.8, 250)))
        })
      },
      (decodedText, result) => {
        if (!isClosed()) onScanSuccess(decodedText, result);
      },
      onScanFailure
    );

    // Gesloten terwijl de camera nog opstartte: alsnog uitzetten
    if (isClosed()) await scanner.stop();
  } catch (err) {
    if (isClosed()) return;
    console.error('Camera starten mislukt:', err);

    let message = 'Kon camera niet starten.';
    if (err.name === 'NotAllowedError') {
      message = 'Camera toegang geweigerd. Geef toestemming in je browserinstellingen.';
    } else if (err.name === 'NotFoundError') {
      message = 'Geen camera gevonden op dit apparaat.';
    } else if (err.name === 'NotReadableError') {
      message = 'Camera is in gebruik door een andere app.';
    }

    alert(message);
    closeScanner();
  }
}

/**
 * Sluit de scanner
 */
async function closeScanner() {
  scanSession++;
  scannerScreen.classList.add('hidden');

  const scanner = html5QrCode;
  html5QrCode = null;
  try {
    await scanner?.stop();
  } catch (err) {
    console.warn('Scanner stoppen mislukt:', err);
  }
}

/**
 * Verwerk gescande barcode
 */
function onScanSuccess(decodedText, result) {
  // Stop scanner en sluit scherm
  closeScanner();

  const scanFormat = SCANFORMATEN[result?.result?.format?.formatName] ?? null;
  const code = scanFormat === QR ? decodedText : decodedText.trim();

  // Vul de code in het formulier in en herken de winkel
  fillCode(code, scanFormat);
  recognizeStore(code);

  // Focus op naam veld
  cardNameInput.focus();
}

/**
 * Zet een code met de juiste soort in het formulier
 */
function fillCode(barcode, scanFormat) {
  cardBarcodeInput.value = barcode;
  (scanFormat === QR ? typeQrRadio : typeBarcodeRadio).checked = true;
  updateCodeKeyboard();
  codeSource = { barcode, scanFormat, shown: cardBarcodeInput.value.trim() };
}

/**
 * Cijfertoetsen voor een streepjescode, alle toetsen voor een QR-code
 */
function updateCodeKeyboard() {
  cardBarcodeInput.inputMode = typeQrRadio.checked ? 'text' : 'numeric';
}

/**
 * Scanner fout (wordt vaak aangeroepen, negeer)
 */
function onScanFailure() {
  // Negeer - dit gebeurt continu als er geen barcode in beeld is
}

/**
 * Update favoriet knop uiterlijk
 */
function updateFavoriteButton() {
  if (currentCardFavorite) {
    favoriteCardBtn.classList.add('is-favorite');
    favoriteCardBtn.setAttribute('aria-label', 'Verwijder uit favorieten');
  } else {
    favoriteCardBtn.classList.remove('is-favorite');
    favoriteCardBtn.setAttribute('aria-label', 'Voeg toe aan favorieten');
  }
}

/**
 * Toggle favoriet status van huidig pasje
 */
async function handleToggleFavorite() {
  if (!currentCardId) return;

  try {
    await toggleFavorite(currentCardId);
    currentCardFavorite = !currentCardFavorite;
    updateFavoriteButton();
  } catch (error) {
    console.error('Fout bij favoriet toggle:', error);
  }
}

/**
 * Verwijder huidig pasje
 */
async function handleDeleteCard() {
  if (!currentCardId) return;

  const confirmed = confirm('Weet je zeker dat je dit pasje wilt verwijderen?');
  if (!confirmed) return;

  try {
    await deleteCard(currentCardId);
    closeBarcode();
    loadCards();
  } catch (error) {
    console.error('Fout bij verwijderen:', error);
    alert('Er ging iets mis bij het verwijderen');
  }
}

/**
 * Update lastUsed timestamp
 */
async function updateLastUsed(id) {
  try {
    const card = await getCard(id);
    if (card) {
      card.lastUsed = new Date().toISOString();
      await updateCard(card);
    }
  } catch (error) {
    console.error('Kon lastUsed niet updaten:', error);
  }
}

/**
 * Escape HTML om XSS te voorkomen
 */
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

/**
 * Handle barcode input - detecteer bekende winkel
 */
function handleBarcodeInput(e) {
  recognizeStore(e.target.value.trim());
}

/**
 * Vul naam en kleur in als het nummer bij een bekende winkel hoort
 */
function recognizeStore(barcode) {
  if (editingCard) return; // Eigen naam en kleur niet overschrijven
  if (barcode.length < 5) return;

  const store = detectStore(barcode);
  if (store) {
    // Auto-fill naam als nog leeg
    if (!cardNameInput.value.trim()) {
      cardNameInput.value = store.name;
    }

    // Selecteer kleur die het dichtst bij de winkelkleur ligt
    selectClosestColor(store.color);
  }
}

/**
 * Selecteer precies deze kleur, als eigen kleur wanneer die er niet tussen staat
 */
function selectColor(color) {
  const option = [...document.querySelectorAll('input[name="color"]')]
    .find(input => input.value.toLowerCase() === color.toLowerCase());

  if (option) {
    option.checked = true;
  } else {
    colorCustomRadio.checked = true;
    colorPicker.value = color;
    colorCustomSwatch.style.setProperty('--custom-color', color);
  }
}

/**
 * Selecteer de kleur optie die het dichtst bij de gegeven kleur ligt
 */
function selectClosestColor(targetColor) {
  const colorOptions = document.querySelectorAll('input[name="color"]');
  let bestMatch = null;
  let bestDistance = Infinity;

  colorOptions.forEach(option => {
    if (option.value === 'custom') return;

    const distance = colorDistance(targetColor, option.value);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestMatch = option;
    }
  });

  // Als geen goede match (afstand > 100), gebruik custom kleur
  if (bestDistance > 100) {
    selectColor(targetColor);
  } else if (bestMatch) {
    bestMatch.checked = true;
  }
}

/**
 * Bereken kleurafstand (simpele RGB vergelijking)
 */
function colorDistance(color1, color2) {
  const rgb1 = hexToRgb(color1);
  const rgb2 = hexToRgb(color2);
  if (!rgb1 || !rgb2) return Infinity;

  return Math.sqrt(
    Math.pow(rgb1.r - rgb2.r, 2) +
    Math.pow(rgb1.g - rgb2.g, 2) +
    Math.pow(rgb1.b - rgb2.b, 2)
  );
}

/**
 * Open instellingen scherm
 */
function openSettings() {
  backupStatus.textContent = '';
  settingsScreen.classList.remove('hidden');
}

/**
 * Sluit instellingen scherm
 */
function closeSettings() {
  settingsScreen.classList.add('hidden');
}

/**
 * Bewaar alle pasjes in een bestand
 */
async function exportCards() {
  try {
    const cards = await getAllCards();
    if (cards.length === 0) {
      backupStatus.textContent = 'Er zijn nog geen pasjes om te bewaren.';
      return;
    }

    const file = new File([createBackup(cards)], backupFileName(), { type: 'application/json' });
    const result = await saveFile(file);
    backupStatus.textContent = {
      shared: `Reservekopie gedeeld (${countCards(cards.length)}).`,
      downloaded: `Reservekopie met ${countCards(cards.length)} staat bij je downloads.`,
      cancelled: 'Geen reservekopie gemaakt.'
    }[result];
  } catch (error) {
    console.error('Reservekopie maken mislukt:', error);
    backupStatus.textContent = 'De reservekopie maken is niet gelukt.';
  }
}

/**
 * Geef een bestand aan het deelmenu, of download het als dat niet kan.
 * Op de iPhone werkt delen beter: een geïnstalleerde app heeft daar geen downloadlijst.
 */
async function saveFile(file) {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (error) {
      if (error.name === 'AbortError') return 'cancelled';
      console.warn('Purrse: delen lukt niet, download in plaats daarvan:', error);
    }
  }

  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60 * 1000);
  return 'downloaded';
}

/**
 * Zet pasjes uit een reservekopie terug, zonder bestaande te wijzigen
 */
async function importCards() {
  const [file] = importFile.files;
  if (!file) return;

  let backup;
  try {
    backup = parseBackup(await file.text());
  } catch (error) {
    backupStatus.textContent = error.message;
    return;
  } finally {
    importFile.value = ''; // Zodat hetzelfde bestand nog eens gekozen kan worden
  }

  try {
    const additions = newCards(backup.cards, await getAllCards());
    await addCards(additions);
    await loadCards();
    if (additions.length > 0) protectStorage();

    const known = backup.cards.length - additions.length;
    backupStatus.textContent = [
      `${countCards(additions.length)} toegevoegd.`,
      known > 0 && `${countCards(known)} had je al.`,
      backup.invalid > 0 && `${countCards(backup.invalid)} overgeslagen: gegevens onvolledig.`
    ].filter(Boolean).join(' ');
  } catch (error) {
    console.error('Reservekopie terugzetten mislukt:', error);
    backupStatus.textContent = 'Terugzetten is niet gelukt. Er is niets gewijzigd.';
  }
}

function countCards(number) {
  return number === 1 ? '1 pasje' : `${number} pasjes`;
}

/**
 * Registreer Service Worker met update detectie
 */
async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) {
    console.log('Purrse: Service Workers niet ondersteund');
    return;
  }

  try {
    swRegistration = await navigator.serviceWorker.register('./sw.js');
    console.log('Purrse: Service Worker geregistreerd');

    // Check voor updates elke 60 minuten
    setInterval(() => {
      swRegistration.update();
    }, 60 * 60 * 1000);

    // Detecteer nieuwe versie
    swRegistration.addEventListener('updatefound', () => {
      const newWorker = swRegistration.installing;
      if (!newWorker) return;

      newWorker.addEventListener('statechange', () => {
        if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
          // Nieuwe versie beschikbaar
          waitingServiceWorker = newWorker;
          showUpdateBanner();
        }
      });
    });

    // Check bestaande waiting worker (bij page refresh)
    if (swRegistration.waiting) {
      waitingServiceWorker = swRegistration.waiting;
      showUpdateBanner();
    }
  } catch (err) {
    console.error('Purrse: SW registratie mislukt:', err);
  }
}

/**
 * Pas update toe (met iOS Safari workaround)
 */
function applyUpdate() {
  if (!waitingServiceWorker) {
    console.log('Purrse: Geen wachtende update');
    return;
  }

  // Stuur SKIP_WAITING naar de wachtende Service Worker
  waitingServiceWorker.postMessage({ type: 'SKIP_WAITING' });

  // iOS Safari workaround: controllerchange event is niet betrouwbaar
  // Gebruik timeout als fallback
  let reloaded = false;
  const timeout = setTimeout(() => {
    if (!reloaded) {
      reloaded = true;
      console.log('Purrse: Reload via timeout (iOS Safari workaround)');
      window.location.reload();
    }
  }, 1500);

  // Luister naar controllerchange (werkt op andere browsers)
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    clearTimeout(timeout);
    if (!reloaded) {
      reloaded = true;
      console.log('Purrse: Reload via controllerchange');
      window.location.reload();
    }
  }, { once: true });
}

/**
 * Toon update banner
 */
function showUpdateBanner() {
  if (updateBanner) {
    updateBanner.classList.remove('hidden');
  }
}

/**
 * Verberg update banner
 */
function dismissUpdateBanner() {
  if (updateBanner) {
    updateBanner.classList.add('hidden');
  }
}

/**
 * Handmatig checken voor updates
 */
async function checkForUpdates() {
  if (!swRegistration) {
    updateStatus('Service Worker niet geregistreerd');
    return;
  }

  updateStatus('Checken...');

  try {
    await swRegistration.update();

    // Wacht even om te kijken of er een update is
    setTimeout(() => {
      if (swRegistration.waiting || waitingServiceWorker) {
        updateStatus('Update beschikbaar!');
        showUpdateBanner();
      } else {
        updateStatus('Je hebt de nieuwste versie');
      }
    }, 1000);
  } catch (err) {
    console.error('Purrse: Update check mislukt:', err);
    updateStatus('Check mislukt');
  }
}

/**
 * Update status tekst in settings
 */
function updateStatus(message) {
  if (updateStatusEl) {
    updateStatusEl.textContent = message;
  }
}

console.log('Purrse geladen');
