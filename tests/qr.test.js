import test from 'node:test';
import assert from 'node:assert/strict';
import { createQr } from '../src/services/qr.js';

test('korte code past in de kleinste QR-code, met witrand', () => {
  const { size, path } = createQr('1234');
  assert.equal(size, 21 + 8);
  assert.ok(path.startsWith('M4 4h1v1h-1z')); // Eerste blokje van het zoekpatroon
});

test('tekst die te lang is, geeft een fout', () => {
  assert.throws(() => createQr('x'.repeat(3000)));
});
