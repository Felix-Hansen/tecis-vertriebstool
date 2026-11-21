-- Kompass – neue Stufe "gemeldet" zwischen geplant und eingereicht.
-- (Ein neuer Enum-Wert darf erst nach Abschluss dieser Migration verwendet werden.)
alter type public.deal_status add value if not exists 'gemeldet' before 'eingereicht';
