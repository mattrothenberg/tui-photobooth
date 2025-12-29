/**
 * Slider Component
 * A focusable range input for TUI
 * 
 * Looks like: [◀━━━━━●━━━━━▶] 50%
 */

import React, { memo, useMemo } from "react";

interface SliderProps {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  width?: number;
  focused?: boolean;
  onChange: (value: number) => void;
}

export const Slider = memo(function Slider({
  label,
  value,
  min = 0,
  max = 100,
  step = 5,
  width = 20,
  focused = false,
  onChange,
}: SliderProps) {
  // Memoize track parts computation
  const { filledTrack, emptyTrack } = useMemo(() => {
    const position = (value - min) / (max - min);
    const handlePos = Math.round(position * width);

    return {
      filledTrack: "█".repeat(handlePos),
      emptyTrack: "░".repeat(width - handlePos),
    };
  }, [value, min, max, width]);

  const accentColor = focused ? "#FFCC00" : "#888888";
  const dimColor = focused ? "#555555" : "#333333";
  const labelColor = focused ? "#FFFFFF" : "#AAAAAA";

  return (
    <box flexDirection="column" marginBottom={1}>
      <text fg={labelColor}>{label}</text>
      <box flexDirection="row">
        {filledTrack && <text fg={accentColor}>{filledTrack}</text>}
        {emptyTrack && <text fg={dimColor}>{emptyTrack}</text>}
        <text fg="#666666" marginLeft={1}>
          {value}
        </text>
      </box>
    </box>
  );
});
