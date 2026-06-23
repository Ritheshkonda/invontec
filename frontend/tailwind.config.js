/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        darkBg: '#0D1117',
        cardBg: '#161B22',
        borderBg: '#30363D',
      }
    },
  },
  plugins: [],
}
