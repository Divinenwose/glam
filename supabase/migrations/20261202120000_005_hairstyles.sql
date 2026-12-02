/*
  # Hairstyle catalogue (from "Trending Hairstyles in Lagos 2026")

  - hairstyles: the styles customers can browse. Photos are uploaded by the admin
    (Admin > Styles) into the public 'styles' storage bucket.
  - services.style_id: a stylist links each of their services to a style, so customers
    can find stylists by style.
*/

CREATE TABLE IF NOT EXISTS hairstyles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  slug text NOT NULL UNIQUE,
  category text NOT NULL,
  description text,
  image_url text,
  is_featured boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_hairstyles_category ON hairstyles (category, sort_order);

ALTER TABLE hairstyles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "public_read_hairstyles" ON hairstyles;
CREATE POLICY "public_read_hairstyles" ON hairstyles FOR SELECT TO anon, authenticated
  USING (is_active OR public.is_admin());
DROP POLICY IF EXISTS "admin_write_hairstyles" ON hairstyles;
CREATE POLICY "admin_write_hairstyles" ON hairstyles FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP TRIGGER IF EXISTS update_hairstyles_updated_at ON hairstyles;
CREATE TRIGGER update_hairstyles_updated_at BEFORE UPDATE ON hairstyles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE services ADD COLUMN IF NOT EXISTS style_id uuid REFERENCES hairstyles(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_services_style ON services (style_id);

-- Style photos: anyone can see them, only admins can upload
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('styles', 'styles', true, 8388608, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "style_photos_public_read" ON storage.objects;
CREATE POLICY "style_photos_public_read" ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'styles');
DROP POLICY IF EXISTS "style_photos_admin_insert" ON storage.objects;
CREATE POLICY "style_photos_admin_insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'styles' AND public.is_admin());
DROP POLICY IF EXISTS "style_photos_admin_update" ON storage.objects;
CREATE POLICY "style_photos_admin_update" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'styles' AND public.is_admin());
DROP POLICY IF EXISTS "style_photos_admin_delete" ON storage.objects;
CREATE POLICY "style_photos_admin_delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'styles' AND public.is_admin());

-- The catalogue (35 styles; the 12 'recommended to prioritise' ones are featured)
INSERT INTO hairstyles (name, slug, category, description, is_featured, sort_order) VALUES
  ('Knotless braids', 'knotless-braids', 'braids', 'Everyday wear and protective styling', true, 1),
  ('Boho braids', 'boho-braids', 'braids', 'Fashion-forward and social-event looks', true, 2),
  ('Bora Bora braids', 'bora-bora-braids', 'braids', 'Bold, statement-making styling', true, 3),
  ('French curl bob', 'french-curl-bob', 'braids', 'Elegant, youthful look', true, 4),
  ('Fulani braids', 'fulani-braids', 'braids', 'Cultural detail with a fashionable finish', true, 5),
  ('Goddess braids', 'goddess-braids', 'braids', NULL, false, 6),
  ('Senegalese twists', 'senegalese-twists', 'braids', NULL, false, 7),
  ('Mermaid braids', 'mermaid-braids', 'braids', NULL, false, 8),
  ('Knotless bob braids', 'knotless-bob-braids', 'braids', NULL, false, 9),
  ('Stitch cornrows', 'stitch-cornrows', 'cornrows', 'Neat, modern cornrow styling', true, 10),
  ('Ghana weaving', 'ghana-weaving', 'cornrows', 'Practical, familiar styling option', true, 11),
  ('Suku', 'suku', 'cornrows', NULL, false, 12),
  ('Didi Oloba', 'didi-oloba', 'cornrows', NULL, false, 13),
  ('Lemonade braids', 'lemonade-braids', 'cornrows', NULL, false, 14),
  ('Wig installation', 'wig-installation', 'wigs', 'Convenient styling and quick transformations', true, 15),
  ('Frontal installation', 'frontal-installation', 'wigs', 'Glamour and special occasions', true, 16),
  ('Bone-straight frontal', 'bone-straight-frontal', 'wigs', NULL, false, 17),
  ('Deep-wave wig', 'deep-wave-wig', 'wigs', NULL, false, 18),
  ('Water-wave wig', 'water-wave-wig', 'wigs', NULL, false, 19),
  ('Bouncy curls', 'bouncy-curls', 'wigs', NULL, false, 20),
  ('Pixie cut', 'pixie-cut', 'wigs', NULL, false, 21),
  ('Glueless closure wig', 'glueless-closure-wig', 'wigs', NULL, false, 22),
  ('Curly bob', 'curly-bob', 'wigs', NULL, false, 23),
  ('Bone-straight sew-in', 'bone-straight-sew-in', 'weaves', 'Polished corporate and elegant looks', true, 24),
  ('Kinky-straight sew-in', 'kinky-straight-sew-in', 'weaves', NULL, false, 25),
  ('Natural afro styling', 'natural-afro-styling', 'natural-hair', 'Natural-hair care and definition', true, 26),
  ('Afro puff', 'afro-puff', 'natural-hair', NULL, false, 27),
  ('Twist-out', 'twist-out', 'natural-hair', NULL, false, 28),
  ('Bantu knots', 'bantu-knots', 'natural-hair', NULL, false, 29),
  ('Flat twists', 'flat-twists', 'natural-hair', NULL, false, 30),
  ('Tapered cut', 'tapered-cut', 'natural-hair', NULL, false, 31),
  ('Kiko (threading)', 'kiko-threading', 'natural-hair', NULL, false, 32),
  ('Bridal updos', 'bridal-updos', 'bridal-hair', 'Weddings and celebrations', true, 33),
  ('Sleek low bun', 'sleek-low-bun', 'bridal-hair', NULL, false, 34),
  ('Sculptural braided updo', 'sculptural-braided-updo', 'bridal-hair', NULL, false, 35)
ON CONFLICT (slug) DO NOTHING;
