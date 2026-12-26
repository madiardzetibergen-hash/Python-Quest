/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        night: {
          950: '#0D1526',
          900: '#121D33',
          850: '#172134',
          800: '#1B2233',
          700: '#253149',
          600: '#334361',
        },
        parchment: {
          50: '#FAF4E8',
          100: '#F5ECDA',
          200: '#F1E5CB',
          300: '#E8D7B6',
          400: '#D8C094',
          500: '#B89B6B',
        },
        gold: {
          300: '#FFE07D',
          400: '#FBCB48',
          500: '#EAA926',
          600: '#B67D22',
          700: '#7C5212',
        },
        emeraldQuest: {
          400: '#8AE373',
          500: '#70D357',
          600: '#49AA3B',
          700: '#2B733F',
        },
        coralQuest: {
          400: '#E88378',
          500: '#D9695D',
          600: '#B24B40',
        },
        ink: {
          900: '#24221F',
          700: '#49423A',
          500: '#6D6357',
        },
      },
      fontFamily: {
        display: ['"Press Start 2P"', '"Pixelify Sans"', 'monospace'],
        sans: ['Nunito', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Consolas', 'monospace'],
      },
    },
  },
  plugins: [],
};
