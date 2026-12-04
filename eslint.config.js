import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'node_modules/**/*', 'django_olympiad/**/*'],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
