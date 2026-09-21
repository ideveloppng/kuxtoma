import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ['selector', '[data-theme="dark"]'],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // All colours resolve to CSS variables (see globals.css) so light and dark themes share one set of class names.
        page: 'rgb(var(--page) / <alpha-value>)',
        soft: 'rgb(var(--soft) / <alpha-value>)',
        ink: 'rgb(var(--ink) / <alpha-value>)',
        muted: 'rgb(var(--muted) / <alpha-value>)',
        hairline: 'rgb(var(--hairline) / <alpha-value>)',
        field: 'rgb(var(--field) / <alpha-value>)',
        accent: 'rgb(var(--accent) / <alpha-value>)',
        'accent-strong': 'rgb(var(--accent-strong) / <alpha-value>)',
        success: 'rgb(var(--success) / <alpha-value>)',
        'success-strong': 'rgb(var(--success-strong) / <alpha-value>)',
        warning: 'rgb(var(--warning) / <alpha-value>)',
        'warning-strong': 'rgb(var(--warning-strong) / <alpha-value>)',
        danger: 'rgb(var(--danger) / <alpha-value>)',
        'danger-strong': 'rgb(var(--danger-strong) / <alpha-value>)',
        // Fixed dark surfaces that stay dark in both themes (hero sections, sidebars, scrims).
        deep: 'rgb(var(--deep) / <alpha-value>)',
        'panel-dark': 'rgb(var(--panel-dark) / <alpha-value>)',
        // Legacy names still used by the vendor dashboard.
        surface: 'rgb(var(--soft) / <alpha-value>)',
        'accent-dark': 'rgb(var(--accent-strong) / <alpha-value>)',
      },
      borderRadius: {
        ui: '8px', // design-system radius for fields, cards and media
        md: '10px',
        lg: '14px',
        xl: '18px',
        '2xl': '22px',
        '3xl': '28px',
      },
      backgroundImage: {
        "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
        "gradient-conic":
          "conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))",
      },
    },
  },
  plugins: [],
};
export default config;
