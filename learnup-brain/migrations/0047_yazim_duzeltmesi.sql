-- 0047: başlangıç sorularında yazım düzeltmesi: "Ametalik" yerine "Ametallik". Tekrar çalıştırılabilir,
-- doğru şıkkı değiştirmez, satır silmez.
update public.yks_ai_questions
   set options = jsonb_set(options, '{B}', '"Ametallik özellik"')
 where options->>'B' = 'Ametalik özellik';
