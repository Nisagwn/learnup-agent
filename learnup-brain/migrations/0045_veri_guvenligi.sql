-- =============================================================================
-- 0045: İSTEMCİ ERİŞİMİNİ KAPATMA + HESAP SİLME BAĞLARI
-- Ön koşul: 0026, 0028, 0033, 0037, 0043. Tekrar çalıştırılabilir. HİÇBİR SATIR SİLMEZ.
--
-- Supabase, public şemasındaki her yeni nesneye anon ve authenticated için tam yetki verir.
-- RLS'i açılmamış tablo ve sahibinin hakkıyla çalışan görünüm bu yüzden herkese açık kalmıştı:
--   A) Soru havuzu (doğru şık + çözüm) ve konu sözlüğü açık anahtarla okunup yazılabiliyordu.
--   B) Öğrenci envanterini, bahçesini ve tekrar kartlarını kendisi yazabiliyordu. `questions`a
--      da kendi adına, cevabını bildiği "onaylı" soru ekleyip onu çözerek XP ve coin alabiliyordu.
--   C) Sekiz tabloda auth.users bağı yoktu; hesap silinince kişisel veri kalıyordu.
-- frontend-v2 açık anahtarla yalnız `profiles`a gider (2026-12-25'te tarandı); başka her şey
-- service_role kullanan brain'den geçer.
--
-- NOT: 0031, 0032 ya da 0033 yeniden çalıştırılırsa konu_havuz baştan yaratılır ve yetkiler
-- geri gelir; ardından bu dosyayı da yeniden çalıştırın.
-- =============================================================================
set search_path to public, extensions;

begin;

-- ── A) Yalnız sunucunun kullandığı nesneler ─────────────────────────────────
alter table public.yks_ai_questions enable row level security;
alter table public.konular          enable row level security;
alter table public.kazanim_konu     enable row level security;
alter table public.ders_kapsam      enable row level security;
alter table public.konu_talep       enable row level security;

revoke all on
  public.yks_ai_questions, public.konular, public.kazanim_konu, public.ders_kapsam, public.konu_talep,
  public.cevaplanabilir_sorular, public.konu_havuz, public.v_mastery_rollup
from public, anon, authenticated;

grant select, insert, update, delete on
  public.yks_ai_questions, public.konular, public.kazanim_konu, public.ders_kapsam, public.konu_talep
to service_role;
grant select on public.cevaplanabilir_sorular, public.konu_havuz, public.v_mastery_rollup to service_role;

-- 0035 "authenticated'a verilmez" diyor ama varsayılan yetkiyi geri almamıştı.
revoke execute on function public.sohbet_oturumlari(uuid, int) from public, anon, authenticated;
grant  execute on function public.sohbet_oturumlari(uuid, int) to service_role;

-- ── B) Ödül hesabını etkileyen tablolar: istemci yalnız kendi satırını okur ─
drop policy if exists srs_all on public.srs_cards;
drop policy if exists srs_kendi_oku on public.srs_cards;
create policy srs_kendi_oku on public.srs_cards for select to authenticated
  using ((select auth.uid()) = user_id);

-- bahce_tasin, garden satırlarını envantere çevirir: garden yazmak envanter yazmaktır.
drop policy if exists garden_all on public.garden;
drop policy if exists garden_kendi_oku on public.garden;
create policy garden_kendi_oku on public.garden for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists inventory_all on public.inventory;
drop policy if exists inventory_kendi_oku on public.inventory;
create policy inventory_kendi_oku on public.inventory for select to authenticated
  using ((select auth.uid()) = user_id);

-- questions_read (0037, yalnız soruyu üreten) duruyor.
drop policy if exists questions_insert on public.questions;
drop policy if exists questions_update on public.questions;
drop policy if exists questions_delete on public.questions;

drop policy if exists asg_write on public.assignments;
drop policy if exists asg_kendi_oku on public.assignments;
create policy asg_kendi_oku on public.assignments for select to authenticated
  using ((select auth.uid()) = teacher_id);

