/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        linen: {
          DEFAULT: '#FAF9F7',
          surface: '#FFFFFF',
          sidebar: '#F4F2EE',
          secondary: '#F4F2EE',
          muted: '#EFECE7',
          hover: '#EAE6DF',
          border: '#E5E1DA',
        },
        copper: {
          DEFAULT: '#B46927',
          dark: '#96551D',
          soft: '#FBF0E4',
        },
        sage: {
          DEFAULT: '#2F6F4E',
          dark: '#24583D',
          soft: '#EBF4EE',
        },
        cocoa: {
          DEFAULT: '#1F1B18',
          secondary: '#5E564F',
          subtle: '#8A8178',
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
      },
      boxShadow: {
        editorial: '0 1px 2px rgba(31, 27, 24, 0.04)',
      },
    },
  },
  plugins: [],
};
