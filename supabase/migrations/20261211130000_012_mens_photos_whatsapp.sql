-- Photos for the 8 men's styles (the photos live in the website's public/styles folder) and the
-- WhatsApp number for the Contact page. Photos are only set where none exists yet; the number is
-- only set if the admin has not entered one. Safe to run more than once. Run migration 011 first.

UPDATE hairstyles h
SET image_url = COALESCE(h.image_url, v.img)
FROM (VALUES
  ('low-fade', '/styles/low-fade.webp'),
  ('taper-fade', '/styles/taper-fade.webp'),
  ('high-top-fade', '/styles/high-top-fade.webp'),
  ('skin-fade', '/styles/skin-fade.webp'),
  ('360-waves', '/styles/360-waves.webp'),
  ('mens-cornrows', '/styles/mens-cornrows.webp'),
  ('mens-twists', '/styles/mens-twists.webp'),
  ('starter-locs', '/styles/starter-locs.webp')
) AS v(slug, img)
WHERE h.slug = v.slug;

INSERT INTO platform_settings (key, value) VALUES ('contact_whatsapp', to_jsonb('+234 807 778 1576'::text))
ON CONFLICT (key) DO UPDATE
SET value = EXCLUDED.value, updated_at = now()
WHERE platform_settings.value = '""'::jsonb OR platform_settings.value = 'null'::jsonb;
