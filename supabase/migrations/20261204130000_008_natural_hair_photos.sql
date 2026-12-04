-- Photos for 6 Natural Hair styles. The photos live in the website itself (the public/styles
-- folder). A photo is only set where none exists yet, so admin uploads are never overwritten.

UPDATE hairstyles h
SET image_url = COALESCE(h.image_url, v.img)
FROM (VALUES
  ('afro-puff', '/styles/afro-puff.webp'),
  ('twist-out', '/styles/twist-out.webp'),
  ('bantu-knots', '/styles/bantu-knots.webp'),
  ('flat-twists', '/styles/flat-twists.webp'),
  ('tapered-cut', '/styles/tapered-cut.webp'),
  ('kiko-threading', '/styles/kiko-threading.webp')
) AS v(slug, img)
WHERE h.slug = v.slug;