revoke insert, update, delete, truncate on
  public.srs_cards, public.garden, public.inventory, public.questions, public.assignments
from public, anon, authenticated;

-- ── C) Hesap silinince giden satırlar ───────────────────────────────────────
-- NOT VALID: yeni satırlar denetlenir, hesap silinince satırlar cascade ile gider; ama
-- önceden sahipsiz kalmış satırlar ne silinir ne de migration'ı düşürür.
-- agent_tasks BİLEREK YOK: sistem görevleri sıfırlı uuid ile yazılabiliyor (agent-smoke.ts);
-- onun satırlarını hesap silme ucu açıkça siler (src/lib/hesap-sil.ts).
do $$
declare t text;
begin
  foreach t in array array['chat_messages', 'student_memory', 'session_summaries', 'nudges',
                           'user_mastery', 'roadmaps', 'question_states'] loop
    if not exists (select 1 from pg_constraint
                    where conname = t || '_user_fk' and conrelid = ('public.' || t)::regclass) then
      execute format('alter table public.%I add constraint %I foreign key (user_id)
                      references auth.users(id) on delete cascade not valid', t, t || '_user_fk');
    end if;
  end loop;
end $$;

commit;

-- =============================================================================
-- DOĞRULAMA (salt okunur; hepsi true olmalı):
--   select
--     not exists (select 1 from pg_class c where c.relnamespace = 'public'::regnamespace
--                  and c.relkind in ('r','p') and not c.relrowsecurity)               as her_tabloda_rls,
--     not exists (select 1 from pg_class c, unnest(array['anon','authenticated']) r
--                  where c.relnamespace = 'public'::regnamespace and c.relkind in ('v','m')
--                    and has_table_privilege(r, c.oid, 'select'))                     as gorunumler_kapali,
--     not exists (select 1 from unnest(array['srs_cards','garden','inventory','questions','assignments']) t,
--                   unnest(array['anon','authenticated']) r
--                  where has_table_privilege(r, 'public.' || t, 'insert, update, delete')) as istemci_yazamaz,
--     (select count(*) = 7 from pg_constraint where contype = 'f' and confdeltype = 'c'
--        and conname like '%\_user\_fk')                                              as baglar_kurulu;
--
-- Önceden silinmiş hesaplardan kalan satır sayısı (hepsi 0 ise yapılacak iş yok):
--   select 'chat_messages' as tablo, count(*) from public.chat_messages t where not exists (select 1 from auth.users u where u.id = t.user_id)
--   union all select 'student_memory',    count(*) from public.student_memory t    where not exists (select 1 from auth.users u where u.id = t.user_id)
--   union all select 'session_summaries', count(*) from public.session_summaries t where not exists (select 1 from auth.users u where u.id = t.user_id)
--   union all select 'nudges',            count(*) from public.nudges t            where not exists (select 1 from auth.users u where u.id = t.user_id)
--   union all select 'user_mastery',      count(*) from public.user_mastery t      where not exists (select 1 from auth.users u where u.id = t.user_id)
--   union all select 'roadmaps',          count(*) from public.roadmaps t          where not exists (select 1 from auth.users u where u.id = t.user_id)
--   union all select 'question_states',   count(*) from public.question_states t   where not exists (select 1 from auth.users u where u.id = t.user_id)
--   union all select 'agent_tasks',       count(*) from public.agent_tasks t       where not exists (select 1 from auth.users u where u.id = t.user_id)
--                                                    and t.user_id <> '00000000-0000-0000-0000-000000000000';
-- Bunları silmek ayrı bir karardır ve geri alınamaz; bu dosya yapmaz.
--
-- GERİ ALMA (açığı yeniden açar): kısıtlar `alter table ... drop constraint <tablo>_user_fk`,
-- eski politikalar supabase/migrations/0002_rls_policies.sql, yetkiler `grant all on <tablo> to authenticated`.
-- =============================================================================
