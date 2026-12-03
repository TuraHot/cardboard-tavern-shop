-- ============================================================
-- 002: Row Level Security (RLS) & Storage Bucket Policies
-- Run after 001_schema.sql
-- ============================================================

-- 1. Role helper functions (app_metadata is server-managed only)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') IN ('admin', 'superadmin')
      OR coalesce(auth.jwt() ->> 'role', '') = 'service_role';
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'superadmin'
      OR coalesce(auth.jwt() ->> 'role', '') = 'service_role';
$$;

-- 2. Enable Row Level Security on all tables
ALTER TABLE tournaments ENABLE ROW LEVEL SECURITY;
ALTER TABLE players ENABLE ROW LEVEL SECURITY;
ALTER TABLE matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE nations ENABLE ROW LEVEL SECURITY;
ALTER TABLE bosses ENABLE ROW LEVEL SECURITY;

-- 3. Public Read + Admin Write Policies
DROP POLICY IF EXISTS "Allow all for tournaments" ON tournaments;
DROP POLICY IF EXISTS "Public read tournaments" ON tournaments;
DROP POLICY IF EXISTS "Admin write tournaments" ON tournaments;
CREATE POLICY "Public read tournaments" ON tournaments FOR SELECT USING (true);
CREATE POLICY "Admin write tournaments" ON tournaments FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Allow all for players" ON players;
DROP POLICY IF EXISTS "Public read players" ON players;
DROP POLICY IF EXISTS "Admin write players" ON players;
CREATE POLICY "Public read players" ON players FOR SELECT USING (true);
CREATE POLICY "Admin write players" ON players FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Allow all for matches" ON matches;
DROP POLICY IF EXISTS "Public read matches" ON matches;
DROP POLICY IF EXISTS "Admin write matches" ON matches;
CREATE POLICY "Public read matches" ON matches FOR SELECT USING (true);
CREATE POLICY "Admin write matches" ON matches FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Allow all for nations" ON nations;
DROP POLICY IF EXISTS "Public read nations" ON nations;
DROP POLICY IF EXISTS "Admin write nations" ON nations;
CREATE POLICY "Public read nations" ON nations FOR SELECT USING (true);
CREATE POLICY "Admin write nations" ON nations FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Allow all for bosses" ON bosses;
DROP POLICY IF EXISTS "Public read bosses" ON bosses;
DROP POLICY IF EXISTS "Admin write bosses" ON bosses;
CREATE POLICY "Public read bosses" ON bosses FOR SELECT USING (true);
CREATE POLICY "Admin write bosses" ON bosses FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 4. Unified Storage Bucket Setup & Security ('banners' and 'nation')
INSERT INTO storage.buckets (id, name, public)
VALUES ('banners', 'banners', true)
ON CONFLICT (id) DO UPDATE SET public = true;

INSERT INTO storage.buckets (id, name, public)
VALUES ('nation', 'nation', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'storage' AND table_name = 'objects'
  ) THEN
    -- Remove any legacy public write/upload policies
    DROP POLICY IF EXISTS "Public Access Banners" ON storage.objects;
    DROP POLICY IF EXISTS "Public Read Banners" ON storage.objects;
    DROP POLICY IF EXISTS "Public Upload Banners" ON storage.objects;
    DROP POLICY IF EXISTS "Public Update Banners" ON storage.objects;
    DROP POLICY IF EXISTS "Admin Upload Banners" ON storage.objects;
    DROP POLICY IF EXISTS "Admin Update Banners" ON storage.objects;
    DROP POLICY IF EXISTS "Admin Delete Banners" ON storage.objects;

    DROP POLICY IF EXISTS "Public Read Nation Icons" ON storage.objects;
    DROP POLICY IF EXISTS "Admin Upload Nation Icons" ON storage.objects;
    DROP POLICY IF EXISTS "Admin Update Nation Icons" ON storage.objects;
    DROP POLICY IF EXISTS "Admin Delete Nation Icons" ON storage.objects;

    -- Banners bucket: Public read, Admin write
    CREATE POLICY "Public Read Banners" ON storage.objects
      FOR SELECT USING (bucket_id = 'banners');
    CREATE POLICY "Admin Upload Banners" ON storage.objects
      FOR INSERT WITH CHECK (bucket_id = 'banners' AND public.is_admin());
    CREATE POLICY "Admin Update Banners" ON storage.objects
      FOR UPDATE USING (bucket_id = 'banners' AND public.is_admin())
      WITH CHECK (bucket_id = 'banners' AND public.is_admin());
    CREATE POLICY "Admin Delete Banners" ON storage.objects
      FOR DELETE USING (bucket_id = 'banners' AND public.is_admin());

    -- Nation icons bucket: Public read, Admin write
    CREATE POLICY "Public Read Nation Icons" ON storage.objects
      FOR SELECT USING (bucket_id = 'nation');
    CREATE POLICY "Admin Upload Nation Icons" ON storage.objects
      FOR INSERT WITH CHECK (bucket_id = 'nation' AND public.is_admin());
    CREATE POLICY "Admin Update Nation Icons" ON storage.objects
      FOR UPDATE USING (bucket_id = 'nation' AND public.is_admin())
      WITH CHECK (bucket_id = 'nation' AND public.is_admin());
    CREATE POLICY "Admin Delete Nation Icons" ON storage.objects
      FOR DELETE USING (bucket_id = 'nation' AND public.is_admin());
  END IF;
END $$;

-- 5. Grant roles (Run manually with the appropriate emails):
-- UPDATE auth.users
-- SET raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role": "admin"}'::jsonb
-- WHERE email = 'admin@example.com';
--
-- UPDATE auth.users
-- SET raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role": "superadmin"}'::jsonb
-- WHERE email = 'superadmin@example.com';
