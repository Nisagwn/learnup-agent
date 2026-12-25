-- =============================================================================
-- 0046: CEVAP YAZIMINDA YARIŞ KİLİDİ + 5a34 SORUSUNUN ANAHTARI
-- Ön koşul: 0004, 0043. Tekrar çalıştırılabilir. Hiçbir satır silmez.
--
-- SORUN: sunucu profili okuyup XP, sayaç ve coini hesaplıyor, sonra bütün olarak geri yazıyordu.
-- Aynı cevap aynı anda 20 kez gelince 20'si de "bugün ilk kez" görüyor, coin 20 kez
-- ekleniyordu. Araya giren görev ödülü ya da alışveriş de eski değerle eziliyordu.
--
-- ÇÖZÜM: hesap TypeScript'te kalır. Yazımdan önce profil satırı kilitlenir ve hesabın dayandığı
-- durum hâlâ geçerli mi diye bakılır. Değişmişse hiçbir şey yazılmaz, false döner; sunucu taze
-- profille yeniden hesaplar. record_answer ve record_answer_coin durur (eski sunucu kullanır).
-- =============================================================================
set search_path to public, extensions;

begin;

create or replace function public.record_answer_kilitli(
  p_beklenen        jsonb,        -- hesabın dayandığı profiles.gamification
  p_gun_basi        timestamptz,  -- öğrenci gününün başı (Europe/Istanbul)
  p_ilk             boolean,      -- "bu soru bugün ilk kez" varsayımıyla mı hesaplandı
  p_user_id         uuid,
  p_log             jsonb,
  p_srs             jsonb,
  p_gamification    jsonb,
  p_unlocked_badges jsonb,
  p_league          jsonb
) returns boolean
language plpgsql security definer
set search_path = public, extensions
as $$
declare
  v_simdiki jsonb;
begin
  select gamification into v_simdiki from public.profiles where id = p_user_id for update;
  if not found then raise exception 'profil_yok' using errcode = 'P0002'; end if;
  if v_simdiki is distinct from p_beklenen then return false; end if;
  if p_ilk and exists (
    select 1 from public.user_logs
     where student_id = p_user_id and question_id = p_log->>'question_id' and created_at >= p_gun_basi
  ) then return false; end if;

  perform public.record_answer(p_user_id, p_log, p_srs, p_gamification, null, null, p_unlocked_badges, p_league);
  return true;
end $$;

revoke execute on function public.record_answer_kilitli(jsonb, timestamptz, boolean, uuid, jsonb, jsonb, jsonb, jsonb, jsonb)
  from public, anon, authenticated;
grant execute on function public.record_answer_kilitli(jsonb, timestamptz, boolean, uuid, jsonb, jsonb, jsonb, jsonb, jsonb)
  to service_role;

-- 5a34 sorusu: a için 0+3+6+9 = 18, yani E. Anahtar D (15) yazılmıştı; çözüm metni zaten doğru.
-- Dar koşul: yalnız bu metin, hâlâ D ve şıkları değişmemiş satır. Öğretmen ödevlerine kopyalanan
-- (`questions`) satırlar cevabı metin tuttuğu için ayrıca düzeltilir.
update public.yks_ai_questions
   set correct_option = 'E'
 where content_hash = md5('Dört basamaklı $5a34$ sayısı 3 ile tam bölünebildiğine göre $a$ yerine yazılabilecek rakamların toplamı kaçtır?')
   and correct_option = 'D' and options->>'D' = '15' and options->>'E' = '18';

update public.questions
   set correct_answer = '18'
 where question_text = 'Dört basamaklı $5a34$ sayısı 3 ile tam bölünebildiğine göre $a$ yerine yazılabilecek rakamların toplamı kaçtır?'
   and correct_answer = '15' and options @> '["18"]'::jsonb;

commit;

-- =============================================================================
-- DOĞRULAMA (salt okunur; ikisi de true olmalı):
--   select has_function_privilege('service_role',
--            'public.record_answer_kilitli(jsonb,timestamptz,boolean,uuid,jsonb,jsonb,jsonb,jsonb,jsonb)', 'execute')
--      and not has_function_privilege('authenticated',
--            'public.record_answer_kilitli(jsonb,timestamptz,boolean,uuid,jsonb,jsonb,jsonb,jsonb,jsonb)', 'execute') as kilit_hazir,
--          not exists (select 1 from public.yks_ai_questions
--                       where question_text like 'Dört basamaklı $5a34$%' and correct_option <> 'E') as anahtar_dogru;
--
-- GERİ ALMA: drop function public.record_answer_kilitli(jsonb,timestamptz,boolean,uuid,jsonb,jsonb,jsonb,jsonb,jsonb);
--   (sunucu fonksiyonu bulamazsa kendiliğinden eski yola döner). Soru anahtarı geri alınmamalı.
-- =============================================================================
