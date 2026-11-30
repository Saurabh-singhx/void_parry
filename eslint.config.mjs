import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.ts'],
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  // Rule: shared/ cannot import app, core, or features
  {
    files: ['src/shared/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['@app/*', '@core/*', '@features/*'], message: 'shared/ must stay dependency-free.' },
          ],
        },
      ],
    },
  },
  // Rule: core/ never imports features/ or app/
  {
    files: ['src/core/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['@app/*', '@features/*', '../features/*', '../../features/*'], message: 'core/ must never import features/ or app/.' },
          ],
        },
      ],
    },
  },
  // Rule: A feature never imports app/ or another feature
  {
    files: ['src/features/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['@app/*', '@features/*', '../../features/*', '../../../features/*'], message: 'Features must not import app/ or other features; communicate via typed events or interfaces wired in src/app/.' },
          ],
        },
      ],
    },
  },
  // Rule: combat/ imports no three.js, DOM, or audio code
  {
    files: ['src/features/combat/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['three', 'three/*', '@app/*', '@features/*'], message: 'combat/ must stay pure: no three.js, DOM, audio, or other feature imports.' },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'window', message: 'combat/ must not access DOM window.' },
        { name: 'document', message: 'combat/ must not access DOM document.' },
      ],
    },
  },
  // Rule: app/ imports features only through each feature's index.ts
  {
    files: ['src/app/**/*.ts', 'src/main.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['@features/*/*'], message: 'Import features only via their public @features/<name>/index.ts entry.' },
          ],
        },
      ],
    },
  },
);
