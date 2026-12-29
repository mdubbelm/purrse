/**
 * Purrse - Reservekopie van de pasjes als JSON-bestand
 */

import { QR, SCANFORMATEN } from './barcode.js';

const BACKUP_VERSION = 1;
const DEFAULT_COLOR = '#CC7700';

/**
 * Maak de inhoud van het reservebestand
 */
export function createBackup(cards, now = new Date()) {
  return JSON.stringify({ app: 'purrse', version: BACKUP_VERSION, exportedAt: now.toISOString(), cards }, null, 2);
}

/**
 * Bestandsnaam met lokale datum
 */
export function backupFileName(now = new Date()) {
  const pad = number => String(number).padStart(2, '0');
  return `purrse-pasjes-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;
}

/**
 * Lees een reservebestand. De inhoud komt van buiten de app, dus elk veld
 * wordt gecontroleerd voordat het in de database of op het scherm komt.
 *
 * @returns {{cards: Array, invalid: number}}
 */
export function parseBackup(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Dit is geen reservekopie van Purrse.');
  }
  if (data?.app !== 'purrse' || !Array.isArray(data.cards)) {
    throw new Error('Dit is geen reservekopie van Purrse.');
  }
  if (data.version !== BACKUP_VERSION) {
    throw new Error('Deze reservekopie komt uit een andere versie. Werk Purrse eerst bij.');
  }

  const cards = data.cards.map(cleanCard).filter(Boolean);
  return { cards, invalid: data.cards.length - cards.length };
}

/**
 * Houd alleen pasjes over die er nog niet zijn; bestaande blijven ongemoeid
 */
export function newCards(imported, existing) {
  const key = card => card.barcode.replace(/\s/g, '');
  const known = new Set(existing.map(key));
  return imported.filter(card => {
    if (known.has(key(card))) return false;
    known.add(key(card));
    return true;
  });
}

function cleanCard(card) {
  const name = cleanText(card?.name, 200);
  const scanFormat = Object.values(SCANFORMATEN).includes(card?.scanFormat) ? card.scanFormat : null;
  const code = cleanText(card?.barcode, 3000);
  if (!name || !code) return null;

  return {
    name,
    barcode: scanFormat === QR ? card.barcode : code, // In een QR-code tellen spaties en regeleinden mee
    color: /^#[0-9a-f]{6}$/i.test(card.color) ? card.color : DEFAULT_COLOR,
    scanFormat,
    favorite: card.favorite === true,
    createdAt: cleanDate(card.createdAt),
    lastUsed: cleanDate(card.lastUsed)
  };
}

function cleanText(value, maxLength) {
  const text = typeof value === 'string' ? value.trim() : '';
  return text.length <= maxLength ? text : '';
}

function cleanDate(value) {
  const date = new Date(typeof value === 'string' ? value : NaN);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}
