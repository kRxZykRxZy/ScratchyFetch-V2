/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        scratch: {
          orange: '#f16b3b',
          red: '#df572e',
        },
      },
      fontFamily: {
        sans: ['DM Sans', 'Inter', 'ui-sans-serif', 'system-ui'],
        display: ['Manrope', 'DM Sans', 'ui-sans-serif'],
      },
    },
  },
  plugins: [],
}
