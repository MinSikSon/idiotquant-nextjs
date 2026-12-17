const config = {
  darkMode: ["class"], // class 기반으로 제어
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",

    "./src/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  plugins: [require('@tailwindcss/typography')],

  mode: 'jit',


  theme: {
    extend: {
      borderRadius: {
        lg: "var(--radius-control)",
        xl: "var(--radius-input)",
        "2xl": "var(--radius-panel)",
      },
      backgroundImage: {
        "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
        "gradient-conic":
          "conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))",
      },
      animation: {
        marquee: "marquee 12s linear infinite",
        marquee2: "marquee2 12s linear infinite",
        'gradient-xy': 'gradient-xy 3s ease infinite',
        float: 'float 8s ease-in-out infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-14px)' },
        },
        marquee: {
          "0%": { transform: "translateX(0%)" },
          "100%": { transform: "translateX(-100%)" },
        },
        marquee2: {
          "0%": { transform: "translateX(100%)" },
          "100%": { transform: "translateX(0%)" },
        },
        'gradient-xy': {
          '0%, 100%': { 'background-size': '400% 400%', 'background-position': 'left center' },
          '50%': { 'background-size': '200% 200%', 'background-position': 'right center' },
        },
      },
      fontSize: {
        xs: ["0.75rem", { lineHeight: "var(--ui-line-height-xs, 1rem)" }],
        sm: ["0.875rem", { lineHeight: "var(--ui-line-height-sm, 1.25rem)" }],
      },
      fontWeight: {
        thin: "var(--ui-font-regular, 100)",
        extralight: "var(--ui-font-regular, 200)",
        light: "var(--ui-font-regular, 300)",
        normal: "400",
        medium: "var(--ui-font-regular, 500)",
        semibold: "600",
        bold: "var(--ui-font-emphasis, 700)",
        extrabold: "var(--ui-font-emphasis, 800)",
        black: "var(--ui-font-emphasis, 900)",
      },
      fontFamily: {
        sans: ["var(--font-sans)"],
        mono: ["var(--font-mono)"],
        serif: ["var(--font-serif-kr)"],
      },
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",

        brand: {
          DEFAULT: "rgb(var(--service-action-rgb) / <alpha-value>)",
          hover: "rgb(var(--service-action-hover-rgb) / <alpha-value>)",
          on: "rgb(var(--service-action-ink-rgb) / <alpha-value>)",
          light: "rgb(var(--service-soft-rgb) / <alpha-value>)",
          muted: "rgb(var(--service-soft-rgb) / <alpha-value>)",
          ink: "rgb(var(--brand-ink) / <alpha-value>)",
          "ink-hover": "rgb(var(--brand-ink-hover) / <alpha-value>)",
          "light-hover": "rgb(var(--service-line-rgb) / <alpha-value>)",
        },

        surface: {
          canvas: "rgb(var(--service-canvas-rgb) / <alpha-value>)",
          card: "rgb(var(--service-panel-rgb) / <alpha-value>)",
          muted: "rgb(var(--service-soft-rgb) / <alpha-value>)",
          "muted-hover": "rgb(var(--service-hover-rgb) / <alpha-value>)",
        },

        "surface-dark": {
          canvas: "rgb(var(--service-canvas-rgb) / <alpha-value>)",
          DEFAULT: "rgb(var(--service-canvas-rgb) / <alpha-value>)",
          card: "rgb(var(--service-panel-rgb) / <alpha-value>)",
          hover: "rgb(var(--service-hover-rgb) / <alpha-value>)",
          muted: "rgb(var(--service-soft-rgb) / <alpha-value>)",
          // 테두리는 아래 border-subtle.dark 와 같은 값이다. 이름이 둘인 것은
          // 역사적 이유이고, 값이 갈라지면 안 된다 — 아래 주석 참고.
          border: "rgb(var(--service-line-rgb) / <alpha-value>)",
          elevated: "rgb(var(--service-elevated-rgb) / <alpha-value>)",
        },

        "border-subtle": {
          DEFAULT: "rgb(var(--service-line-rgb) / <alpha-value>)",
          dark: "rgb(var(--service-line-rgb) / <alpha-value>)",
        },
      },
    },
  },
};
export default config;
