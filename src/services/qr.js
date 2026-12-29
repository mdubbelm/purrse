/**
 * Purrse - Tekent een QR-code als SVG
 */

import qrcode from 'qrcode-generator';

// Verplichte witrand rond een QR-code, in blokjes
const QUIET_ZONE = 4;

// Zodat ook letters als é en emoji goed terugkomen bij het scannen
qrcode.stringToBytes = text => [...new TextEncoder().encode(text)];

/**
 * @param {string} text - Inhoud van de QR-code
 * @returns {{size: number, path: string}} Zijde in blokjes en het SVG-pad
 * @throws Als de tekst niet in een QR-code past
 */
export function createQr(text) {
  const qr = qrcode(0, 'M'); // 0: kleinste formaat dat past
  qr.addData(text);
  qr.make();

  const count = qr.getModuleCount();
  let path = '';
  for (let row = 0; row < count; row++) {
    for (let column = 0; column < count; column++) {
      if (qr.isDark(row, column)) path += `M${column + QUIET_ZONE} ${row + QUIET_ZONE}h1v1h-1z`;
    }
  }
  return { size: count + 2 * QUIET_ZONE, path };
}
