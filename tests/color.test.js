import test from 'node:test';
import assert from 'node:assert/strict';
import { contrastWithWhite, needsLightText } from '../src/services/color.js';

test('contrast klopt met de WCAG-uitersten', () => {
  assert.equal(contrastWithWhite('#ffffff'), 1);
  assert.equal(contrastWithWhite('#000000'), 21);
});

test('naam op een pasje haalt altijd minstens 3:1', () => {
  assert.equal(needsLightText('#CC7700'), true);
  assert.equal(needsLightText('#FECC00'), false);
  for (let value = 0; value < 0x1000; value++) {
    const color = '#' + value.toString(16).padStart(3, '0').replace(/./g, '$&$&');
    const white = contrastWithWhite(color);
    const contrast = needsLightText(color) ? white : 21 / white;
    assert.ok(contrast >= 3, `${color}: ${contrast}`);
  }
});
