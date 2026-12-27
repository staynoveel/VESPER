import ts from 'typescript-eslint'
import hooks from 'eslint-plugin-react-hooks'
export default [...ts.configs.recommended, { files: ['src/**/*.{ts,tsx}'], plugins: { 'react-hooks': hooks },
  rules: { 'react-hooks/rules-of-hooks': 'error', 'react-hooks/exhaustive-deps': 'off', '@typescript-eslint/no-explicit-any': 'off', '@typescript-eslint/no-unused-expressions': 'off', '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' }] } }]
