// ESLint flat config (ESM) — typescript-eslint tabanlı, tip-bilgisiz (hızlı) preset.
import tseslint from 'typescript-eslint'

export default tseslint.config(
  { ignores: ['dist', 'node_modules'] },
  ...tseslint.configs.recommended,
  {
    rules: {
      // Blueprint'lerde OpenAI/DeepSeek dinamik yanıt tipleri için `any` kullanılabiliyor.
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      // supabase-js hatayı FIRLATMAZ. `error` alınmadan okunan sonuç, arızayı "kayıt yok" sanar.
      'no-restricted-syntax': ['error', {
        selector: "VariableDeclarator[init.type='AwaitExpression'][init.argument.callee.type='MemberExpression'] > ObjectPattern:has(> Property[key.name=/^(data|count)$/]):not(:has(> Property[key.name='error']))",
        message: "Sorgu hatası yutuluyor: `kesin(...)` ile sar (lib/pg.ts) ya da `error` alanını oku.",
      }],
    },
  },
  // Elle çalıştırılan araçlar: çıktıyı geliştirici görür, kullanıcı verisi yazmaz.
  { files: ['src/scripts/**'], rules: { 'no-restricted-syntax': 'off' } },
)
