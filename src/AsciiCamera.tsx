/**
 * ASCII Photo Booth Camera Component
 */

import React, { useState, useMemo, useCallback, useEffect } from "react";
import { useKeyboard } from "@opentui/react";
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { capturePhoto } from "./capturePhoto";
import { imageToAscii, imageToHalfBlock } from "./asciiConverter";
import { Slider } from "./Slider";
import { PolaroidFrame } from "./PolaroidFrame";
import { useDebounce } from "use-debounce";
import { 
  getShadeHex, 
  quantize, 
  brightnessToHex, 
  rgbToHex, 
  saveExport,
  getPolaroidCaption,
  getPolaroidCaptionCount,
} from "./utils";

type CameraState = "idle" | "countdown" | "preview";
type FocusedSlider = "brightness" | "contrast" | "gamma" | null;

interface AsciiCameraProps {
  width?: number;
  height?: number;
  onQuit?: () => void;
}

const PHOTO_PATH = "/tmp/photobooth.jpg";

export function AsciiCamera({ width = 80, height = 30, onQuit }: AsciiCameraProps) {
  const [state, setState] = useState<CameraState>("idle");
  const [error, setError] = useState("");
  const [photoVersion, setPhotoVersion] = useState(0);
  const [countdown, setCountdown] = useState(3);

  // Adjustment sliders
  const [brightness, setBrightness] = useState(0);
  const [contrast, setContrast] = useState(0);
  const [gamma, setGamma] = useState(100);
  const [focusedSlider, setFocusedSlider] = useState<FocusedSlider>(null);

  // Toggle options
  const [invert, setInvert] = useState(false);
  const [edgeEnhance, setEdgeEnhance] = useState(false);
  const [halfBlock, setHalfBlock] = useState(false);
  const [colorMode, setColorMode] = useState(false);
  
  // Save status message
  const [saveMessage, setSaveMessage] = useState("");
  
  // Caption cycling
  const [captionIndex, setCaptionIndex] = useState(0);
  
  // Frame toggle
  const [showFrame, setShowFrame] = useState(true);

  const [debouncedBrightness] = useDebounce(brightness, 200);
  const [debouncedGamma] = useDebounce(gamma, 200);
  const [debouncedContrast] = useDebounce(contrast, 200);
  const [debouncedInvert] = useDebounce(invert, 200);
  const [debouncedEdgeEnhance] = useDebounce(edgeEnhance, 200);
  const [debouncedHalfBlock] = useDebounce(halfBlock, 200);

  // Use react-query to process ASCII image
  const { data: asciiResult } = useQuery({
    queryKey: ["ascii", photoVersion, debouncedBrightness, debouncedContrast, debouncedGamma, debouncedInvert, debouncedEdgeEnhance, width, height],
    queryFn: async () => {
      if (photoVersion === 0) return null;
      return imageToAscii(PHOTO_PATH, {
        width,
        height,
        color: false,
        brightness: debouncedBrightness,
        contrast: debouncedContrast,
        gamma: debouncedGamma / 100,
        invert: debouncedInvert,
        edgeEnhance: debouncedEdgeEnhance,
      });
    },
    enabled: state === "preview" && !debouncedHalfBlock,
    placeholderData: keepPreviousData,
    staleTime: Infinity,
  });

  // Use react-query to process half-block image
  const { data: halfBlockResult } = useQuery({
    queryKey: ["halfblock", photoVersion, debouncedBrightness, debouncedContrast, debouncedGamma, debouncedInvert, debouncedEdgeEnhance, width, height],
    queryFn: async () => {
      if (photoVersion === 0) return null;
      return imageToHalfBlock(PHOTO_PATH, {
        width,
        height,
        brightness: debouncedBrightness,
        contrast: debouncedContrast,
        gamma: debouncedGamma / 100,
        invert: debouncedInvert,
        edgeEnhance: debouncedEdgeEnhance,
      });
    },
    enabled: state === "preview" && debouncedHalfBlock,
    placeholderData: keepPreviousData,
    staleTime: Infinity,
  });

  // useMutation for capturing photo
  const captureMutation = useMutation({
    mutationFn: capturePhoto,
    onSuccess: () => {
      setPhotoVersion((v) => v + 1);
      setState("preview");
      setFocusedSlider("brightness");
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : "Failed to capture");
      setState("idle");
    },
  });

  // useMutation for saving/exporting
  const saveMutation = useMutation({
    mutationFn: () => saveExport(halfBlockResult, asciiResult, halfBlock, colorMode),
    onSuccess: (message) => {
      if (message) {
        setSaveMessage(message);
        setTimeout(() => setSaveMessage(""), 3000);
      }
    },
    onError: (err) => {
      setSaveMessage(`Error: ${err instanceof Error ? err.message : "Failed to save"}`);
      setTimeout(() => setSaveMessage(""), 3000);
    },
  });

  const startCountdown = useCallback(() => {
    setError("");
    setBrightness(0);
    setContrast(0);
    setGamma(100);
    setInvert(false);
    setEdgeEnhance(false);
    setCountdown(3);
    setState("countdown");
  }, []);

  const handleRetake = useCallback(() => {
    setFocusedSlider(null);
    startCountdown();
  }, [startCountdown]);

  // Countdown effect
  useEffect(() => {
    if (state !== "countdown") return;

    if (countdown < 1) {
      captureMutation.mutate();
      return;
    }

    const timer = setTimeout(() => {
      setCountdown((c) => c - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [state, countdown]);

  useKeyboard((key) => {
    // Quit
    if (key.name === "q") {
      onQuit?.();
    }

    // Space to capture/retake
    if (key.name === "space" && !captureMutation.isPending && state !== "countdown") {
      if (state === "idle") {
        startCountdown();
      } else if (state === "preview") {
        handleRetake();
      }
    }

    // In preview mode, handle slider navigation
    if (state === "preview") {
      // Tab to switch between sliders
      if (key.name === "tab") {
        if (key.shift) {
          setFocusedSlider((prev) => {
            if (prev === "brightness") return "gamma";
            if (prev === "contrast") return "brightness";
            if (prev === "gamma") return "contrast";
            return "gamma";
          });
        } else {
          setFocusedSlider((prev) => {
            if (prev === "brightness") return "contrast";
            if (prev === "contrast") return "gamma";
            if (prev === "gamma") return "brightness";
            return "brightness";
          });
        }
      }

      // Arrow keys to adjust focused slider
      if (focusedSlider && (key.name === "left" || key.name === "right")) {
        const delta = key.name === "right" ? 10 : -10;

        if (focusedSlider === "brightness") {
          setBrightness((v) => Math.max(-100, Math.min(100, v + delta)));
        } else if (focusedSlider === "contrast") {
          setContrast((v) => Math.max(-100, Math.min(100, v + delta)));
        } else if (focusedSlider === "gamma") {
          setGamma((v) => Math.max(50, Math.min(200, v + delta)));
        }
      }

      // Toggle keys
      if (key.name === "i") {
        setInvert((v) => !v);
      }
      if (key.name === "e") {
        setEdgeEnhance((v) => !v);
      }
      if (key.name === "h") {
        setHalfBlock((v) => !v);
      }
      if (key.name === "c") {
        setColorMode((v) => !v);
      }
      
      // Save/export
      if (key.name === "s" && !saveMutation.isPending) {
        saveMutation.mutate();
      }
      
      // Cycle caption (only when frame is visible)
      if (key.name === "f" && showFrame) {
        setCaptionIndex((i) => (i + 1) % getPolaroidCaptionCount());
      }
      
      // Toggle frame
      if (key.name === "p") {
        setShowFrame((v) => !v);
      }
    }
  });

  // Memoized ASCII rendering
  const asciiElements = useMemo(() => {
    if (!asciiResult) return null;

    return asciiResult.pixels.map((row, y) => {
      const segments: { text: string; shade: string }[] = [];
      let currentText = "";
      let currentShade = "";

      for (const pixel of row) {
        const shade = getShadeHex(pixel.brightness);
        if (shade === currentShade) {
          currentText += pixel.char;
        } else {
          if (currentText) {
            segments.push({ text: currentText, shade: currentShade });
          }
          currentText = pixel.char;
          currentShade = shade;
        }
      }
      if (currentText) {
        segments.push({ text: currentText, shade: currentShade });
      }

      return (
        <box key={y} flexDirection="row">
          {segments.map((seg, i) => (
            <text key={i} fg={seg.shade}>
              {seg.text}
            </text>
          ))}
        </box>
      );
    });
  }, [asciiResult]);

  // Memoized half-block rendering
  const halfBlockElements = useMemo(() => {
    if (!halfBlockResult) return null;

    return halfBlockResult.pixels.map((row, y) => {
      const segments: { count: number; fg: string; bg: string }[] = [];
      let currentFg = "";
      let currentBg = "";
      let currentCount = 0;

      for (const pixel of row) {
        let fg: string;
        let bg: string;

        if (colorMode) {
          fg = rgbToHex(quantize(pixel.topR), quantize(pixel.topG), quantize(pixel.topB));
          bg = rgbToHex(quantize(pixel.bottomR), quantize(pixel.bottomG), quantize(pixel.bottomB));
        } else {
          fg = brightnessToHex(quantize(pixel.topBrightness));
          bg = brightnessToHex(quantize(pixel.bottomBrightness));
        }

        if (fg === currentFg && bg === currentBg) {
          currentCount++;
        } else {
          if (currentCount > 0) {
            segments.push({ count: currentCount, fg: currentFg, bg: currentBg });
          }
          currentFg = fg;
          currentBg = bg;
          currentCount = 1;
        }
      }
      if (currentCount > 0) {
        segments.push({ count: currentCount, fg: currentFg, bg: currentBg });
      }

      return (
        <box key={y} flexDirection="row">
          {segments.map((seg, i) => (
            <text key={i} fg={seg.fg} bg={seg.bg}>
              {"▀".repeat(seg.count)}
            </text>
          ))}
        </box>
      );
    });
  }, [halfBlockResult, colorMode]);

  return (
    <box flexDirection="column" flexGrow={1} padding={0}>
      {/* Main content: ASCII preview + sidebar */}
      <box flexDirection="row" flexGrow={1}>
        {/* ASCII preview area */}
        <box flexDirection="column" flexGrow={1} borderStyle="rounded" borderColor="#444444" padding={1}>
          {state === "idle" && (
            <box flexDirection="column" justifyContent="center" alignItems="center" flexGrow={1}>
              <text fg="#AAAAAA">Press [Space] to take a photo</text>
            </box>
          )}

          {(state === "countdown" || captureMutation.isPending) && (
            <box flexDirection="column" justifyContent="center" alignItems="center" flexGrow={1}>
              <ascii-font
                color="#FFCC00"
                font="huge"
                text={captureMutation.isPending ? "!" : String(countdown)}
              />
              <box marginTop={1}>
                <text fg="#888888">
                  {captureMutation.isPending ? "Capturing..." : "Say cheese..."}
                </text>
              </box>
            </box>
          )}

          {state === "preview" && (asciiResult || halfBlockResult) && (
            <box flexDirection="column" flexGrow={1} overflow="hidden" alignItems="center" justifyContent="center">
              {showFrame ? (
                <PolaroidFrame width={width} caption={getPolaroidCaption(captionIndex)}>
                  {halfBlock ? halfBlockElements : asciiElements}
                </PolaroidFrame>
              ) : (
                <box flexDirection="column">
                  {halfBlock ? halfBlockElements : asciiElements}
                </box>
              )}
            </box>
          )}

          {error && (
            <box marginTop={1}>
              <text fg="#FF6600">Error: {error}</text>
            </box>
          )}
        </box>

        {/* Sidebar with adjustments - only show in preview mode */}
        {state === "preview" && (
          <box
            flexDirection="column"
            width={30}
            marginLeft={1}
            borderStyle="rounded"
            borderColor="#444444"
            columnGap={2}
            padding={1}
          >
            <Slider
              label="Brightness"
              value={brightness}
              min={-100}
              max={100}
              step={10}
              width={20}
              focused={focusedSlider === "brightness"}
              onChange={setBrightness}
            />

            <Slider
              label="Contrast"
              value={contrast}
              min={-100}
              max={100}
              step={10}
              width={20}
              focused={focusedSlider === "contrast"}
              onChange={setContrast}
            />

            <Slider
              label="Gamma (midtones)"
              value={gamma}
              min={50}
              max={200}
              step={10}
              width={20}
              focused={focusedSlider === "gamma"}
              onChange={setGamma}
            />

            {/* Toggle buttons */}
            <box marginTop={1} flexDirection="column">
              <text fg="#FFCC00" marginBottom={1}>
                <b>Effects</b>
              </text>

              <box flexDirection="row" marginBottom={1}>
                <text fg={invert ? "#00FF00" : "#666666"}>
                  [I] Invert: {invert ? "ON" : "OFF"}
                </text>
              </box>

              <box flexDirection="row" marginBottom={1}>
                <text fg={edgeEnhance ? "#00FF00" : "#666666"}>
                  [E] Edges: {edgeEnhance ? "ON" : "OFF"}
                </text>
              </box>

              <box flexDirection="row" marginBottom={1}>
                <text fg={halfBlock ? "#00FF00" : "#666666"}>
                  [H] Half-block: {halfBlock ? "ON" : "OFF"}
                </text>
              </box>

              {halfBlock && (
                <box flexDirection="row">
                  <text fg={colorMode ? "#00FF00" : "#666666"}>
                    [C] Color: {colorMode ? "ON" : "OFF"}
                  </text>
                </box>
              )}
            </box>
          </box>
        )}
      </box>

      {/* Footer with controls */}
      <box marginTop={1} flexDirection="row">
        <text fg="#666666">
          [Space] {state === "preview" ? "Retake" : "Capture"}
        </text>
        {state === "preview" && (
          <>
            <text fg="#666666" marginLeft={2}>
              [S] {saveMutation.isPending ? "Saving..." : "Save"}
            </text>
            <text fg="#666666" marginLeft={2}>
              [P] Frame: {showFrame ? "ON" : "OFF"}
            </text>
            {showFrame && (
              <text fg="#666666" marginLeft={2}>
                [F] Caption
              </text>
            )}
          </>
        )}
        <text fg="#666666" marginLeft={2}>
          [Q] Quit
        </text>
        {saveMessage && (
          <text fg="#00FF00" marginLeft={2}>
            {saveMessage}
          </text>
        )}
      </box>
    </box>
  );
}
