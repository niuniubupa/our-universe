-- User-selected default for existing photos, without overwriting recorded locations.
update public.photos
set province_code = '320000'
where province_code is null and ready = true and deleted_at is null;
