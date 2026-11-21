-- Kompass – Demo-Daten mit frei erfundenen Personen.
-- Nur für lokale Entwicklung und Vorführungen. NICHT in einer produktiven Datenbank ausführen.
-- Alle Datumswerte sind relativ zum heutigen Tag, die Daten wirken also immer aktuell.

do $$
declare
  o uuid := '00000000-0000-4000-8000-000000000001';
  pw text := 'Kompass-Demo-2026';
  u record; d record;
  uid uuid; did uuid; lvl record;
  m int; i int; n int; w int; dd date;
  month_start date; sub_date date; set_date date;
  vol numeric; cat record; act record;
  this_month date := date_trunc('month', current_date)::date;
  this_week date := date_trunc('week', current_date)::date;
  deals_needed numeric; target numeric; cnt int; weekly numeric;
  companies text[] := array['Continentale', 'Canada Life', 'WWK', 'die Bayerische', 'Volkswohl Bund', 'Dialog', 'AXA'];
begin
  perform setseed(0.42);

  update public.organizations set name = 'Demo-Organisation' where id = o;

  create temp table demo_users (
    key text primary key, name text, email text, level_key text, mgr text,
    admin boolean, monthly numeric, months_in int, id uuid default gen_random_uuid()
  ) on commit drop;

  insert into demo_users (key, name, email, level_key, mgr, admin, monthly, months_in) values
    ('katharina', 'Katharina Brandt', 'leitung@kompass.example',    'repraesentanzleiter', null,        true,   60000, 96),
    ('jonas',     'Jonas Weber',      'teamleiter@kompass.example', 'teamleiter',          'katharina', false,  95000, 60),
    ('lena',      'Lena Hoffmann',    'beraterin@kompass.example',  'seniorberater',       'jonas',     false, 115000, 30),
    ('malik',     'Malik Yilmaz',     'malik@kompass.example',      'juniorberater',       'jonas',     false,  65000, 14),
    ('sophie',    'Sophie Keller',    'sophie@kompass.example',     'beraterassistent',    'lena',      false,  40000,  7),
    ('ben',       'Ben Schulz',       'trainee@kompass.example',    'trainee',             'lena',      false,  18000,  2),
    ('miriam',    'Miriam Vogel',     'miriam@kompass.example',     'teamleiter',          'katharina', false,  85000, 48),
    ('david',     'David Kraus',      'david@kompass.example',      'seniorberater',       'miriam',    false, 100000, 26),
    ('emma',      'Emma Lorenz',      'emma@kompass.example',       'juniorberater',       'miriam',    false,  60000, 12),
    ('paul',      'Paul Richter',     'paul@kompass.example',       'trainee',             'miriam',    false,  15000,  1),
    ('tim',       'Tim Neumann',      'tim@kompass.example',        'seniorberater',       'katharina', false, 105000, 36),
    ('nina',      'Nina Albrecht',    'profi@kompass.example',      'sales_consultant',    'katharina', false, 150000, 54);

  -- Anmeldekonten
  for u in select * from demo_users loop
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token)
    values ('00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
      extensions.crypt(pw, extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), u.id, u.id::text,
      jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true), 'email', now(), now(), now());
  end loop;

  -- Profile (erst ohne, dann mit Führungskraft)
  insert into public.profiles (id, org_id, full_name, email, career_level_id, start_date, level_since, is_admin)
  select du.id, o, du.name, du.email, cl.id,
         (current_date - make_interval(months => du.months_in))::date,
         (current_date - make_interval(months => least(du.months_in, 9)))::date,
         du.admin
    from demo_users du join public.career_levels cl on cl.org_id = o and cl.key = du.level_key;

  update public.profiles p set manager_id = mgr.id
    from demo_users du join demo_users mgr on mgr.key = du.mgr
   where p.id = du.id;

  -- Vorgänge und Abrechnung
  for u in select du.*, cl.provision_rate as rate from demo_users du
             join public.career_levels cl on cl.org_id = o and cl.key = du.level_key loop
    for m in reverse least(u.months_in, 8)..-1 loop
      month_start := (this_month - make_interval(months => m))::date;
      n := greatest(1, round(u.monthly / 25000.0 * (0.8 + random() * 0.5))::int);
      if m = -1 then n := greatest(1, n / 2); end if;
      for i in 1..n loop
        select * into cat from public.product_categories where org_id = o order by random() limit 1;
        vol := round((12000 + random() * 34000) / 100) * 100;
        did := gen_random_uuid();

        if m >= 1 and random() < 0.07 then
          -- nicht zustande gekommen
          insert into public.deals (id, user_id, customer_ref, product_category_id, product_name, partner_company,
            appointment_date, status, planned_volume, planned_month, expected_commission)
          values (did, u.id, 'K-' || (1000 + floor(random() * 9000))::int, cat.id, cat.name,
            companies[1 + floor(random() * 7)::int], month_start + (random() * 20)::int, 'verloren', vol, month_start,
            round(vol * u.rate / 1000, 2));
          continue;
        end if;

        -- eingereicht? (ältere Monate fast immer, aktueller Monat teilweise, Folgemonat nie)
        if m >= 1 then
          sub_date := month_start + (random() * 26)::int;
          if m = 1 and random() < 0.15 then sub_date := null; end if;
        elsif m = 0 then
          sub_date := month_start + (random() * 27)::int;
          if sub_date > current_date or random() < 0.25 then sub_date := null; end if;
        else
          sub_date := null;
        end if;

        insert into public.deals (id, user_id, customer_ref, product_category_id, product_name, partner_company,
          appointment_date, status, planned_volume, planned_month, submitted_volume, submitted_at, expected_commission)
        values (did, u.id, 'K-' || (1000 + floor(random() * 9000))::int, cat.id, cat.name,
          companies[1 + floor(random() * 7)::int],
          coalesce(sub_date - 7, month_start + (random() * 27)::int),
          case when sub_date is null then 'geplant' else 'eingereicht' end::public.deal_status,
          vol, month_start,
          case when sub_date is null then null else round(vol * (0.9 + random() * 0.15) / 100) * 100 end,
          sub_date, round(vol * u.rate / 1000, 2));

        -- abgerechnet: 3 bis 13 Wochen nach Einreichung, sofern dieser Tag schon erreicht ist
        if sub_date is not null then
          set_date := sub_date + 21 + (random() * 70)::int;
          if set_date <= current_date then
            insert into public.settlements (deal_id, user_id, settled_at, statement_label, volume, commission)
            select did, u.id, set_date,
                   case when extract(day from set_date) <= 15 then 'Erstabrechnung ' else 'Zweitabrechnung ' end
                     || to_char(set_date, 'MM/YYYY'),
                   dl.submitted_volume, round(dl.submitted_volume * u.rate / 1000, 2)
              from public.deals dl where dl.id = did;
            if random() < 0.04 then
              insert into public.settlements (deal_id, user_id, settled_at, statement_label, kind, volume, commission, note)
              select did, u.id, least(set_date + 45, current_date), 'Storno', 'storno',
                     -dl.submitted_volume, -round(dl.submitted_volume * u.rate / 1000, 2), 'Vertrag nicht eingelöst'
                from public.deals dl where dl.id = did;
            end if;
          end if;
        end if;
      end loop;
    end loop;

    -- Monatspläne (letzte drei Monate + aktueller)
    for m in reverse 3..0 loop
      month_start := (this_month - make_interval(months => m))::date;
      target := round(u.monthly * (0.95 + random() * 0.15) / 5000) * 5000;
      deals_needed := target / 25000.0;
      insert into public.month_plans (user_id, month, target_volume, targets, status, confirmed_at)
      values (u.id, month_start, target, jsonb_build_object(
          'kontakt', ceil(deals_needed / 0.5 / 0.6 / 0.5),
          'erstgespraech', ceil(deals_needed / 0.5 / 0.6),
          'zweitgespraech', ceil(deals_needed / 0.5),
          'servicegespraech', 4,
          'wachstumsgespraech', case when u.level_key in ('trainee', 'beraterassistent', 'sales_consultant') then 0 else 3 end),
        'bestaetigt', month_start + interval '2 days');
    end loop;

    -- Wochenpläne und Aktivitäten (aktuelle Woche + fünf zurück)
    select * into d from public.month_plans where user_id = u.id and month = this_month;
    for w in reverse 5..0 loop
      dd := this_week - w * 7;
      if w = 0 or u.key <> 'paul' then
        insert into public.week_plans (user_id, week_start, target_volume, targets, status, confirmed_at, focus)
        values (u.id, dd, round(d.target_volume / 4.33 / 1000) * 1000,
          (select jsonb_object_agg(k, ceil(v::numeric / 4.33)) from jsonb_each_text(d.targets) as t(k, v)),
          'bestaetigt', dd + interval '9 hours',
          case when w = 0 then 'Zwei Empfehlungen pro Zweitgespräch ansprechen' else null end);
      end if;
      for act in select * from public.activity_types where org_id = o loop
        weekly := ceil(coalesce((d.targets ->> act.key)::numeric, 0) / 4.33);
        if weekly = 0 then continue; end if;
        cnt := round(weekly * (0.6 + random() * 0.6))::int;
        -- auf Werktage verteilen, nur bis heute
        for i in 1..cnt loop
          dd := this_week - w * 7 + floor(random() * 5)::int;
          if dd <= current_date then
            insert into public.activity_entries (user_id, entry_date, activity_type_id, count)
            values (u.id, dd, act.id, 1)
            on conflict (user_id, entry_date, activity_type_id) do update set count = public.activity_entries.count + 1;
          end if;
        end loop;
      end loop;
    end loop;

    -- ein paar manuelle Aufgaben
    insert into public.tasks (user_id, deal_id, task_type_id, title, due_date, priority, status)
    select u.id, dl.id, tt.id, tt.name || ': ' || dl.product_name || ' (' || dl.customer_ref || ')',
           current_date + (-4 + (random() * 14)::int), (array['hoch', 'mittel', 'niedrig'])[1 + floor(random() * 3)::int], 'offen'
      from (select * from public.deals where user_id = u.id and status in ('geplant', 'eingereicht')
             order by random() limit 4) dl
      cross join lateral (select * from public.task_types
                           where org_id = o and key <> 'abrechnung_pruefen' and dl.id is not null
                           order by random() limit 1) tt;
  end loop;

  -- Gemeldet: Die Meldung liegt ein paar Tage vor der Einreichung; ein Teil der Planung
  -- des laufenden Monats ist bereits gemeldet, aber noch nicht eingereicht.
  update public.deals set reported_at = greatest(planned_month, submitted_at - (random() * 4)::int)
   where submitted_at is not null;
  update public.deals
     set status = 'gemeldet', reported_volume = planned_volume,
         reported_at = greatest(this_month, current_date - (random() * 12)::int)
   where status = 'geplant' and planned_month = this_month and random() < 0.5;

  -- Terminlage: stehende Termine je Woche. Die laufende Woche ist gut gefüllt,
  -- die kommende hat bei den meisten noch Lücken (zeigt den Engpass-Dialog).
  update public.week_plans w
     set appointments_booked = (
           select coalesce(sum(e.count), 0) from public.activity_entries e
             join public.activity_types t on t.id = e.activity_type_id and t.is_appointment
            where e.user_id = w.user_id and e.entry_date between w.week_start and w.week_start + 6),
         booked_at = w.week_start + interval '10 hours'
   where w.week_start < this_week;
  update public.week_plans w
     set appointments_booked = greatest(1, (
           select coalesce(sum(e.count), 0) from public.activity_entries e
             join public.activity_types t on t.id = e.activity_type_id and t.is_appointment
            where e.user_id = w.user_id and e.entry_date between w.week_start and w.week_start + 6) + 2),
         booked_at = now()
   where w.week_start = this_week;
  insert into public.week_plans (user_id, week_start, appointments_booked, booked_at)
  select du.id, this_week + 7, x.booked, now()
    from (values ('lena', 5), ('jonas', 9), ('katharina', 7), ('sophie', 3), ('nina', 12)) as x(key, booked)
    join demo_users du on du.key = x.key;

  -- Karrierepläne
  insert into public.career_plans (user_id, target_level_id, target_date, target_monthly_income)
  select du.id, cl.id, (this_month + make_interval(months => x.months))::date, x.income
    from (values ('lena', 'teamleiter', 9, 5500), ('jonas', 'repraesentanzleiter', 12, 8000),
                 ('katharina', 'branch_manager', 18, 14000), ('malik', 'seniorberater', 8, 3500),
                 ('sophie', 'juniorberater', 6, 2200), ('ben', 'beraterassistent', 5, 1200),
                 ('miriam', 'repraesentanzleiter', 15, 7500), ('david', 'sales_consultant', 10, 5000),
                 ('emma', 'seniorberater', 10, 3200), ('tim', 'teamleiter', 12, 5500),
                 ('nina', 'senior_sales_consultant', 6, 7000)) as x(key, level_key, months, income)
    join demo_users du on du.key = x.key
    join public.career_levels cl on cl.org_id = o and cl.key = x.level_key;

  -- Persönliche Visionen
  insert into public.vision_goals (user_id, title, description, meaning, category, target_date, target_amount,
                                   priority, progress_pct, is_north_star, shared_with_upline)
  select du.id, x.title, x.description, x.meaning, x.category,
         (this_month + make_interval(months => x.months))::date, x.amount, x.priority, x.progress, x.star, x.shared
    from (values
      ('lena', 'Ein Zuhause mit Garten', 'Ein eigenes Haus am Stadtrand, in dem unsere Kinder draußen spielen können.',
        'Ich möchte meiner Familie einen Ort geben, der uns gehört – und abends auf der Terrasse wissen, dass ich das selbst aufgebaut habe.',
        'eigenheim', 36, 90000::numeric, 1, 35, true, true),
      ('lena', 'Vier Wochen Neuseeland', 'Mit dem Camper über die Südinsel – ohne aufs Handy zu schauen.',
        'Zeit, die ich mir selbst erarbeitet habe.', 'reisen', 20, 12000, 2, 20, false, false),
      ('lena', 'Mein eigenes Team führen', 'Als Teamleiterin Menschen entwickeln, die selbst etwas aufbauen wollen.',
        'Ich habe erlebt, was eine gute Führungskraft verändern kann. Das möchte ich weitergeben.', 'team', 9, null, 1, 55, false, true),
      ('jonas', 'Finanzielle Unabhängigkeit mit 45', 'Arbeiten, weil ich will – nicht, weil ich muss.',
        'Freiheit bedeutet für mich, meine Zeit selbst zu gestalten.', 'freiheit', 120, 800000, 1, 25, true, true),
      ('jonas', 'Eine Repräsentanz aufbauen', 'Ein Standort mit einer Kultur, in der Menschen gern arbeiten.',
        'Ich möchte etwas hinterlassen, das größer ist als ich.', 'unternehmen', 12, null, 2, 45, false, false),
      ('katharina', 'Zeit für die Familie', 'Jeden Freitagnachmittag frei – ohne schlechtes Gewissen.',
        'Erfolg, der mir die wichtigen Momente nicht nimmt.', 'familie', 12, null, 1, 60, true, false),
      ('ben', 'Mein erstes eigenes Auto', 'Unabhängig zu Terminen fahren und am Wochenende rauskommen.',
        'Der erste sichtbare Beweis, dass sich mein Einsatz lohnt.', 'auto', 10, 15000, 1, 10, true, true),
      ('nina', 'Ein Jahr Sabbatical in Lissabon', 'Remote arbeiten, surfen, Portugiesisch lernen.',
        'Ich will beweisen, dass Beratung auf höchstem Niveau und Lebensqualität zusammengehen.', 'reisen', 24, 40000, 1, 30, true, false)
    ) as x(key, title, description, meaning, category, months, amount, priority, progress, star, shared)
    join demo_users du on du.key = x.key;

  update public.vision_goals g set image_url = 'gallery:' || x.img, image_credit = x.credit
    from (values
      ('Ein Zuhause mit Garten', '206', 'Foto: Philipp Reiner / Unsplash'),
      ('Vier Wochen Neuseeland', '1015', null),
      ('Mein eigenes Team führen', '441', null),
      ('Finanzielle Unabhängigkeit mit 45', '685', null),
      ('Eine Repräsentanz aufbauen', '1067', null),
      ('Zeit für die Familie', '838', null),
      ('Mein erstes eigenes Auto', '1071', null),
      ('Ein Jahr Sabbatical in Lissabon', '397', null)
    ) as x(title, img, credit)
   where g.title = x.title;

  -- Reflexionen
  insert into public.checkins (user_id, week_start, kind, answers, shared_with_upline)
  select du.id, this_week - 7, 'abschluss', jsonb_build_object(
      'gut', 'Die Zweitgespräche liefen strukturierter, seit ich die Agenda vorab schicke.',
      'schwierig', 'Zu wenige neue Kontakte – ich habe die Empfehlungsfrage zweimal vergessen.',
      'veraendern', 'Empfehlungsfrage fest in den Abschluss jedes Zweitgesprächs einbauen.',
      'massnahmen', jsonb_build_array('Empfehlungsfrage in jedes Zweitgespräch', 'Dienstag 17–18 Uhr Telefonblock')), true
    from demo_users du where du.key = 'lena';
end $$;
