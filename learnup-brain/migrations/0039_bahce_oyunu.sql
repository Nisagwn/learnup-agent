-- =============================================================================
-- 0039 — BAHÇE OYUNU  (frontend-v2 /bahce-oyun · docs/design/BAHCE-KURALLARI.md)
--
-- Ön koşul: 0005 (user_mastery), 0011 (satin_al, inventory), 0026 (konular, kazanim_konu),
--           0031 (konular.unite). Idempotent.
--
-- ═══ NE EKLENİYOR ═══
-- 1) bahce_nesneler — oyundaki dikili ağaçlar ve yerleştirilmiş süsler (metre koordinatı).
-- 2) bahce_unite_durumu(user) — ünite başına: tohum açık mı, ustalık, tekrar vakti gelen
--    kazanım sayısı. Ağacın evresi ve susaması bu sayılardan TS'te hesaplanır
--    (learnup-brain/src/lib/bahce-oyunu.ts — saf, test edilebilir).
-- 3) bahce_acik_dersler(user) — ilk doğru cevabı verilmiş dersler (adacık kilidi).
-- 4) Atomik RPC'ler: bahce_dik · bahce_yerlestir · bahce_kaldir · bahce_sula.
--    Su satın alma YENİ fonksiyon gerektirmez: satin_al(user, 'su_kovasi', 'su', fiyat).
--
-- ═══ NEDEN ESKİ `garden` TABLOSU KULLANILMIYOR ═══
-- `garden.x/y` eski 3D adanın 0–100 yüzde sözleşmesi; oyun dünyası metre cinsinden ve
-- ünite bağı taşıması gerekiyor. Eski tablo, Bahçem sayfası oyuna geçene kadar eski
-- ekranı beslemeye devam eder; içindeki ağaçlar silinmez (BAHCE-KURALLARI: "süs ağacı").
--
-- ═══ ÜNİTE KİMLİĞİ ═══
-- Ünite ayrı bir varlık değil, konular.unite etiketidir (0031). Oyunda bir ünite =
-- (subject, sinav, unite). Bir öğrencinin bir ünitesinde EN FAZLA BİR ağaç olur →
-- kısmi benzersizlik indeksi.
--
-- ═══ USTALIK ═══
-- Ünitedeki kazanımların ORTALAMASI; hiç çalışılmamış kazanım 0 sayılır. user_mastery'nin
-- varsayılan 0,25'i bir başlangıç tahminidir, bilgi değildir — onu saymak ağacı öğrenci
-- hiç çalışmadan fidan yapardı (BAHCE-KURALLARI açık sorusunun kararı).
-- =============================================================================
set search_path to public, extensions;

begin;

-- ── 1) Oyun nesneleri ───────────────────────────────────────────────────────
create table if not exists public.bahce_nesneler (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  tur         text not null check (tur in ('agac', 'sus')),
  item_id     text not null,                 -- ağaçta tür tohumu (ör. sogut_seed), süste dekor id
  subject     text,                          -- yalnız ağaç: ünitenin dersi (konular.subject)
  sinav       text check (sinav in ('TYT', 'AYT')),
  unite       text,                          -- yalnız ağaç: konular.unite
  x           real not null,
  z           real not null,
  yon         real not null default 0,
  sulandi_at  timestamptz,                   -- kuyudan coinle alınan suyla son sulama
  created_at  timestamptz not null default now(),
  check ((tur = 'agac') = (subject is not null and sinav is not null and unite is not null))
);

create index if not exists idx_bahce_nesneler_user on public.bahce_nesneler (user_id);
create unique index if not exists uq_bahce_unite_agaci
  on public.bahce_nesneler (user_id, subject, sinav, unite) where tur = 'agac';

alter table public.bahce_nesneler enable row level security;
-- Yalnız brain (service_role) yazar ve okur; istemciye doğrudan erişim verilmez.
revoke all on public.bahce_nesneler from anon, authenticated;

comment on table public.bahce_nesneler is
  'Bahçe oyunu (0039): dikili ünite ağaçları ve yerleştirilmiş süsler, metre koordinatı. '
  'Ünite başına en fazla bir ağaç (uq_bahce_unite_agaci).';

