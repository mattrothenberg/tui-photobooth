/**
 * Polaroid-style frame component
 * Wraps content in a white border with a caption at the bottom
 */

import React, { type ReactNode } from "react";

interface PolaroidFrameProps {
  children: ReactNode;
  width: number;
  caption: string;
}

export function PolaroidFrame({ children, width, caption }: PolaroidFrameProps) {
  // Frame uses single-char borders on each side
  const borderWidth = 1;
  const totalWidth = width + (borderWidth * 2);
  
  // Calculate padding to center the caption
  const captionPadding = Math.max(0, Math.floor((totalWidth - caption.length) / 2));
  const paddedCaption = " ".repeat(captionPadding) + caption;

  const border = "█".repeat(borderWidth);
  const fullRow = " ".repeat(totalWidth);

  return (
    <box flexDirection="column" alignItems="center">
      {/* Top border */}
      <box flexDirection="row">
        <text bg="#F5F5F0" fg="#F5F5F0">{fullRow}</text>
      </box>
      
      {/* Left border + content + right border */}
      <box flexDirection="row">
        <text bg="#F5F5F0" fg="#F5F5F0">{border}</text>
        <box flexDirection="column">
          {children}
        </box>
        <text bg="#F5F5F0" fg="#F5F5F0">{border}</text>
      </box>
      
      {/* Bottom padding (thicker like a real polaroid) */}
      <box flexDirection="row">
        <text bg="#F5F5F0" fg="#F5F5F0">{fullRow}</text>
      </box>
      <box flexDirection="row">
        <text bg="#F5F5F0" fg="#F5F5F0">{fullRow}</text>
      </box>
      
      {/* Caption area */}
      <box flexDirection="row" width={totalWidth}>
        <text bg="#F5F5F0" fg="#666666">
          {paddedCaption.padEnd(totalWidth, " ")}
        </text>
      </box>
      
      {/* Bottom border */}
      <box flexDirection="row">
        <text bg="#F5F5F0" fg="#F5F5F0">{fullRow}</text>
      </box>
    </box>
  );
}
