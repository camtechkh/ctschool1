/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: { sans: ["Kantumruy Pro", "Noto Sans Khmer", "Khmer OS Siemreap", "Inter", "system-ui", "sans-serif"] },
      colors: { brand: { 50: "#eaf2fb", 100: "#d4e5f7", 400: "#4a90d9", 500: "#1f6fbf", 600: "#1763ad", 700: "#124f8c" } },
    },
  },
  plugins: [],
};
