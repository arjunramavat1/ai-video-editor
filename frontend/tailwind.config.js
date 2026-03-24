/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        'app-bg': '#0D0D1A',
        'app-panel': '#111127',
        'app-border': '#1E1E3F',
        accent: '#7C3AED',
      },
    },
  },
  plugins: [],
};
