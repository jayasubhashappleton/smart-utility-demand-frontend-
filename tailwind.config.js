/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          dark: '#0f172a',      // Slate 900
          card: '#1e293b',      // Slate 800
          border: '#334155',    // Slate 700
          teal: '#0d9488',      // Teal 600
          teallight: '#2dd4bf',  // Teal 400
          text: '#f1f5f9',      // Slate 100
          muted: '#94a3b8',     // Slate 400
        }
      },
      fontFamily: {
        sans: ['Outfit', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        glass: '0 8px 32px 0 rgba(0, 0, 0, 0.37)',
        'glass-hover': '0 8px 32px 0 rgba(13, 148, 136, 0.2)',
      }
    },
  },
  plugins: [],
}