-- ── 2) Ünite durumu ─────────────────────────────────────────────────────────
create or replace function public.bahce_unite_durumu(p_user_id uuid)
returns table (
  subject        text,
  sinav          text,
  unite          text,
  unite_sira     int,
  kazanim_sayisi int,
  calisilan      int,
  acik           boolean,
  ustalik        real,
  vadeli         int
)
language sql stable
set search_path = public, extensions
as $$
  with ku as (
    select k.subject, k.sinav, k.unite, min(k.unite_sira) over (partition by k.subject, k.sinav, k.unite) as unite_sira, kk.kazanim_id
      from public.konular k
      join public.kazanim_konu kk on kk.konu_id = k.id
     where k.unite is not null
  ),
  um as (
    select node_id, mastery, attempts, correct, srs_due_at
      from public.user_mastery
     where user_id = p_user_id
  )
  select
    ku.subject,
    ku.sinav,
    ku.unite,
    min(ku.unite_sira)::int,
    count(*)::int                                                        as kazanim_sayisi,
    count(um.node_id) filter (where um.attempts > 0)::int               as calisilan,
    coalesce(bool_or(um.correct > 0), false)                            as acik,
    (coalesce(sum(um.mastery) filter (where um.attempts > 0), 0) / count(*))::real as ustalik,
    count(um.node_id) filter (where um.attempts > 0 and um.srs_due_at <= now())::int as vadeli
  from ku
  left join um on um.node_id = ku.kazanim_id
  group by ku.subject, ku.sinav, ku.unite;
$$;

-- ── 3) Açık dersler (adacık kilidi: derste ilk doğru cevap) ─────────────────
create or replace function public.bahce_acik_dersler(p_user_id uuid)
returns table (subject text)
language sql stable
set search_path = public, extensions
as $$
  select distinct cn.subject
    from public.user_mastery um
    join public.curriculum_nodes cn on cn.id = um.node_id
   where um.user_id = p_user_id and um.correct > 0;
$$;

-- ── 4a) Tohum dik — envanter −1 + ünite ağacı, tek transaction ──────────────
create or replace function public.bahce_dik(
  p_user_id uuid, p_item_id text, p_subject text, p_sinav text, p_unite text, p_x real, p_z real
)
returns table (nesne_id uuid, remaining int)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_count int;
  v_id    uuid;
begin
  select count into v_count from public.inventory
   where user_id = p_user_id and item_id = p_item_id for update;
  if not found or coalesce(v_count, 0) < 1 then
    raise exception 'tohum_yok' using errcode = 'P0001';
  end if;
  update public.inventory set count = count - 1
   where user_id = p_user_id and item_id = p_item_id returning count into v_count;
  begin
    insert into public.bahce_nesneler (user_id, tur, item_id, subject, sinav, unite, x, z)
         values (p_user_id, 'agac', p_item_id, p_subject, p_sinav, p_unite, p_x, p_z)
      returning id into v_id;
  exception when unique_violation then
    raise exception 'unite_dolu' using errcode = 'P0001';   -- tohum −1 de geri sarılır
  end;
  return query select v_id, v_count;
end $$;

-- ── 4b) Süs yerleştir — envanter −1 + süs, tek transaction ──────────────────
create or replace function public.bahce_yerlestir(
  p_user_id uuid, p_item_id text, p_x real, p_z real, p_yon real
)
returns table (nesne_id uuid, remaining int)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_count int;
  v_id    uuid;
begin
  select count into v_count from public.inventory
   where user_id = p_user_id and item_id = p_item_id for update;
  if not found or coalesce(v_count, 0) < 1 then
    raise exception 'sus_yok' using errcode = 'P0001';
  end if;
  update public.inventory set count = count - 1
   where user_id = p_user_id and item_id = p_item_id returning count into v_count;
  insert into public.bahce_nesneler (user_id, tur, item_id, x, z, yon)
       values (p_user_id, 'sus', p_item_id, p_x, p_z, p_yon)
    returning id into v_id;
  return query select v_id, v_count;
end $$;

