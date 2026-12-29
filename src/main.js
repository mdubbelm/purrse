/**
 * Purrse - Main App
 */

import './styles/main.css';
import JsBarcode from 'jsbarcode';
import { addCard, addCards, getAllCards, getCard, updateCard, toggleFavorite, deleteCard } from './services/db.js';
import { SCANFORMATEN, tekenPogingen } from './services/barcode.js';
import { createBackup, backupFileName, parseBackup, newCards } from './services/backup.js';
import { detectStore } from './data/stores.js';
import { version as APP_VERSION } from '../package.json';

// Hoe lang het kattenintro blijft staan (alleen zonder pasjes)
const INTRO_MS = 2200;

// DOM elementen
const splash = document.getElementById('splash');
const skipSplashBtn = document.getElementById('skip-splash-btn');
const playIntroBtn = document.getElementById('play-intro-btn');
const main = document.getElementById('main');
const addBtn = document.getElementById('add-btn');
const addFormScreen = document.getElementById('add-form-screen');
const closeFormBtn = document.getElementById('close-form-btn');
const addCardForm = document.getElementById('add-card-form');
const cardsContainer = document.getElementById('cards-container');
const emptyState = document.getElementById('empty-state');

// Barcode scherm elementen
const barcodeScreen = document.getElementById('barcode-screen');
const backBtn = document.getElementById('back-btn');
const barcodeSvg = document.getElementById('barcode-svg');
const barcodeCardName = document.getElementById('barcode-card-name');
const barcodeNumber = document.getElementById('barcode-number');
const barcodeError = document.getElementById('barcode-error');
const favoriteCardBtn = document.getElementById('favorite-card-btn');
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
let lastScan = null; // { barcode, scanFormat } van de laatste geslaagde scan

// Houdt het scherm aan zolang de streepjescode in beeld is
let wakeLock = null;

let introTimer = null;

// Service Worker update state
let waitingServiceWorker = null;
let swRegistration = null;

// Huidig getoonde kaart
let currentCardId = null;
let currentCardFavorite = false;

// App starten
document.addEventListener('DOMContentLoaded', () => {
  start();

  // Kattenintro: tik ergens om over te slaan
  splash.addEventListener('click', hideIntro);
  skipSplashBtn.addEventListener('click', hideIntro);
  playIntroBtn.addEventListener('click', () => {
    closeSettings();
    showIntro();
  });

  // Event listeners
  addBtn.addEventListener('click', openForm);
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

  // Pasje verwijderen
  deleteCardBtn.addEventListener('click', handleDeleteCard);

  // Escape toets sluit schermen
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!splash.classList.contains('hidden')) {
        hideIntro();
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
    protectStorage();
  }
}

/**
 * Speel het kattenintro
 */
function showIntro() {
  splash.classList.remove('hidden', 'leaving');
  main.inert = true;
  clearTimeout(introTimer);
  introTimer = setTimeout(hideIntro, INTRO_MS);
}

/**
 * Sluit het kattenintro
 */
function hideIntro() {
  clearTimeout(introTimer);
  main.inert = false;
  splash.classList.add('leaving');
  introTimer = setTimeout(() => splash.classList.add('hidden'), 250);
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
  lastScan = null;
  // Reset custom color swatch
  colorCustomSwatch.style.setProperty('--custom-color', '');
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

  // Alleen de gescande soort bewaren als het nummer daarna niet is aangepast
  if (lastScan?.barcode === cardData.barcode) {
    cardData.scanFormat = lastScan.scanFormat;
  }

  if (!cardData.name || !cardData.barcode) {
    alert('Vul alle velden in');
    return;
  }

  try {
    await addCard(cardData);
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

    if (cards.length === 0) {
      emptyState.classList.remove('hidden');
      // Verwijder bestaande kaarten (behalve empty state)
      const existingCards = cardsContainer.querySelectorAll('.card-item');
      existingCards.forEach(card => card.remove());
      return cards;
    }

    emptyState.classList.add('hidden');

    // Verwijder bestaande kaarten
    const existingCards = cardsContainer.querySelectorAll('.card-item');
    existingCards.forEach(card => card.remove());

    // Voeg kaarten toe
    cards.forEach(card => {
      const cardElement = createCardElement(card);
      cardsContainer.appendChild(cardElement);
    });
    return cards;
  } catch (error) {
    console.error('Fout bij laden:', error);
    alert('Je pasjes konden niet worden geladen. Sluit Purrse en open de app opnieuw.');
    return null;
  }
}

/**
 * Maak een kaart element
 */
function createCardElement(card) {
  const div = document.createElement('div');
  div.className = `card-item${card.favorite ? ' favorite' : ''}`;
  div.dataset.id = card.id;

  // Eerste letter voor logo placeholder
  const initial = card.name.charAt(0).toUpperCase();

  div.innerHTML = `
    <button type="button" class="card-open">
      <span class="card-logo" aria-hidden="true" style="background-color: ${card.color}20; color: ${card.color}">
        ${escapeHtml(initial)}
      </span>
      <span class="card-info">
        <span class="card-name">${escapeHtml(card.name)}</span>
        <span class="card-barcode-preview">${escapeHtml(card.barcode)}</span>
      </span>
    </button>
    <button type="button" class="card-favorite" aria-label="${card.favorite ? 'Verwijder uit favorieten' : 'Voeg toe aan favorieten'}">
      ${card.favorite ? '★' : '☆'}
    </button>
  `;

  div.querySelector('.card-open').addEventListener('click', () => showBarcode(card));

  // Favoriet toggle
  const favBtn = div.querySelector('.card-favorite');
  favBtn.addEventListener('click', async () => {
    await toggleFavorite(card.id);
    loadCards();
  });

  return div;
}

/**
 * Toon barcode scherm
 */
function showBarcode(card) {
  // Vul de gegevens in
  barcodeCardName.textContent = card.name;
  barcodeNumber.textContent = card.barcode;

  const drawn = drawBarcode(card);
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
        qrbox: { width: 250, height: 150 }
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

  lastScan = {
    barcode: decodedText.trim(),
    scanFormat: SCANFORMATEN[result?.result?.format?.formatName]
  };

  // Vul barcode in het formulier in en herken de winkel
  cardBarcodeInput.value = decodedText;
  recognizeStore(decodedText.trim());

  // Focus op naam veld
  cardNameInput.focus();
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
    colorCustomRadio.checked = true;
    colorPicker.value = targetColor;
    colorCustomSwatch.style.setProperty('--custom-color', targetColor);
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
 * Converteer hex naar RGB
 */
function hexToRgb(hex) {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : null;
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
