-- =============================================================================
-- 0040 — bitki_kaldir: "column reference item_id is ambiguous" düzeltmesi
--
-- Ön koşul: 0011. Idempotent (create or replace).
--
-- ═══ SORUN — ÖLÇÜLDÜ ═══
-- 0011'deki bitki_kaldir `returns table (item_id text, …)` diyor. PL/pgSQL'de dönüş sütunları
-- fonksiyon gövdesinde DEĞİŞKEN olarak da görünür; `on conflict (user_id, item_id)` satırındaki
-- item_id hem bu değişkene hem inventory.item_id sütununa işaret ettiği için Postgres her
-- çağrıda 42702 "column reference item_id is ambiguous" fırlatır. Yani POST /garden/remove
-- (Bahçem → "Sök") hiç çalışmıyor: transaction geri sarıldığı için veri bozulmuyor ama bitki
-- de sökülemiyor. PGlite üzerinde 0011 olduğu gibi çalıştırılarak doğrulandı.
--
-- ═══ ÇÖZÜM ═══
-- Gövdeye `#variable_conflict use_column`: belirsiz adlar tablo sütunu olarak okunur.
-- İmza ve davranış DEĞİŞMEZ; yalnız fonksiyon yeniden tanımlanır.
-- =============================================================================
set search_path to public, extensions;

-- ── 3) BİTKİ KALDIR — bahçeden sil + envanter +1, tek transaction ───────────
create or replace function public.bitki_kaldir(
  p_user_id  uuid,
  p_plant_id uuid
)
returns table (item_id text, new_count int)
language plpgsql
security definer
set search_path = public, extensions
as $$
#variable_conflict use_column
declare
  v_item  text;
  v_count int;
begin
  delete from public.garden
   where id = p_plant_id and user_id = p_user_id   -- SAHİPLİK: başkasının bitkisi silinemez
   returning garden.item_id into v_item;
  if v_item is null then
    raise exception 'bitki_yok' using errcode = 'P0002';
  end if;

  insert into public.inventory (user_id, item_id, kind, count)
       values (p_user_id, v_item, 'seed', 1)
  on conflict (user_id, item_id)
       do update set count = public.inventory.count + 1
    returning public.inventory.count into v_count;  -- iade patlarsa SİLME de geri sarılır

  return query select v_item, v_count;
end $$;


-- DOĞRULAMA: bir test bitkisiyle
--   select * from public.bitki_kaldir('<ogrenci-uuid>', '<bitki-uuid>');  -- hata vermemeli,
--   item_id + yeni envanter sayısı dönmeli.
