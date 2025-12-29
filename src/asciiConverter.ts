/**
 * Convert images to ASCII art
 */

import sharp from "sharp";

// Character sets for ASCII conversion
// Ordered from dark (space) to bright (dense characters)
// On dark terminals: dark pixels = space, bright pixels = dense chars
const SPARSE_CHARS = " .*#@";  // Very few = bold shapes
const SIMPLE_CHARS = " .-:=+*#%@";  // Balanced, good visual weight distribution
const DETAILED_CHARS = " .`'^-:;!<>=+*?/\\|()[]{}xczvsunwmXYZCABD#%$@";  // More gradations
const BLOCK_CHARS = " ░▒▓█";

export interface AsciiOptions {
  width?: number;
  height?: number;
  color?: boolean;
  useBlocks?: boolean;
  invert?: boolean;
  /** Brightness adjustment (-100 to 100, default 0) */
  brightness?: number;
  /** Contrast adjustment (-100 to 100, default 0) */
  contrast?: number;
  /** Gamma adjustment (0.5 to 3.0, default 1.0) - higher = brighter midtones */
  gamma?: number;
  /** Character density: 0=sparse (bold), 1=simple, 2=detailed */
  density?: number;
  /** Edge enhancement - sharpens edges for better definition */
  edgeEnhance?: boolean;
  /** Use half-block rendering for 2x vertical resolution */
  halfBlock?: boolean;
}

export interface AsciiPixel {
  char: string;
  brightness: number; // 0-255
  r: number;
  g: number;
  b: number;
}

export interface AsciiResult {
  lines: string[];
  // Pixel data with brightness for shaded rendering
  pixels: AsciiPixel[][];
}

/** Half-block pixel - represents 2 vertical pixels per character */
export interface HalfBlockPixel {
  topBrightness: number;
  bottomBrightness: number;
  topR: number;
  topG: number;
  topB: number;
  bottomR: number;
  bottomG: number;
  bottomB: number;
}

export interface HalfBlockResult {
  pixels: HalfBlockPixel[][];
}

/**
 * Convert an image file to ASCII art
 */
export async function imageToAscii(
  imagePath: string,
  options: AsciiOptions = {}
): Promise<AsciiResult> {
  const {
    width = 80,
    // Height is halved because terminal chars are ~2x taller than wide
    height = 40,
    color = true,
    useBlocks = false,
    invert = false,
    brightness = 0,
    contrast = 0,
    gamma = 1.0,
    density = 1,
    edgeEnhance = false,
  } = options;

  // Select character set based on density
  let chars: string;
  if (useBlocks) {
    chars = BLOCK_CHARS;
  } else if (density === 0) {
    chars = SPARSE_CHARS;
  } else if (density === 2) {
    chars = DETAILED_CHARS;
  } else {
    chars = SIMPLE_CHARS;
  }

  // Load and resize image
  // Flip horizontally for mirror effect (feels natural for selfies)
  let image = sharp(imagePath)
    .flop() // Horizontal flip (mirror)
    .resize(width, height, { fit: "fill" })
    .removeAlpha();

  // Apply brightness: use linear adjustment (a=1, b=brightness)
  // sharp.linear(a, b) does: output = a * input + b
  // Map -100..100 to -128..128 for visible effect
  const brightnessOffset = brightness * 1.28;
  
  // Apply contrast: use linear adjustment
  // Higher contrast = steeper slope centered at 128
  const contrastFactor = 1 + (contrast / 100);
  const contrastOffset = (1 - contrastFactor) * 128;
  
  // Combine brightness and contrast into single linear operation
  image = image.linear(contrastFactor, brightnessOffset + contrastOffset);

  // Apply gamma: adjusts midtone brightness
  // < 1 = darker midtones, > 1 = brighter midtones
  if (gamma !== 1.0) {
    image = image.gamma(gamma);
  }

  // Apply edge enhancement (sharpening)
  if (edgeEnhance) {
    image = image.sharpen({ sigma: 2, m1: 1.5, m2: 0.5 });
  }

  // Get raw pixel data
  const { data, info } = await image
    .raw()
    .toBuffer({ resolveWithObject: true });

  const lines: string[] = [];
  const pixels: AsciiPixel[][] = [];

  for (let y = 0; y < info.height; y++) {
    let line = "";
    const pixelRow: AsciiPixel[] = [];

    for (let x = 0; x < info.width; x++) {
      const idx = (y * info.width + x) * 3; // RGB = 3 bytes per pixel
      const r = data[idx] ?? 0;
      const g = data[idx + 1] ?? 0;
      const b = data[idx + 2] ?? 0;

      // Calculate perceived brightness using luminance formula
      // Human eyes are more sensitive to green
      let brightness = (0.299 * r + 0.587 * g + 0.114 * b);
      
      // Invert if needed (for light backgrounds)
      if (invert) {
        brightness = 255 - brightness;
      }

      // Map brightness to character index
      const charIndex = Math.floor((brightness / 255) * (chars.length - 1));
      const char = chars[charIndex] ?? " ";

      line += char;
      pixelRow.push({ char, brightness, r, g, b });
    }

    lines.push(line);
    pixels.push(pixelRow);
  }

  return { lines, pixels };
}