-- ── 4c) Süsü çantaya kaldır — sil + envanter +1 (ağaçlar kaldırılamaz) ──────
create or replace function public.bahce_kaldir(p_user_id uuid, p_nesne_id uuid)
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
  delete from public.bahce_nesneler
   where id = p_nesne_id and user_id = p_user_id and tur = 'sus'
   returning bahce_nesneler.item_id into v_item;
  if v_item is null then
    raise exception 'nesne_yok' using errcode = 'P0002';
  end if;
  insert into public.inventory (user_id, item_id, kind, count)
       values (p_user_id, v_item, case when v_item like 'special_%' then 'special' else 'decor' end, 1)
  on conflict (user_id, item_id)
       do update set count = public.inventory.count + 1
    returning public.inventory.count into v_count;
  return query select v_item, v_count;
end $$;

-- ── 4d) Sula — su kovası −1 + ağacın sulandi_at'i, tek transaction ──────────
create or replace function public.bahce_sula(p_user_id uuid, p_nesne_id uuid)
returns table (sulandi_at timestamptz, kalan_su int)
language plpgsql
security definer
set search_path = public, extensions
as $$
#variable_conflict use_column
declare
  v_count int;
  v_zaman timestamptz := now();
begin
  select count into v_count from public.inventory
   where user_id = p_user_id and item_id = 'su_kovasi' for update;
  if not found or coalesce(v_count, 0) < 1 then
    raise exception 'su_yok' using errcode = 'P0001';
  end if;
  update public.bahce_nesneler set sulandi_at = v_zaman
   where id = p_nesne_id and user_id = p_user_id and tur = 'agac';
  if not found then
    raise exception 'agac_yok' using errcode = 'P0002';     -- su −1 yazılmadan çıkılır
  end if;
  update public.inventory set count = count - 1
   where user_id = p_user_id and item_id = 'su_kovasi' returning count into v_count;
  return query select v_zaman, v_count;
end $$;

-- ── Yetkiler: yalnız brain (service_role) ──────────────────────────────────
revoke execute on function public.bahce_unite_durumu(uuid) from public, anon, authenticated;
revoke execute on function public.bahce_acik_dersler(uuid) from public, anon, authenticated;
revoke execute on function public.bahce_dik(uuid, text, text, text, text, real, real) from public, anon, authenticated;
revoke execute on function public.bahce_yerlestir(uuid, text, real, real, real) from public, anon, authenticated;
revoke execute on function public.bahce_kaldir(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.bahce_sula(uuid, uuid) from public, anon, authenticated;
grant execute on function public.bahce_unite_durumu(uuid) to service_role;
grant execute on function public.bahce_acik_dersler(uuid) to service_role;
grant execute on function public.bahce_dik(uuid, text, text, text, text, real, real) to service_role;
grant execute on function public.bahce_yerlestir(uuid, text, real, real, real) to service_role;
grant execute on function public.bahce_kaldir(uuid, uuid) to service_role;
grant execute on function public.bahce_sula(uuid, uuid) to service_role;

commit;

-- =============================================================================
-- DOĞRULAMA:
--   select * from public.bahce_unite_durumu('<ogrenci-uuid>') order by subject, sinav, unite_sira;
--   select * from public.bahce_acik_dersler('<ogrenci-uuid>');
--   -- Ünite başına tek ağaç: aynı ünitede ikinci bahce_dik 'unite_dolu' vermeli,
--   -- ve tohum sayısı DEĞİŞMEMELİ (transaction geri sarılır).
--   select has_function_privilege('authenticated', 'public.bahce_sula(uuid, uuid)', 'execute'); -- false
--
-- GERİ ALMA:
--   drop function if exists public.bahce_sula(uuid, uuid);
--   drop function if exists public.bahce_kaldir(uuid, uuid);
--   drop function if exists public.bahce_yerlestir(uuid, text, real, real, real);
--   drop function if exists public.bahce_dik(uuid, text, text, text, text, real, real);
--   drop function if exists public.bahce_acik_dersler(uuid);
--   drop function if exists public.bahce_unite_durumu(uuid);
--   drop table if exists public.bahce_nesneler;
-- =============================================================================
