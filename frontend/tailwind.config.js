/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        // keep `primary` so existing components still compile
        primary: {
          DEFAULT: "#1a6b3c",
          dark:    "#0d3d22",
          light:   "#2d9e5f",
        },
        // new semantic green scale
        green: {
          deep:    "#0d3d22",
          primary: "#1a6b3c",
          mid:     "#2e9e5e",
          light:   "#4ade80",
          pale:    "#d4edda",
        },
        gold: "#c8962e",
      },
      fontFamily: {
        sans: ["Plus Jakarta Sans", "sans-serif"],
      },
    },
  },
  plugins: [],
}
