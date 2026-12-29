/**
 * Purrse - Leesbare tekst op de eigen kleur van een pasje
 */

/**
 * Converteer hex naar RGB
 */
export function hexToRgb(hex) {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : null;
}

/**
 * Contrast van wit op een kleur (WCAG 2.1)
 */
export function contrastWithWhite(hex) {
  const { r, g, b } = hexToRgb(hex);
  const [red, green, blue] = [r, g, b].map(channel => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 1.05 / (0.2126 * red + 0.7152 * green + 0.0722 * blue + 0.05);
}

/**
 * Of een pasje lichte tekst krijgt. De naam is groot en vet, dus 3:1 volstaat.
 */
export function needsLightText(hex) {
  return contrastWithWhite(hex) >= 3;
}
