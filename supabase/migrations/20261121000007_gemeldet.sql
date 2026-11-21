-- Kompass – gemeldeter Umsatz als zentrale Erfolgsgröße
-- Für die Vertriebspartner zählt, was sie gemeldet haben: Das ist "erreicht".
-- Eingereicht und abgerechnet bleiben getrennte, spätere Stationen (Detailansicht, Beförderungsplanung).
--   geplant -> gemeldet -> eingereicht -> abgerechnet

alter table public.deals add column reported_at date;
alter table public.deals add column reported_volume numeric(14, 0);

update public.deals set reported_at = submitted_at, reported_volume = submitted_volume where submitted_at is not null;

alter table public.deals drop constraint deals_check;
alter table public.deals add constraint deals_status_dates check (
  status in ('geplant', 'verloren')
  or (status = 'gemeldet' and reported_at is not null)
  or submitted_at is not null
);
create index deals_user_reported_idx on public.deals (user_id, reported_at);

-- Wer direkt einreicht, hat damit auch gemeldet.
create or replace function private.deal_fill_reported()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.submitted_at is not null and new.reported_at is null then
    new.reported_at := new.submitted_at;
  end if;
  if new.reported_at is not null and new.reported_volume is null then
    new.reported_volume := coalesce(new.submitted_volume, new.planned_volume);
  end if;
  return new;
end $$;

create trigger deal_fill_reported before insert or update on public.deals
for each row execute function private.deal_fill_reported();

-- Abrechnung setzt den Status auch aus "gemeldet" heraus.
create or replace function private.settlement_updates_deal()
returns trigger language plpgsql set search_path = '' as $$
declare total numeric;
begin
  select coalesce(sum(volume), 0) into total from public.settlements where deal_id = new.deal_id;
  update public.deals
     set status = case when total > 0 then 'abgerechnet'::public.deal_status
                       else 'storniert'::public.deal_status end,
         submitted_at = coalesce(submitted_at, new.settled_at),
         submitted_volume = coalesce(submitted_volume, reported_volume, planned_volume)
   where id = new.deal_id and status in ('geplant', 'gemeldet', 'eingereicht', 'abgerechnet', 'storniert');
  return new;
end $$;

-- Gemeldetes Volumen je Person und Monat der Meldung (ohne nicht zustande gekommene und stornierte Vorgänge)
create view public.v_reported_monthly with (security_invoker = true) as
  select user_id, date_trunc('month', reported_at)::date as month,
         sum(reported_volume) as volume, count(*)::int as deals
    from public.deals
   where reported_at is not null and status not in ('verloren', 'storniert')
   group by 1, 2;

create view public.v_reported_weekly with (security_invoker = true) as
  select user_id, date_trunc('week', reported_at)::date as week_start,
         sum(reported_volume) as volume, count(*)::int as deals
    from public.deals
   where reported_at is not null and status not in ('verloren', 'storniert')
   group by 1, 2;

drop view public.v_pipeline;
create view public.v_pipeline with (security_invoker = true) as
  select user_id,
         coalesce(sum(planned_volume) filter (where status = 'geplant'), 0) as planned_volume,
         count(*) filter (where status = 'geplant')::int as planned_deals,
         coalesce(sum(reported_volume) filter (where status = 'gemeldet'), 0) as reported_volume,
         count(*) filter (where status = 'gemeldet')::int as reported_deals,
         coalesce(sum(submitted_volume) filter (where status = 'eingereicht'), 0) as submitted_volume,
         count(*) filter (where status = 'eingereicht')::int as submitted_deals,
         min(submitted_at) filter (where status = 'eingereicht') as oldest_submitted
    from public.deals group by 1;

revoke all on public.v_reported_monthly, public.v_reported_weekly, public.v_pipeline from anon;
grant select on public.v_reported_monthly, public.v_reported_weekly, public.v_pipeline to authenticated;
