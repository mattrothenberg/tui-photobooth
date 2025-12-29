/**
 * Color utility functions for ASCII rendering
 */

/** Pre-computed shade lookup table for ASCII mode (6 levels) */
const SHADE_TABLE = ["#333333", "#555555", "#808080", "#AAAAAA", "#DDDDDD", "#FFFFFF"] as const;

/** Get shade hex from brightness (0-255) using lookup table */
export const getShadeHex = (brightness: number): string => {
  const level = Math.min(5, Math.floor((brightness / 255) * 6));
  return SHADE_TABLE[level] ?? "#FFFFFF";
};

/** Quantize value to reduce unique color combinations (for batching) */
export const quantize = (v: number): number => (v & 0xE0); // Faster than Math.floor(v / 32) * 32

/** Convert brightness (0-255) to grayscale hex */
export const brightnessToHex = (b: number): string => {
  const clamped = b < 0 ? 0 : b > 255 ? 255 : b;
  const hex = (clamped | 0).toString(16).padStart(2, "0");
  return `#${hex}${hex}${hex}`;
};

/** Convert RGB to hex color */
export const rgbToHex = (r: number, g: number, b: number): string => {
  const clamp = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v) | 0;
  const rr = clamp(r).toString(16).padStart(2, "0");
  const gg = clamp(g).toString(16).padStart(2, "0");
  const bb = clamp(b).toString(16).padStart(2, "0");
  return `#${rr}${gg}${bb}`;
};
