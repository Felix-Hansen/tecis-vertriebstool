-- Kompass – Auswertungssichten
-- security_invoker: Es gelten die RLS-Regeln der abfragenden Person. Die Sichten liefern
-- verdichtete Zeilen (je Person und Monat/Woche), damit Team-Auswertungen nicht an Zeilenlimits scheitern.

create view public.v_settled_monthly with (security_invoker = true) as
  select user_id, date_trunc('month', settled_at)::date as month,
         sum(volume) as volume, sum(commission) as commission, count(*)::int as positions
    from public.settlements group by 1, 2;

create view public.v_submitted_monthly with (security_invoker = true) as
  select user_id, date_trunc('month', submitted_at)::date as month,
         sum(submitted_volume) as volume, count(*)::int as deals
    from public.deals
   where submitted_at is not null and status <> 'verloren'
   group by 1, 2;

create view public.v_planned_monthly with (security_invoker = true) as
  select user_id, planned_month as month,
         sum(planned_volume) filter (where status <> 'verloren') as volume,
         sum(planned_volume) filter (where status = 'geplant') as open_volume,
         count(*) filter (where status = 'geplant')::int as open_deals
    from public.deals group by 1, 2;

-- Offene Pipeline je Person: geplant (noch nicht eingereicht) und eingereicht (noch nicht abgerechnet)
create view public.v_pipeline with (security_invoker = true) as
  select user_id,
         coalesce(sum(planned_volume) filter (where status = 'geplant'), 0) as planned_volume,
         count(*) filter (where status = 'geplant')::int as planned_deals,
         coalesce(sum(submitted_volume) filter (where status = 'eingereicht'), 0) as submitted_volume,
         count(*) filter (where status = 'eingereicht')::int as submitted_deals,
         min(submitted_at) filter (where status = 'eingereicht') as oldest_submitted
    from public.deals group by 1;

create view public.v_activity_weekly with (security_invoker = true) as
  select e.user_id, date_trunc('week', e.entry_date)::date as week_start, t.key as activity_key,
         sum(e.count)::int as count
    from public.activity_entries e join public.activity_types t on t.id = e.activity_type_id
   group by 1, 2, 3;

create view public.v_activity_monthly with (security_invoker = true) as
  select e.user_id, date_trunc('month', e.entry_date)::date as month, t.key as activity_key,
         sum(e.count)::int as count
    from public.activity_entries e join public.activity_types t on t.id = e.activity_type_id
   group by 1, 2, 3;

create view public.v_open_tasks with (security_invoker = true) as
  select user_id, count(*)::int as open_tasks,
         count(*) filter (where due_date < current_date)::int as overdue_tasks
    from public.tasks where status <> 'erledigt' group by 1;

revoke all on public.v_settled_monthly, public.v_submitted_monthly, public.v_planned_monthly,
  public.v_pipeline, public.v_activity_weekly, public.v_activity_monthly, public.v_open_tasks from anon;
grant select on public.v_settled_monthly, public.v_submitted_monthly, public.v_planned_monthly,
  public.v_pipeline, public.v_activity_weekly, public.v_activity_monthly, public.v_open_tasks to authenticated;
