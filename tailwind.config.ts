import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#17202A",
        mist: "#F4F7F8",
        pulse: "#2F7D7E",
        coral: "#D96C5F",
        gold: "#D99A36"
      },
      boxShadow: {
        widget: "0 18px 50px rgba(23, 32, 42, 0.18)"
      }
    }
  },
  plugins: []
} satisfies Config;
