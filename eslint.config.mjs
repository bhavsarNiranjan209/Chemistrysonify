import js from '@eslint/js'
import astro from 'eslint-plugin-astro'
import tseslint from 'typescript-eslint'
import globals from 'globals'
import { defineConfig, globalIgnores } from 'eslint/config'
export default defineConfig(
  globalIgnores([
    'dist/**',
    '.astro/**',
    '.qa/**',
    '.wrangler/**',
    'spiffy-sphere/**',
    'node_modules/**',
  ]),
  { files: ['**/*.{js,mjs,ts}'], extends: [js.configs.recommended] },
  { files: ['**/*.ts'], extends: [tseslint.configs.recommended] },
  ...astro.configs.recommended,
  {
    files: ['src/**/*.{js,ts,astro}', 'public/*.js', 'tests/*.mjs'],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['*.{js,mjs}', 'tests/**/*.{js,mjs}', 'scripts/**/*.{js,mjs}'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['**/*.{js,mjs,ts}'],
    rules: {
      'no-eval': 'error',
      'no-new-func': 'error',
      'no-restricted-syntax': [
        'error',
        {
          selector: "AssignmentExpression[left.property.name='innerHTML']",
          message: 'Build UI with textContent and DOM nodes.',
        },
      ],
    },
  },
)
