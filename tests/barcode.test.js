import test from 'node:test';
import assert from 'node:assert/strict';
import { raadFormaat, tekenPogingen } from '../src/services/barcode.js';

test('raadt de soort op basis van het nummer', () => {
  assert.equal(raadFormaat('2620082123455'), 'EAN13');
  assert.equal(raadFormaat('12345670'), 'EAN8');
  assert.equal(raadFormaat('123456789012'), 'UPC');
  assert.equal(raadFormaat('LID-4471'), 'CODE39');
});

test('kleine letters worden geen Code 39, want die maakt er hoofdletters van', () => {
  assert.equal(raadFormaat('abc123de'), 'CODE128');
});

test('spaties verdwijnen uit een nummer, niet uit een code met letters', () => {
  assert.deepEqual(tekenPogingen('2620082 123455')[0], { waarde: '2620082123455', formaat: 'EAN13' });
  assert.deepEqual(tekenPogingen('AB 12')[0], { waarde: 'AB 12', formaat: 'CODE39' });
});

test('de gescande soort gaat voor, met raden en Code 128 als vangnet', () => {
  assert.deepEqual(tekenPogingen('2620082123455', 'CODE128').map(p => p.formaat), ['CODE128', 'EAN13']);
  assert.deepEqual(tekenPogingen('1234', 'ITF').map(p => p.formaat), ['ITF', 'CODE39', 'CODE128']);
});
