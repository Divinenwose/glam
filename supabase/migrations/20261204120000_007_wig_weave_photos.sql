-- Photos for 8 Wigs and Weaves styles. The photos live in the website itself (the public/styles
-- folder), so there is nothing to upload. A photo is only set where none exists yet, so photos
-- uploaded by an admin are never overwritten.

UPDATE hairstyles h
SET image_url = COALESCE(h.image_url, v.img)
FROM (VALUES
  ('bone-straight-frontal', '/styles/bone-straight-frontal.webp'),
  ('deep-wave-wig', '/styles/deep-wave-wig.webp'),
  ('water-wave-wig', '/styles/water-wave-wig.webp'),
  ('bouncy-curls', '/styles/bouncy-curls.webp'),
  ('pixie-cut', '/styles/pixie-cut.webp'),
  ('glueless-closure-wig', '/styles/glueless-closure-wig.webp'),
  ('kinky-straight-sew-in', '/styles/kinky-straight-sew-in.webp'),
  ('curly-bob', '/styles/curly-bob.webp')
) AS v(slug, img)
WHERE h.slug = v.slug;
