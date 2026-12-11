import baseConfig from '@1stg/prettier-config'

export default {
  ...baseConfig,
  printWidth: 80,
  overrides: [
    ...baseConfig.overrides,
    {
      files: ['**/*.js'],
      options: {
        parser: 'babel-flow',
      },
    },
    {
      files: ['**/.changeset/*.md'],
      options: {
        singleQuote: false,
      },
    },
  ],
}
