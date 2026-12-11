-- AUTOVÉRA · migration 3 of 3 · file storage
--
-- Three "buckets" (folders for uploaded files) and the rules for each.
--
--   vehicle-images   pictures of cars       public to view, administrators upload
--   vehicle-models   3D model files         public to view, administrators upload
--   avatars          customers' pictures    private: only the owner (and
--                                           administrators) can see or change
--
-- Each bucket also limits the size and the kind of file it accepts, and the
-- storage service enforces that itself on every upload.
--
-- The site's existing 3D models stay where they are (public/models/cars in
-- the code). "vehicle-models" is ready for a later, deliberate move.
--
-- Safe to run more than once.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'vehicle-images', 'vehicle-images', true,
    5242880, -- 5 MB
    array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
  ),
  (
    'vehicle-models', 'vehicle-models', true,
    52428800, -- 50 MB
    array['model/gltf-binary', 'model/gltf+json']
  ),
  (
    'avatars', 'avatars', false,
    2097152, -- 2 MB
    array['image/jpeg', 'image/png', 'image/webp']
  )
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Rules on the files themselves. Storage keeps one row per file in
-- storage.objects, already protected by row level security: with no rule,
-- nobody can list, upload, replace or delete anything.
--
-- Files in a PUBLIC bucket can always be fetched by their web address; that
-- needs no rule. The "read" rules below are about listing and managing.

-- vehicle-images and vehicle-models: administrators manage them.
drop policy if exists "catalogue files: admins read" on storage.objects;
create policy "catalogue files: admins read"
  on storage.objects for select to authenticated
  using (
    bucket_id in ('vehicle-images', 'vehicle-models')
    and (select private.is_admin())
  );

drop policy if exists "catalogue files: admins upload" on storage.objects;
create policy "catalogue files: admins upload"
  on storage.objects for insert to authenticated
  with check (
    bucket_id in ('vehicle-images', 'vehicle-models')
    and (select private.is_admin())
  );

drop policy if exists "catalogue files: admins replace" on storage.objects;
create policy "catalogue files: admins replace"
  on storage.objects for update to authenticated
  using (
    bucket_id in ('vehicle-images', 'vehicle-models')
    and (select private.is_admin())
  )
  with check (
    bucket_id in ('vehicle-images', 'vehicle-models')
    and (select private.is_admin())
  );

drop policy if exists "catalogue files: admins delete" on storage.objects;
create policy "catalogue files: admins delete"
  on storage.objects for delete to authenticated
  using (
    bucket_id in ('vehicle-images', 'vehicle-models')
    and (select private.is_admin())
  );

-- avatars: every file lives in a folder named after its owner's id,
-- "<user id>/<file>". A visitor can only touch files in their own folder.
drop policy if exists "avatars: owner and admins read" on storage.objects;
create policy "avatars: owner and admins read"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'avatars'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select private.is_admin())
    )
  );

drop policy if exists "avatars: owner uploads" on storage.objects;
create policy "avatars: owner uploads"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and lower(storage.extension(name)) in ('jpg', 'jpeg', 'png', 'webp')
  );

drop policy if exists "avatars: owner replaces" on storage.objects;
create policy "avatars: owner replaces"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and lower(storage.extension(name)) in ('jpg', 'jpeg', 'png', 'webp')
  );

drop policy if exists "avatars: owner deletes" on storage.objects;
create policy "avatars: owner deletes"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
