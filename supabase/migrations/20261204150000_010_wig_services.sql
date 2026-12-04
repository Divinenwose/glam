-- Adds two wig services (Wig ventilation, Lace refill) and sets photos for them and for
-- Wig installation. Photos live in the website (public/styles). A photo is only set where none
-- exists yet, so admin uploads are never overwritten. Safe to run more than once.

INSERT INTO hairstyles (name, slug, category, description, is_featured, sort_order) VALUES
  ('Wig ventilation', 'wig-ventilation', 'wigs', 'Hand-knotting hair onto lace for a custom wig', false, 24),
  ('Lace refill', 'lace-refill', 'wigs', 'Restoring worn lace and thinning hairlines on your wig', false, 25)
ON CONFLICT (slug) DO NOTHING;

UPDATE hairstyles h
SET image_url = COALESCE(h.image_url, v.img)
FROM (VALUES
  ('wig-installation', '/styles/wig-installation.webp'),
  ('wig-ventilation', '/styles/wig-ventilation.webp'),
  ('lace-refill', '/styles/lace-refill.webp')
) AS v(slug, img)
WHERE h.slug = v.slug;
