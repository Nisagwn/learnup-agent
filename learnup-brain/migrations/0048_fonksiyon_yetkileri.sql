-- 0048 — Güvenlik danışmanının 18 uyarısı.
--
-- 1) search_path sabitlenmemiş 16 fonksiyon: çağıranın arama yoluna sahte bir tablo ya da operatör
--    konursa fonksiyon onu kullanabilir. Gövdeler değişmez, yalnız yol sabitlenir.
--    `extensions` da yolda: pgvector'ün operatörleri (<=>) kuruluma göre orada olabilir.
-- 2) handle_new_user() yalnız kayıt tetikleyicisidir, dışarıdan çağrılmasına gerek yok.
--    Tetikleyicinin çalışması için EXECUTE yetkisi gerekmez, yani kayıt etkilenmez.
--
-- Tekrar çalıştırılabilir. Geri alma: alter function … reset search_path / grant execute …

do $$
declare f regprocedure;
begin
  for f in
    select p.oid::regprocedure
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in (
        'set_updated_at', 'match_yks_knowledge', 'distractor_traps', 'forbid_source_type_change',
        'weak_kazanimlar', 'match_session_memories', 'sinif_mevcudu', 'sinif_ozeti', 'sinif_isi_haritasi',
        'sinif_zayif_kazanimlar', 'yonetim_denetim_degismez', 'match_yks_exemplars',
        'sinif_unite_zayif_ogrenciler', 'sinif_gunluk_trend', 'havuz_stok', 'sohbet_oturumlari')
      and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')
  loop
    execute format('alter function %s set search_path = public, extensions', f);
  end loop;
end $$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
