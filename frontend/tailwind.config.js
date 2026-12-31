/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#f0f3f9',
          100: '#dae2f0',
          200: '#b8c7e3',
          300: '#8fa5d1',
          400: '#6a83be',
          500: '#4a64a8',
          600: '#3a4f8a',
          700: '#2d3d6b',
          800: '#1e2a4a',
          900: '#0f1729',
          950: '#080c18',
        },
        success: { 50: '#f0fdf4', 500: '#22c55e', 600: '#16a34a' },
        warning: { 50: '#fffbeb', 500: '#f59e0b', 600: '#d97706' },
        danger: { 50: '#fef2f2', 500: '#ef4444', 600: '#dc2626' },
      },
    },
  },
  plugins: [require('@tailwindcss/forms')],
};
