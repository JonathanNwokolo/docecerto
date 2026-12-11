/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        linen: {
          DEFAULT: '#FBF5EC',
          surface: '#FFFDF9',
          sidebar: '#3A2219',
          secondary: '#F6ECDF',
          muted: '#F1E4D3',
          hover: '#EFE2D0',
          border: '#EADCC9',
        },
        copper: {
          DEFAULT: '#C2682B',
          dark: '#A2531E',
          soft: '#FCEBDA',
        },
        choco: {
          DEFAULT: '#3A2219',
          light: '#5A3628',
          deep: '#2A1812',
        },
        berry: {
          DEFAULT: '#D6456B',
          soft: '#FCE8EE',
        },
        sage: {
          DEFAULT: '#2F6F4E',
          dark: '#24583D',
          soft: '#EBF4EE',
        },
        cocoa: {
          DEFAULT: '#2B1D17',
          secondary: '#6B5A4E',
          subtle: '#9C8A7C',
        },
        alert: {
          DEFAULT: '#C0392B',
          soft: '#FDF2F0',
          border: '#F3CBC6',
        },
      },
      fontFamily: {
        sans: ['"DM Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        editorial: ['"DM Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Fraunces', 'Georgia', 'serif'],
      },
      boxShadow: {
        editorial: '0 1px 2px rgba(58, 34, 25, 0.05)',
        soft: '0 1px 2px rgba(58, 34, 25, 0.04), 0 8px 24px -12px rgba(58, 34, 25, 0.18)',
        lift: '0 2px 4px rgba(58, 34, 25, 0.06), 0 16px 32px -16px rgba(58, 34, 25, 0.28)',
      },
    },
  },
  plugins: [],
};
