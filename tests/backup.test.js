import test from 'node:test';
import assert from 'node:assert/strict';
import { createBackup, backupFileName, parseBackup, newCards } from '../src/services/backup.js';

const card = {
  name: 'Etos', barcode: '8712561000000', color: '#3B82F6', scanFormat: 'EAN13', favorite: true,
  createdAt: '2026-12-29T10:00:00.000Z', lastUsed: '2026-12-29T11:00:00.000Z'
};
const file = cards => JSON.stringify({ app: 'purrse', version: 1, cards });

test('export en import leveren hetzelfde pasje op', () => {
  assert.deepEqual(parseBackup(createBackup([card])), { cards: [card], invalid: 0 });
});

test('bestandsnaam bevat de lokale datum', () => {
  assert.equal(backupFileName(new Date(2026, 0, 5)), 'purrse-pasjes-2026-01-05.json');
});

test('weigert bestanden die geen reservekopie zijn', () => {
  for (const text of ['geen json', 'null', '[]', '{"app":"anders","version":1,"cards":[]}']) {
    assert.throws(() => parseBackup(text), /geen reservekopie/);
  }
  assert.throws(() => parseBackup('{"app":"purrse","version":2,"cards":[]}'), /andere versie/);
});

test('gevaarlijke of onbekende waarden worden vervangen', () => {
  const [result] = parseBackup(file([{ ...card, color: 'red"><img src=x>', scanFormat: 'AZTEC', favorite: 'ja' }])).cards;
  assert.equal(result.color, '#CC7700');
  assert.equal(result.scanFormat, null);
  assert.equal(result.favorite, false);
});

test('pasjes zonder naam of nummer tellen als ongeldig', () => {
  const { cards, invalid } = parseBackup(file([card, null, { name: 'X' }, { name: 'Y', barcode: 12 }]));
  assert.equal(cards.length, 1);
  assert.equal(invalid, 3);
});

test('bestaande en dubbele pasjes worden overgeslagen, ook met spaties in het nummer', () => {
  const other = { ...card, name: 'HEMA', barcode: '1234' };
  assert.deepEqual(newCards([card, other, other], [{ barcode: '8712561 000000' }]), [other]);
});

test('een QR-code komt ongewijzigd terug, ook met regeleinden', () => {
  const qr = { ...card, scanFormat: 'QR', barcode: 'LID\n4471 ' };
  assert.deepEqual(parseBackup(createBackup([qr])).cards, [qr]);
});
