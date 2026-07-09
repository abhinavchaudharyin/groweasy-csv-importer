import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // "Control tower" palette: deep charcoal/navy base, warm amber
        // accent for actions, teal for success/imported, clay for skipped.
        base: {
          950: "#0B0F14",
          900: "#111823",
          800: "#182432",
          700: "#22303F",
          600: "#374A5C",
        },
        amber: {
          400: "#F2B441",
          500: "#E39A1F",
        },
        teal: {
          400: "#3FC1A0",
          500: "#2AA184",
        },
        clay: {
          400: "#E27D5B",
          500: "#C86545",
        },
        paper: "#F6F3EC",
      },
      fontFamily: {
        display: ["var(--font-display)"],
        body: ["var(--font-body)"],
        mono: ["var(--font-mono)"],
      },
      boxShadow: {
        panel: "0 1px 0 rgba(255,255,255,0.04) inset, 0 8px 24px rgba(0,0,0,0.25)",
      },
    },
  },
  plugins: [],
};

export default config;
