import type { PluginConfig } from '../types.js'

/** The basics. */
export default {
  plugins: ['import-x'],

  rules: {
    // analysis/correctness
    'import-x/no-unresolved': 'error',
    'import-x/named': 'error',
    'import-x/namespace': 'error',
    'import-x/default': 'error',
    'import-x/export': 'error',

    // red flags (thus, warnings)
    'import-x/no-named-as-default': 'warn',
    'import-x/no-named-as-default-member': 'warn',
    'import-x/no-duplicates': 'warn',
    'import-x/no-self-import': 'warn',
  },

  // need all these for parsing dependencies (even if _your_ code doesn't need
  // all of them)
  parserOptions: {
    sourceType: 'module',
    ecmaVersion: 2018,
  },
} satisfies PluginConfig
