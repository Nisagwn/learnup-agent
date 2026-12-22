-- =============================================================================
-- 0041 — BAHÇE OYUNU YAYINI  (Bahçem sayfasının yerini oyunun alması)
--
-- Ön koşul: 0011 (inventory, garden), 0039 (bahce_nesneler). Idempotent.
--
-- ═══ NE EKLENİYOR ═══
-- 1) bahce_tasin(user) — eski `garden` tablosundaki bitkileri çantaya (inventory) geçirir.
--    Coinle alınmış hiçbir şey kaybolmaz: tohum yine tohum olur, yetişkin ağaç oyunda
--    istenen yere konabilen SÜS AĞACI olur (BAHCE-KURALLARI). Oyun Bahçem'in yerine
--    geçtiğinde öğrencinin ilk girişinde BİR kez iş yapar; ikinci çağrı 0 döner.
-- 2) bahce_paylasim — "bahçeni göster" linki. Satır varsa paylaşım açıktır. Linki kapatmak
--    satırı siler; yeniden açmak YENİ kod üretir (eski link bir daha çalışmaz).
-- 3) bahce_gunluk — hangi gün kim bahçesine girdi (kullanım ölçümü). Başka bilgi tutulmaz.
--
-- Hepsi yalnız brain (service_role) erişimine açık; hesap silinince cascade ile gider.
-- =============================================================================
set search_path to public, extensions;

begin;

create table if not exists public.bahce_paylasim (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  kod        text not null unique check (kod ~ '^[a-z0-9]{10}$'),
  created_at timestamptz not null default now()
);
alter table public.bahce_paylasim enable row level security;
revoke all on public.bahce_paylasim from anon, authenticated;
comment on table public.bahce_paylasim is 'Bahçe oyunu (0041): paylaşımı açık bahçeler. Satır yoksa bahçe özeldir.';

create table if not exists public.bahce_gunluk (
  gun     date not null default (now() at time zone 'Europe/Istanbul')::date,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (gun, user_id)
);
create index if not exists idx_bahce_gunluk_user on public.bahce_gunluk (user_id);
alter table public.bahce_gunluk enable row level security;
revoke all on public.bahce_gunluk from anon, authenticated;
comment on table public.bahce_gunluk is 'Bahçe oyunu (0041): günlük giriş ölçümü. Kullanıcı başına günde bir satır.';

create or replace function public.bahce_tasin(p_user_id uuid)
returns table (tasinan int)
language plpgsql
security definer
set search_path = public, extensions
as $$
#variable_conflict use_column
declare
  v_n int;
begin
  -- Silme ve çantaya ekleme TEK ifadede: aynı anda gelen ikinci çağrı silinecek satır bulamaz,
  -- bitki iki kez çantaya giremez; ekleme patlarsa silme de geri sarılır.
  with silinen as (
    delete from public.garden g where g.user_id = p_user_id returning g.item_id as urun
  ), toplam as (
    select urun, count(*)::int as adet from silinen group by urun
  ), eklenen as (
    insert into public.inventory as i (user_id, item_id, kind, count)
      select p_user_id, urun,
             case when urun like '%\_seed' then 'seed' when urun like '%\_mature' then 'tree'
                  when urun like 'special\_%' then 'special' else 'decor' end,
             adet
        from toplam
    on conflict (user_id, item_id) do update set count = i.count + excluded.count
    returning 1
  )
  select coalesce(sum(adet), 0)::int into v_n from toplam;
  return query select v_n;
end $$;

revoke execute on function public.bahce_tasin(uuid) from public, anon, authenticated;
grant execute on function public.bahce_tasin(uuid) to service_role;

commit;

-- KULLANIM ÖLÇÜMÜ (SQL editöründe):
--   select gun, count(*) as ogrenci from public.bahce_gunluk group by gun order by gun desc limit 30;
--   -- ertesi gün dönen öğrenci oranı:
--   select a.gun, round(100.0 * count(b.user_id) / count(*), 1) as donen_yuzde
--     from public.bahce_gunluk a left join public.bahce_gunluk b on b.user_id = a.user_id and b.gun = a.gun + 1
--    group by a.gun order by a.gun desc limit 30;
