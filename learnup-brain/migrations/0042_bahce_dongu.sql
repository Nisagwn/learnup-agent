-- =============================================================================
-- LearnUp — 0042_bahce_dongu.sql   (BAHÇE DÖNGÜSÜ: coin kazanma, susama, sürpriz, tür)
-- Kurallar: docs/design/BAHCE-KURALLARI.md. Idempotent — Studio SQL Editor'e yapıştır & RUN.
-- Ön koşul: 0004, 0005, 0011, 0039, 0041.
--
-- Neden:
--   · Coin hiçbir yerde KAZANILMIYORDU: gamification.coins 0'dan başlıyor, yalnız düşüyordu.
--   · user_mastery.srs_due_at hiç YAZILMIYORDU: ağaçlar susamıyor, kuyunun işi kalmıyordu.
-- İçerik:
--   A) record_answer — coin DELTA olarak eklenir (aynı anda yapılan alışveriş geri sarılmaz)
--   B) Geçmiş doğru cevaplar için bir kerelik coin ve eksik tekrar tarihleri
--   C) bahce_gunluk.surpriz + bahce_surpriz_al — günün sürprizi günde bir kez alınır
--   D) bahce_tur_degistir — ağacın türü çantadaki tohumla değişir, büyümesi korunur
-- =============================================================================
set search_path to public, extensions;

begin;

-- ── A) record_answer: coin'i kilitli satırdaki GÜNCEL bakiyeye ekle ──────────
-- Uygulama gamification'ı okuyup bütün olarak geri yazıyor. Araya giren bir satın alma
-- (satin_al) bu yazımla geri sarılır, ürün bedavaya gelirdi. Bakiye artık p_gamification'dan
-- değil, kilitlenen satırdan okunur; p_coin yalnız bu cevabın kazancıdır (ilk cevapta devir dahil).
create or replace function public.record_answer_coin(
  p_coin int, p_user_id uuid, p_log jsonb, p_srs jsonb, p_gamification jsonb, p_unlocked_badges jsonb, p_league jsonb
) returns uuid
language plpgsql security definer
set search_path = public, extensions
as $$
declare
  v_bakiye int;
begin
  if p_coin < 0 or p_coin > 420 then raise exception 'coin aralik disi: %', p_coin; end if;
  select coalesce((gamification->>'coins')::int, 0) into v_bakiye
    from public.profiles where id = p_user_id for update;
  return public.record_answer(
    p_user_id, p_log, p_srs,
    jsonb_set(p_gamification, '{coins}', to_jsonb(coalesce(v_bakiye, 0) + p_coin)),
    null, null, p_unlocked_badges, p_league);
end $$;

-- ── B) Bir kerelik devir ─────────────────────────────────────────────────────
-- Hoş geldin 20 coin (en ucuz tohum) + bugüne kadarki her doğru cevap için 2, en çok 400.
update public.profiles
   set gamification = coalesce(gamification, '{}'::jsonb)
     || jsonb_build_object(
          'coins', coalesce((gamification->>'coins')::int, 0)
                   + least(400, 20 + 2 * coalesce((gamification->>'correctAnswers')::int, 0)),
          'coinDevri', true)
 where not coalesce((gamification->>'coinDevri')::boolean, false);

-- Çalışılmış ama tekrar tarihi olmayan kazanımlar: son çalışmadan 3 gün sonra.
update public.user_mastery
   set srs_box = greatest(srs_box, 1), srs_due_at = updated_at + interval '3 days'
 where attempts > 0 and srs_due_at is null;

-- ── C) Günün sürprizi ────────────────────────────────────────────────────────
alter table public.bahce_gunluk add column if not exists surpriz text;
comment on column public.bahce_gunluk.surpriz is 'O gün alınan sürpriz (0042). NULL: alınmadı ya da yoktu.';

create or replace function public.bahce_surpriz_al(
  p_user_id uuid, p_tur text, p_item_id text, p_kind text, p_coin int
) returns table (coins int, new_count int)
language plpgsql security definer
set search_path = public, extensions
as $$
declare
  v_n     int;
  v_coins int;
  v_count int := 0;
begin
  insert into public.bahce_gunluk as b (user_id, surpriz) values (p_user_id, p_tur)
  on conflict (gun, user_id) do update set surpriz = excluded.surpriz where b.surpriz is null;
  get diagnostics v_n = row_count;
  if v_n = 0 then raise exception 'surpriz_alindi' using errcode = 'P0001'; end if;

  update public.profiles
     set gamification = jsonb_set(coalesce(gamification, '{}'::jsonb), '{coins}',
           to_jsonb(coalesce((gamification->>'coins')::int, 0) + greatest(0, least(p_coin, 50))))
   where id = p_user_id
   returning (gamification->>'coins')::int into v_coins;
  if v_coins is null then raise exception 'profil yok: %', p_user_id using errcode = 'P0002'; end if;

  if p_item_id is not null then
    insert into public.inventory as i (user_id, item_id, kind, count) values (p_user_id, p_item_id, p_kind, 1)
    on conflict (user_id, item_id) do update set count = i.count + 1
    returning i.count into v_count;
  end if;
  return query select v_coins, v_count;
end $$;

-- ── D) Tür değişimi: çantadan bir tohum düşer, ağacın ünitesi ve evresi aynı kalır ──
create or replace function public.bahce_tur_degistir(p_user_id uuid, p_nesne_id uuid, p_item_id text)
returns table (remaining int)
language plpgsql security definer
set search_path = public, extensions
as $$
declare
  v_count int;
begin
  update public.inventory i set count = i.count - 1
   where i.user_id = p_user_id and i.item_id = p_item_id and i.count > 0
   returning i.count into v_count;
  if v_count is null then raise exception 'tohum_yok' using errcode = 'P0001'; end if;
  update public.bahce_nesneler n set item_id = p_item_id
   where n.id = p_nesne_id and n.user_id = p_user_id and n.tur = 'agac' and n.item_id <> p_item_id;
  if not found then raise exception 'agac_yok' using errcode = 'P0002'; end if;  -- tohum −1 de geri sarılır
  return query select v_count;
end $$;

revoke execute on function public.record_answer_coin(int, uuid, jsonb, jsonb, jsonb, jsonb, jsonb) from public, anon, authenticated;
revoke execute on function public.bahce_surpriz_al(uuid, text, text, text, int) from public, anon, authenticated;
revoke execute on function public.bahce_tur_degistir(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.record_answer_coin(int, uuid, jsonb, jsonb, jsonb, jsonb, jsonb) to service_role;
grant execute on function public.bahce_surpriz_al(uuid, text, text, text, int) to service_role;
grant execute on function public.bahce_tur_degistir(uuid, uuid, text) to service_role;

commit;
