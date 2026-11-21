-- Kompass – Bilder für persönliche Ziele
-- Eigene Fotos liegen in einem privaten Speicherbereich. Angezeigt werden sie über kurzlebige,
-- signierte Adressen; lesen dürfen nur die Person selbst und ihre Führungslinie.

alter table public.vision_goals add column image_credit text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('vision', 'vision', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Pfadschema: <user-id>/<dateiname>
create policy vision_images_select on storage.objects for select to authenticated
  using (
    bucket_id = 'vision'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (storage.foldername(name))[1] in (select private.my_downline()::text)
    )
  );
create policy vision_images_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'vision' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy vision_images_update on storage.objects for update to authenticated
  using (bucket_id = 'vision' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'vision' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy vision_images_delete on storage.objects for delete to authenticated
  using (bucket_id = 'vision' and (storage.foldername(name))[1] = (select auth.uid())::text);
