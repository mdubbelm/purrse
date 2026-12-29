/**
 * Purrse - Kiest de streepjescode-soort waarmee een klantenkaart getekend wordt
 */

// Naam van de scanner (html5-qrcode) -> naam van de tekenaar (JsBarcode).
// Alleen soorten die we ook kunnen tekenen: QR staat er bewust niet in, want
// een QR-code als streepjescode laten zien werkt niet aan de kassa.
export const SCANFORMATEN = {
  EAN_13: 'EAN13',
  EAN_8: 'EAN8',
  UPC_A: 'UPC',
  UPC_E: 'UPCE',
  CODE_128: 'CODE128',
  CODE_39: 'CODE39',
  CODE_93: 'CODE93',
  ITF: 'ITF',
  CODABAR: 'codabar'
};

/**
 * Raad de soort op basis van het nummer (kaarten zonder bewaarde soort)
 */
export function raadFormaat(barcode) {
  const zonderSpaties = barcode.replace(/\s/g, '');

  if (/^\d{13}$/.test(zonderSpaties)) return 'EAN13';
  if (/^\d{8}$/.test(zonderSpaties)) return 'EAN8';
  if (/^\d{12}$/.test(zonderSpaties)) return 'UPC';

  // Code 39 kent alleen hoofdletters. Kleine letters zouden stil worden
  // omgezet, en dan leest de kassa een ander nummer dan op de kaart staat.
  if (/^[A-Z0-9\- .$/+%]+$/.test(barcode)) return 'CODE39';

  return 'CODE128';
}

/**
 * Geef de tekenpogingen op volgorde van voorkeur
 *
 * @param {string} barcode - Nummer van de kaart
 * @param {string} [scanFormaat] - Soort die de camera herkende, indien bekend
 * @returns {Array<{waarde: string, formaat: string}>}
 */
export function tekenPogingen(barcode, scanFormaat) {
  // Mensen typen het nummer vaak over in groepjes; spaties horen niet in de code
  const waarde = /^[\d\s]+$/.test(barcode) ? barcode.replace(/\s/g, '') : barcode;
  const formaten = [scanFormaat, raadFormaat(waarde), 'CODE128'].filter(Boolean);

  return [...new Set(formaten)].map(formaat => ({ waarde, formaat }));
}
