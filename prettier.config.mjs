export default {
  plugins: ['prettier-plugin-astro', 'prettier-plugin-tailwindcss'],
  tailwindStylesheet: './src/styles/utilities.css',
  singleQuote: true,
  semi: false,
  printWidth: 100,
  endOfLine: 'lf',
  overrides: [{ files: '*.astro', options: { parser: 'astro' } }],
}
