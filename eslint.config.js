import js from '@eslint/js';
import functional from 'eslint-plugin-functional';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';

export default tseslint.config(
  { ignores: ['dist', 'node_modules'] },
  {
    files: ['**/*.{js,mjs,cjs,ts,mts,cts}'],
    extends: [
      js.configs.recommended,
      ...tseslint.configs.recommended,
      prettier,
    ],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {
        ...globals.node,
      },
    },
  },
  {
    files: ['apps/*/src/lib/**/*.ts', 'apps/*/src/types/**/*.ts'],
    languageOptions: { parserOptions: { projectService: true } },
    plugins: { functional },
    rules: {
      'functional/immutable-data': 'error',
      'functional/no-let': 'error',
      'functional/no-loop-statements': 'error',
      'functional/type-declaration-immutability': [
        'error',
        { rules: [{ identifiers: '.+', immutability: 'ReadonlyDeep' }] },
      ],
      'functional/no-classes': 'error',
      'functional/no-this-expressions': 'error',
    },
  },
);
