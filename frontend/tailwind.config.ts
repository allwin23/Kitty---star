import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/features/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-inter)', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        heading: ['var(--font-inter)', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        body: ['var(--font-inter)', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        accent: ['var(--font-inter)', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        mascot: ['var(--font-inter)', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Consolas', 'monospace'],
      },
      colors: {
        canvas: 'var(--surface-canvas)',
        surface: {
          canvas: 'var(--surface-canvas)',
          card: 'var(--surface-card)',
          well: 'var(--surface-well)',
          recessed: 'var(--surface-recessed)',
          input: 'var(--surface-input)',
          elevated: 'var(--surface-elevated)',
        },
        hairline: 'var(--border-hairline)',
        control: 'var(--border-control)',
        ink: {
          primary: 'var(--text-primary)',
          muted: 'var(--text-muted)',
          faint: 'var(--text-faint)',
        },
        accent: {
          primary: 'var(--accent-primary)',
          primaryText: 'var(--accent-primary-text)',
          primarySoft: 'var(--accent-primary-soft)',
          heart: 'var(--accent-heart)',
          secondary: 'var(--accent-secondary)',
          secondarySoft: 'var(--accent-secondary-soft)',
          tertiary: 'var(--accent-tertiary)',
          tertiaryInk: 'var(--accent-tertiary-ink)',
        },
        semantic: {
          success: 'var(--semantic-success)',
          warning: 'var(--semantic-warning)',
          danger: 'var(--semantic-danger)',
        },
      },
      borderRadius: {
        card: '18px',
        button: '12px',
        input: '10px',
        pill: '9999px',
      },
    },
  },
  plugins: [],
};

export default config;
