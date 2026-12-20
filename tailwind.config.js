/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F7F6F0',
        surface: '#FFFFFF',
        subtle: '#F4F4F5',
        ink: '#202F28',
        'ink-secondary': '#52525B',
        'ink-muted': '#71717A',
        cobalt: '#28533E',
        'cobalt-soft': '#EDF2E9',
        emerald: '#10B981',
        amber: '#F59E0B',
        rose: '#EF4444',
      },
      fontFamily: {
        sans: [
          '"Instrument Sans"',
          '"PingFang SC"',
          '"Hiragino Sans GB"',
          '"Microsoft YaHei"',
          'system-ui',
          'sans-serif',
        ],
        display: [
          '"Instrument Sans"',
          '"PingFang SC"',
          '"Hiragino Sans GB"',
          '"Microsoft YaHei"',
          'system-ui',
          'sans-serif',
        ],
      },
      boxShadow: {
        card: '0 1px 2px rgba(9, 9, 11, 0.04), 0 0 0 1px rgba(9, 9, 11, 0.06)',
        'card-hover': '0 12px 28px -8px rgba(9, 9, 11, 0.08), 0 0 0 1px rgba(9, 9, 11, 0.1)',
        modal: '0 24px 48px -12px rgba(9, 9, 11, 0.18), 0 0 0 1px rgba(9, 9, 11, 0.08)',
        dock: '0 -8px 24px -12px rgba(9, 9, 11, 0.06)',
      },
      keyframes: {
        enter: {
          '0%': { opacity: '0', transform: 'translateY(8px) scale(0.99)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        'modal-in': {
          '0%': { opacity: '0', transform: 'translateY(10px) scale(0.97)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '200% 0' },
          '100%': { backgroundPosition: '-200% 0' },
        },
        'pulse-dot': {
          '0%, 80%, 100%': { transform: 'scale(0.75)', opacity: '0.35' },
          '40%': { transform: 'scale(1)', opacity: '1' },
        },
        bob: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-4px)' },
        },
        hop: {
          '0%, 100%': { transform: 'translateY(0)' },
          '45%': { transform: 'translateY(-7px)' },
        },
        'spin-slow': {
          '0%': { transform: 'rotate(0deg)' },
          '100%': { transform: 'rotate(360deg)' },
        },
        'glow-pulse': {
          '0%, 100%': { filter: 'drop-shadow(0 0 4px rgba(37, 99, 235, 0.35))' },
          '50%': { filter: 'drop-shadow(0 0 10px rgba(37, 99, 235, 0.7))' },
        },
        stamp: {
          '0%': { transform: 'scale(1.35) rotate(-8deg)', opacity: '0' },
          '65%': { transform: 'scale(0.96) rotate(-4deg)', opacity: '1' },
          '100%': { transform: 'scale(1) rotate(-4deg)', opacity: '1' },
        },
      },
      animation: {
        enter: 'enter 0.35s cubic-bezier(0.22, 1, 0.36, 1) both',
        'modal-in': 'modal-in 0.28s cubic-bezier(0.22, 1, 0.36, 1) both',
        shimmer: 'shimmer 2.2s linear infinite',
        'pulse-dot': 'pulse-dot 1.2s ease-in-out infinite',
        bob: 'bob 3.2s ease-in-out infinite',
        hop: 'hop 1.4s cubic-bezier(0.22, 1, 0.36, 1) infinite',
        'spin-slow': 'spin-slow 5s linear infinite',
        'glow-pulse': 'glow-pulse 2s ease-in-out infinite',
        stamp: 'stamp 0.4s cubic-bezier(0.22, 1, 0.36, 1) both',
      },
    },
  },
  plugins: [],
}
