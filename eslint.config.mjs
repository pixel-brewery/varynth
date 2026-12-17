import js from '@eslint/js';
import nx from '@nx/eslint-plugin';
import { createProjectGraphAsync } from '@nx/devkit';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Initialize Nx's graph before enforcing dependency boundaries in a fresh checkout.
await createProjectGraphAsync({ exitOnError: false });

const sourceFiles = ['**/*.{js,cjs,mjs,ts,mts}'];

export default [
  {
    ignores: [
      '.agents/**',
      '.angular/**',
      '.codex/**',
      '.codex-work/**',
      '.nx/**',
      '.yarn/**',
      'coverage/**',
      'design-system/**',
      'dist/**',
      '**/.generated/**',
      'libs/frontend/features/*/src/api/**',
      'prototype/assets/**',
    ],
  },
  { ...js.configs.recommended, files: sourceFiles },
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,mts}'],
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    files: sourceFiles,
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
  {
    files: ['apps/**/*.ts', 'libs/**/*.ts'],
    plugins: { '@nx': nx },
    rules: {
      '@nx/enforce-module-boundaries': [
        'error',
        {
          depConstraints: [
            {
              sourceTag: 'scope:frontend',
              notDependOnLibsWithTags: ['scope:backend', 'scope:desktop'],
            },
            {
              sourceTag: 'scope:desktop',
              onlyDependOnLibsWithTags: ['scope:backend', 'scope:desktop'],
            },
            {
              sourceTag: 'scope:backend',
              notDependOnLibsWithTags: ['scope:frontend', 'scope:desktop'],
            },
          ],
        },
      ],
    },
  },
  {
    files: ['apps/**/*.ts', 'libs/**/*.ts'],
    rules: {
      // The Mosaik main entries register or pull in every element and defeat tree shaking.
      'no-restricted-syntax': [
        'error',
        {
          selector:
            'ImportExpression > Literal[value=/^@pixel-brewery.mosaik-elements-(angular|foundation)$/]',
          message:
            'A dynamic import of a Mosaik main entry loads every element. Import the entry that declares the name.',
        },
      ],
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@pixel-brewery/mosaik-elements-foundation',
              message:
                'The Foundation main entry registers every Mosaik element. Import from the entry that declares the name, such as @pixel-brewery/mosaik-elements-foundation/components/<name>.',
            },
            {
              name: '@pixel-brewery/mosaik-elements-angular',
              message:
                'Import Mosaik Angular symbols from their entry point: @pixel-brewery/mosaik-elements-angular/components/<name>, /cdk/<name> or /runtime.',
            },
          ],
          patterns: [
            {
              group: ['@pixel-brewery/mosaik-*/dist/**'],
              message:
                'Mosaik publishes no dist paths. Import from the package entry point that declares the name.',
            },
          ],
        },
      ],
    },
  },
];