/**
 * Render ASCII with ANSI color codes
 */
export function renderColorAscii(colorLines: Array<Array<{ char: string; r: number; g: number; b: number }>>): string {
  const output: string[] = [];

  for (const line of colorLines) {
    let lineStr = "";
    for (const { char, r, g, b } of line) {
      // ANSI 24-bit color: \x1b[38;2;R;G;Bm
      lineStr += `\x1b[38;2;${r};${g};${b}m${char}`;
    }
    // Reset color at end of line
    lineStr += "\x1b[0m";
    output.push(lineStr);
  }

  return output.join("\n");
}

/**
 * Render plain ASCII (no colors)
 */
export function renderPlainAscii(lines: string[]): string {
  return lines.join("\n");
}

/**
 * Convert an image to half-block format (2x vertical resolution)
 * Uses ▀ character with foreground=top pixel, background=bottom pixel
 */
export async function imageToHalfBlock(
  imagePath: string,
  options: AsciiOptions = {}
): Promise<HalfBlockResult> {
  const {
    width = 80,
    // Double the height since we'll combine pairs of rows
    height = 40,
    invert = false,
    brightness = 0,
    contrast = 0,
    gamma = 1.0,
    edgeEnhance = false,
  } = options;

  // Process at 2x height, then combine pairs
  const actualHeight = height * 2;

  let image = sharp(imagePath)
    .flop()
    .resize(width, actualHeight, { fit: "fill" })
    .removeAlpha();

  const brightnessOffset = brightness * 1.28;
  const contrastFactor = 1 + (contrast / 100);
  const contrastOffset = (1 - contrastFactor) * 128;
  image = image.linear(contrastFactor, brightnessOffset + contrastOffset);

  if (gamma !== 1.0) {
    image = image.gamma(gamma);
  }

  if (edgeEnhance) {
    image = image.sharpen({ sigma: 2, m1: 1.5, m2: 0.5 });
  }

  const { data, info } = await image
    .raw()
    .toBuffer({ resolveWithObject: true });

  const pixels: HalfBlockPixel[][] = [];

  // Combine pairs of rows
  for (let y = 0; y < info.height; y += 2) {
    const row: HalfBlockPixel[] = [];

    for (let x = 0; x < info.width; x++) {
      const topIdx = (y * info.width + x) * 3;
      const bottomIdx = ((y + 1) * info.width + x) * 3;

      let topR = data[topIdx] ?? 0;
      let topG = data[topIdx + 1] ?? 0;
      let topB = data[topIdx + 2] ?? 0;
      
      // Handle case where bottom row might not exist (odd height)
      let bottomR = y + 1 < info.height ? (data[bottomIdx] ?? 0) : topR;
      let bottomG = y + 1 < info.height ? (data[bottomIdx + 1] ?? 0) : topG;
      let bottomB = y + 1 < info.height ? (data[bottomIdx + 2] ?? 0) : topB;

      let topBrightness = 0.299 * topR + 0.587 * topG + 0.114 * topB;
      let bottomBrightness = 0.299 * bottomR + 0.587 * bottomG + 0.114 * bottomB;

      if (invert) {
        topBrightness = 255 - topBrightness;
        bottomBrightness = 255 - bottomBrightness;
        [topR, topG, topB] = [255 - topR, 255 - topG, 255 - topB];
        [bottomR, bottomG, bottomB] = [255 - bottomR, 255 - bottomG, 255 - bottomB];
      }

      row.push({
        topBrightness,
        bottomBrightness,
        topR,
        topG,
        topB,
        bottomR,
        bottomG,
        bottomB,
      });
    }

    pixels.push(row);
  }

  return { pixels };
}
