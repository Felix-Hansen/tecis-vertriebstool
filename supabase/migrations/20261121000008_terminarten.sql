-- Kompass – Terminarten in der Sprache des tecis-Systems (S1, S2, S3, SV, RC).
-- Nur die Bezeichnungen ändern sich; die Schlüssel bleiben stabil. Im Admin-Bereich weiter anpassbar.
update public.activity_types set name = 'S1-Termine' where key = 'erstgespraech';
update public.activity_types set name = 'S2-Termine' where key = 'zweitgespraech';
update public.activity_types set name = 'S3-Termine' where key = 'drittgespraech';
update public.activity_types set name = 'Service-Termine' where key = 'servicegespraech';
update public.activity_types set name = 'Recruiting-Termine' where key = 'recruiting';
update public.activity_types set name = 'Anrufe und Kontakte' where key = 'kontakt';
