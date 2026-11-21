-- Kompass – Stammdaten der Standard-Organisation
-- Karrierestufen nach Vertriebspartnervertrag Anlage 5 (Geschäftsplan, gültig ab 01/2026).
-- Alle Werte sind im Administrationsbereich änderbar; maßgeblich bleibt immer der Vertrag.

insert into public.organizations (id, name, default_funnel) values (
  '00000000-0000-4000-8000-000000000001', 'Meine Organisation',
  '{"avg_volume": 25000, "rates": {"kontakt": 0.5, "erstgespraech": 0.6, "zweitgespraech": 0.5}}'
);

do $$
declare
  o uuid := '00000000-0000-4000-8000-000000000001';
  prev uuid; senior uuid; cur uuid;
  r record;
begin
  -- Qualifikation und Berater, dann Führungskarriere
  for r in select * from (values
    ('trainee',            'Trainee',            'qualifikation', 10,  7.0, null::numeric, null::numeric, 'none',        null::numeric, null::int[], null::int, 20, 'Gewerbeanmeldung', null),
    ('beraterassistent',   'Beraterassistent',   'qualifikation', 20, 10.0,   350000,   105000, 'since_start', null, null, null, 20, 'Gewerbeanmeldung und Erklärung Deutsche Rentenversicherung', 'Volumen additiv ab Tätigkeitsbeginn.'),
    ('juniorberater',      'Juniorberater',      'berater',       30, 14.0,   350000,   105000, 'rolling_6m',  null, null, null, 10, 'Gewerbeerlaubnis und Registrierung § 34d GewO', null),
    ('seniorberater',      'Seniorberater',      'berater',       40, 17.0,   750000,   225000, 'rolling_6m',  null, null, null, 10, 'Gewerbeerlaubnis und Registrierung § 34d GewO', 'Ab hier Entscheidung zwischen Führungs- und Profiberaterkarriere.'),
    ('teamleiter',         'Teamleiter',         'fuehrung',      50, 20.0,  1750000,     null, 'rolling_6m',  13, '{40,70}'::int[], 40, 10, 'Gewerbeerlaubnis und Registrierung §§ 34d und 34f GewO', '40/70-Regelung.'),
    ('repraesentanzleiter','Repräsentanzleiter', 'fuehrung',      60, 22.5,  3500000,     null, 'rolling_6m',  13, '{40,70,90}', 40, 10, 'Gewerbeerlaubnis und Registrierung §§ 34d und 34f GewO', '40/70/90-Regelung. Eigengeschäfte zählen nicht.'),
    ('branch_manager',     'Branch Manager',     'fuehrung',      70, 25.5,  7500000,     null, 'rolling_6m',  13, '{40,70,90}', 40, 10, 'Gewerbeerlaubnis und Registrierung §§ 34d und 34f GewO', '40/70/90-Regelung.'),
    ('regional_manager',   'Regional Manager',   'fuehrung',      80, 28.0, 15000000,     null, 'rolling_6m',  13, '{40,70,90}', 40, 10, 'Gewerbeerlaubnis und Registrierung §§ 34d und 34f GewO', '40/70/90-Regelung.'),
    ('divisional_manager', 'Divisional Manager', 'fuehrung',      90, 30.5, 30000000,     null, 'rolling_6m',  13, '{40,70,90}', 40, 10, 'Gewerbeerlaubnis und Registrierung §§ 34d und 34f GewO', '40/70/90-Regelung.'),
    ('general_manager',    'General Manager',    'fuehrung',     100, 30.5, 60000000,     null, 'rolling_6m',  13, '{40,70,90}', 40, 10, 'Gewerbeerlaubnis und Registrierung §§ 34d und 34f GewO', 'Berufung, kein Automatismus. Zusätzlich: mind. vier direkt zugeordnete Branch Manager (oder höher) bzw. zwei Divisional/General Manager.')
  ) as t(key, name, track, sort_order, rate, team, own, period, quality, caps, profi_cap, retention, qualification, notes)
  order by sort_order loop
    insert into public.career_levels (org_id, key, name, track, sort_order, predecessor_id, provision_rate,
      req_team_volume, req_own_volume, period, quality_max_pct, area_caps, profi_cap_pct, retention_pct, qualification, notes)
    values (o, r.key, r.name, r.track::public.career_track, r.sort_order, prev, r.rate, r.team, r.own,
      r.period::public.period_type, r.quality, r.caps, r.profi_cap, r.retention, r.qualification, r.notes)
    returning id into cur;
    prev := cur;
    if r.key = 'seniorberater' then senior := cur; end if;
  end loop;

  -- Profiberaterkarriere (zweigt nach dem Seniorberater ab)
  prev := senior;
  for r in select * from (values
    ('sales_consultant',        'Sales Consultant',         150, 20.0,  750000::numeric, 'rolling_6m', 13::numeric, null),
    ('senior_sales_consultant', 'Senior Sales Consultant',  160, 22.5, 1000000, 'rolling_6m',  9, 'Eigengeschäfte zählen nicht.'),
    ('sales_manager',           'Sales Manager',            170, 25.0, 1250000, 'rolling_6m',  9, null),
    ('senior_sales_manager',    'Senior Sales Manager',     180, 28.0, 2500000, 'rolling_6m',  9, null),
    ('senior_sales_manager_30', 'Senior Sales Manager 30 ‰', 190, 30.0, null,   'none',        9, 'Sonderkriterien: 20 Mio. Netto-Eigenvolumen ab Tätigkeitsbeginn oder 3 Mio. im vorangegangenen Kalenderjahr (dann auf ein Jahr befristet).'),
    ('general_sales_manager',   'General Sales Manager',    200, 30.0, null,    'none',        9, 'Sonderkriterien: 30 Mio. ab Tätigkeitsbeginn, 15 Mio. in den letzten drei Kalenderjahren und 7,5 Mio. im letzten Kalenderjahr. Kein Automatismus.')
  ) as t(key, name, sort_order, rate, own, period, quality, notes)
  order by sort_order loop
    insert into public.career_levels (org_id, key, name, track, sort_order, predecessor_id, provision_rate,
      req_team_volume, req_own_volume, period, quality_max_pct, retention_pct, qualification, notes, can_lead)
    values (o, r.key, r.name, 'profi', r.sort_order, prev, r.rate, null, r.own,
      r.period::public.period_type, r.quality, 10, 'Gewerbeerlaubnis und Registrierung §§ 34d und 34f GewO', r.notes, false)
    returning id into cur;
    prev := cur;
  end loop;

  insert into public.activity_types (org_id, key, name, category, funnel_step, sort_order) values
    (o, 'kontakt',          'Kundenkontakte',      'kunde',      1, 10),
    (o, 'erstgespraech',    'Erstgespräche',       'kunde',      2, 20),
    (o, 'zweitgespraech',   'Zweitgespräche',      'kunde',      3, 30),
    (o, 'drittgespraech',   'Drittgespräche',      'kunde',   null, 40),
    (o, 'servicegespraech', 'Servicegespräche',    'kunde',   null, 50),
    (o, 'wachstumsgespraech','Wachstumsgespräche', 'recruiting', null, 60),
    (o, 'recruiting',       'Recruitingkontakte',  'recruiting', null, 70);

  insert into public.product_categories (org_id, name, group_name, sort_order) values
    (o, 'Basisvorsorge',                 'Altersvorsorge',          10),
    (o, 'Private Altersvorsorge',        'Altersvorsorge',          20),
    (o, 'Betriebliche Altersvorsorge',   'Altersvorsorge',          30),
    (o, 'Riester',                       'Altersvorsorge',          40),
    (o, 'Berufsunfähigkeit',             'Persönliche Absicherung', 50),
    (o, 'Risikoleben',                   'Persönliche Absicherung', 60),
    (o, 'Krankenversicherung',           'Persönliche Absicherung', 70),
    (o, 'Sachversicherung',              'Vermögensabsicherung',    80),
    (o, 'Investmentfonds',               'Vermögensaufbau',         90),
    (o, 'Bausparen',                     'Vermögensaufbau',        100),
    (o, 'Immobilienfinanzierung',        'Immobilie',              110),
    (o, 'Kapitalanlageimmobilie',        'Immobilie',              120);

  insert into public.task_types (org_id, key, name, default_due_days, sort_order) values
    (o, 'unterschrift_fehlt',  'Unterschrift fehlt',                    3, 10),
    (o, 'unterlagen_fehlen',   'Unterlagen fehlen',                     5, 20),
    (o, 'kuendigung',          'Kündigung erstellen',                   7, 30),
    (o, 'rueckmeldung',        'Rückmeldung der Gesellschaft steht aus', 10, 40),
    (o, 'abrechnung_pruefen',  'Abrechnung prüfen',                    42, 50),
    (o, 'kundenkontakt',       'Kundenkontakt erforderlich',            7, 60),
    (o, 'wiedervorlage',       'Wiedervorlage',                        14, 70),
    (o, 'umsetzung_offen',     'Produktumsetzung offen',               14, 80);
end $$;
