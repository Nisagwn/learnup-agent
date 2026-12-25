-- =============================================================================
-- 0044 — KARAKTER HESAPTA  (öğrencinin bahçede seçtiği karakter)
--
-- Ön koşul: 0001 (profiles), 0019 (kolon yetkisi). Idempotent.
--
-- Karakter yalnız tarayıcıda duruyordu: başka cihazda kayboluyordu.
-- profiles.avatar KULLANILMADI: o alan lig sıralamasındaki yüzü tutar, değerleri ayrıdır.
--
-- NULL = henüz seçmedi. Geçerli değerler sunucuda denetlenir
-- (learnup-brain/src/lib/bahce-oyunu.ts, KARAKTERLER); yeni karakter eklemek migration istemez.
-- 0019 gereği istemci bu kolonu YAZAMAZ; yalnız brain (service_role) yazar.
-- =============================================================================
set search_path to public, extensions;

alter table public.profiles add column if not exists karakter text;

comment on column public.profiles.karakter is
  'Bahçede seçilen karakter (0044). NULL = henüz seçmedi. Yalnız brain yazar.';

-- PostgREST yeni kolonu hemen görsün
notify pgrst, 'reload schema';

-- DOĞRULAMA:
--   select karakter, count(*) from public.profiles group by 1;
--   select has_column_privilege('authenticated', 'public.profiles', 'karakter', 'UPDATE'); -- false
-- GERİ ALMA:
--   alter table public.profiles drop column if exists karakter;
