/**
 * Export utilities for saving photos and ASCII art
 */

import { join, dirname, basename } from "path";
import { $ } from "bun";
import type { HalfBlockResult, AsciiResult } from "../asciiConverter";

const PHOTO_PATH = "/tmp/photobooth.jpg";

/** Show native macOS save dialog, returns chosen path or null if cancelled */
export async function showSaveDialog(defaultName: string): Promise<string | null> {
  const home = Bun.env.HOME ?? "/tmp";
  const desktop = join(home, "Desktop");
  const script = `
    set defaultPath to POSIX file "${join(desktop, defaultName)}"
    set chosenFile to choose file name with prompt "Save ASCII Photo" default name "${defaultName}" default location (path to desktop)
    return POSIX path of chosenFile
  `;
  
  try {
    const result = await $`osascript -e ${script}`.text();
    return result.trim();
  } catch {
    // User cancelled or error
    return null;
  }
}

/** Generate ANSI escape codes for half-block output */
export const generateAnsiOutput = (result: HalfBlockResult, colorMode: boolean): string => {
  const lines: string[] = [];
  
  for (const row of result.pixels) {
    let line = "";
    for (const pixel of row) {
      const fgR = colorMode ? pixel.topR : Math.round(pixel.topBrightness);
      const fgG = colorMode ? pixel.topG : Math.round(pixel.topBrightness);
      const fgB = colorMode ? pixel.topB : Math.round(pixel.topBrightness);
      const bgR = colorMode ? pixel.bottomR : Math.round(pixel.bottomBrightness);
      const bgG = colorMode ? pixel.bottomG : Math.round(pixel.bottomBrightness);
      const bgB = colorMode ? pixel.bottomB : Math.round(pixel.bottomBrightness);
      
      // ANSI: \x1b[38;2;R;G;Bm for foreground, \x1b[48;2;R;G;Bm for background
      line += `\x1b[38;2;${fgR};${fgG};${fgB}m\x1b[48;2;${bgR};${bgG};${bgB}m▀`;
    }
    line += "\x1b[0m"; // Reset at end of line
    lines.push(line);
  }
  
  return lines.join("\n");
};

/** Generate plain ASCII output */
export const generateAsciiOutput = (result: AsciiResult): string => {
  return result.lines.join("\n");
};

/** Save exported files using native file picker */
export async function saveExport(
  halfBlockResult: HalfBlockResult | null | undefined,
  asciiResult: AsciiResult | null | undefined,
  halfBlock: boolean,
  colorMode: boolean
): Promise<string> {
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const defaultName = `photobooth-${timestamp}`;
  
  // Show native save dialog
  const chosenPath = await showSaveDialog(defaultName);
  if (!chosenPath) {
    return ""; // User cancelled - return empty string (no message)
  }

  const dir = dirname(chosenPath);
  const baseName = basename(chosenPath).replace(/\.[^.]+$/, ""); // Remove extension if provided
  const savedFiles: string[] = [];

  // Save the original image (copy using Bun.write + Bun.file)
  const imgPath = join(dir, `${baseName}.jpg`);
  await Bun.write(imgPath, Bun.file(PHOTO_PATH));
  savedFiles.push("jpg");

  if (halfBlock && halfBlockResult) {
    // Save ANSI version (with escape codes for color)
    const ansiPath = join(dir, `${baseName}.ans`);
    const ansiContent = generateAnsiOutput(halfBlockResult, colorMode);
    await Bun.write(ansiPath, ansiContent);
    savedFiles.push("ans");
  } else if (asciiResult) {
    // Save plain text ASCII
    const txtPath = join(dir, `${baseName}.txt`);
    const txtContent = generateAsciiOutput(asciiResult);
    await Bun.write(txtPath, txtContent);
    savedFiles.push("txt");
  }

  return `Saved: ${savedFiles.join(" + ")}`;
}
