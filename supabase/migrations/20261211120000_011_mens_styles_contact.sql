-- 1. Eight popular men's hairstyles in Nigeria. They stay hidden from customers until each one
--    has a photo (add photos in Admin > Styles & Photos). Safe to run more than once.
INSERT INTO hairstyles (name, slug, category, description, is_featured, sort_order) VALUES
  ('Low fade', 'low-fade', 'mens-hairstyles', 'Clean low fade that blends into the top', false, 26),
  ('Taper fade', 'taper-fade', 'mens-hairstyles', 'Gradual taper around the sides and neckline', false, 27),
  ('High-top fade', 'high-top-fade', 'mens-hairstyles', 'Tall flat-top shape with faded sides', false, 28),
  ('Skin fade', 'skin-fade', 'mens-hairstyles', 'Sharp fade down to the skin', false, 29),
  ('360 waves', '360-waves', 'mens-hairstyles', 'Brushed wave pattern all around the head', false, 30),
  ('Men''s cornrows', 'mens-cornrows', 'mens-hairstyles', 'Neat straight-back or patterned cornrows', false, 31),
  ('Coils & twists', 'mens-twists', 'mens-hairstyles', 'Short coil twists or two-strand twists', false, 32),
  ('Starter locs', 'starter-locs', 'mens-hairstyles', 'Beginning a loc journey with neat starter locs', false, 33)
ON CONFLICT (slug) DO NOTHING;

-- 2. Contact details: the shared email, and a place for the WhatsApp number
--    (the number is set in Admin > Settings). Existing values are never overwritten.
INSERT INTO platform_settings (key, value) VALUES
  ('contact_whatsapp', '""'::jsonb)
ON CONFLICT (key) DO NOTHING;

UPDATE platform_settings
SET value = to_jsonb('hairliumglam@gmail.com'::text), updated_at = now()
WHERE key = 'contact_email' AND (value = '""'::jsonb OR value = 'null'::jsonb);
