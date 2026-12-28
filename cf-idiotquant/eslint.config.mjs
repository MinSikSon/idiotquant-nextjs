import nextVitals from 'eslint-config-next/core-web-vitals';

const config = [
  ...nextVitals,
  { ignores: ['.next/**', '.vercel/**', 'node_modules/**', 'public/**'] },
  { rules: {
    'react-hooks/set-state-in-effect': 'warn',
    'react-hooks/refs': 'warn',
    'react-hooks/immutability': 'warn',
    'react-hooks/use-memo': 'warn',
  } },
  { files: ['lib/rogue/**/*.ts'], rules: { 'react-hooks/rules-of-hooks': 'off' } },
];

export default config;
