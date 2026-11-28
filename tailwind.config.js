/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#0b1220',
        sidebar: '#111c2e',
        card: '#142238',
        linec: '#263b58',
        text: '#edf2f7',
        muted: '#9fb0c7',
        pitch: '#146044',
        teamA: '#ff6b6b',
        teamB: '#45b7ff',
        teamU: '#f4d35e',
        navy: '#102c4c',
        blue: '#2479c8',
        green: '#13845d',
        paper: '#f3f7fb',
        ink: '#18324b',
        inkmuted: '#61758a',
        paperline: '#d8e3ee',
      },
      fontFamily: {
        sans: ['Pretendard', 'Inter', 'Malgun Gothic', 'Apple SD Gothic Neo', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        card: '14px',
      },
    },
  },
  plugins: [],
};
