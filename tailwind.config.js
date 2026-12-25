/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: '#07080F',
          900: '#0B0E1A',
          850: '#101426',
          800: '#151A30',
          700: '#1E2542',
          600: '#2A3358',
        },
        violet: {
          400: '#A78BFA',
          500: '#8B5CF6',
          600: '#7C3AED',
          700: '#6D28D9',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Space Grotesk"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        glow: '0 0 28px -4px rgba(139, 92, 246, 0.45)',
        'glow-lg': '0 0 48px -6px rgba(124, 58, 237, 0.55)',
        'glow-rose': '0 0 32px -4px rgba(244, 63, 94, 0.45)',
        'glow-emerald': '0 0 32px -4px rgba(16, 185, 129, 0.4)',
        card: '0 16px 40px -12px rgba(3, 5, 14, 0.72), 0 2px 8px -2px rgba(3, 5, 14, 0.5)',
      },
    },
  },
  plugins: [],
};
