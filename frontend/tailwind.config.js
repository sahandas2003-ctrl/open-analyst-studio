/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', "Inter", "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        obsidian: {
          950: "#070709",
          900: "#0b0b0f",
          850: "#111116",
          800: "#16161d",
          750: "#1c1c25",
          700: "#24242f",
        },
        spotify: {
          500: "#1DB954",
          400: "#1ED760",
          600: "#169C46",
        },
      },
      boxShadow: {
        glow: "0 0 35px -8px rgba(29, 185, 84, 0.35)",
        card: "0 16px 40px -16px rgba(0, 0, 0, 0.7)",
      },
      animation: {
        "pulse-slow": "pulse 4s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        "float-slow": "floatSlow 14s ease-in-out infinite",
      },
      keyframes: {
        floatSlow: {
          "0%, 100%": { transform: "translate3d(0px, 0px, 0px) scale(1)" },
          "50%": { transform: "translate3d(18px, -22px, 0px) scale(1.06)" },
        },
      },
    },
  },
  plugins: [],
};
