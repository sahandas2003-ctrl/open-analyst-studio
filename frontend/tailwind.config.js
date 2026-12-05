/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Space Grotesk"', "Inter", "system-ui", "sans-serif"],
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "SFMono-Regular", "monospace"],
      },
      boxShadow: {
        brand: "0 12px 36px -10px rgba(37, 99, 235, 0.45)",
        card: "0 20px 50px -24px rgba(2, 6, 23, 0.55)",
      },
      animation: {
        "float-slow": "floatSlow 14s ease-in-out infinite",
      },
      keyframes: {
        floatSlow: {
          "0%, 100%": { transform: "translate3d(0px, 0px, 0px) scale(1)" },
          "50%": { transform: "translate3d(16px, -20px, 0px) scale(1.05)" },
        },
      },
    },
  },
  plugins: [],
};
