-- Kompass – Terminlage: je Woche ein Ziel und ein Ist, direkt von der Startseite gepflegt.
-- "Termine" sind die Gesprächsarten mit is_appointment = true (im Admin-Bereich pflegbar).

alter table public.activity_types add column is_appointment boolean not null default false;
update public.activity_types set is_appointment = true
 where key in ('erstgespraech', 'zweitgespraech', 'drittgespraech', 'servicegespraech', 'wachstumsgespraech', 'recruiting');

alter table public.week_plans add column appointments_target int check (appointments_target >= 0);
alter table public.week_plans add column appointments_booked int check (appointments_booked >= 0);
alter table public.week_plans add column booked_at timestamptz;

-- Reflexion zur Terminlage ("Wo ist gerade mein Engpass?") als eigene Art von Check-in
alter table public.checkins drop constraint checkins_kind_check;
alter table public.checkins add constraint checkins_kind_check
  check (kind in ('start', 'mitte', 'abschluss', 'terminlage'));
