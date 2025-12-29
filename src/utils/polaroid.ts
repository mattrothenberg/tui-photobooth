/**
 * Polaroid frame utilities
 */

import { hostname } from "os";

/** Get a formatted date string for the polaroid caption */
export function getPolaroidDate(): string {
  const now = new Date();
  return now.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/** Get machine name for the polaroid caption */
export function getMachineName(): string {
  try {
    return hostname().split(".")[0] ?? "terminal";
  } catch {
    return "terminal";
  }
}

/** Get all available polaroid captions */
export function getPolaroidCaptions(): string[] {
  const date = getPolaroidDate();
  const machine = getMachineName();
  
  return [
    `${date} @ ${machine}`,
    `captured in the terminal`,
    `tui photobooth ~ ${date}`,
    `made with pixels & love`,
    `${machine}'s photo booth`,
    `ascii vibes ~ ${date}`,
    `printed from the void`,
    `100% organic pixels`,
  ];
}

/** Get caption at specific index */
export function getPolaroidCaption(index: number = 0): string {
  const captions = getPolaroidCaptions();
  return captions[index % captions.length] ?? captions[0]!;
}

/** Get the total number of available captions */
export function getPolaroidCaptionCount(): number {
  return getPolaroidCaptions().length;
}
