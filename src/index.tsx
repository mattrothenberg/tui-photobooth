/**
 * TUI Photo Booth - Entry Point
 * 
 * ASCII art photo booth for your terminal.
 * Run with: bun start
 */

import { createCliRenderer } from "@opentui/core";
import { createRoot } from "@opentui/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AsciiCamera } from "./AsciiCamera";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 0,
      staleTime: Infinity,
    },
  },
});

const renderer = await createCliRenderer({
  exitOnCtrlC: true,
});

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <box flexDirection="column" flexGrow={1}>
        <AsciiCamera width={100} height={28} onQuit={() => renderer.destroy()} />
      </box>
    </QueryClientProvider>
  );
}

// @ts-ignore
createRoot(renderer).render(<App />);
