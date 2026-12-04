-- Photos for 3 Cornrows and 3 Bridal & Occasion styles. The photos live in the website itself
-- (the public/styles folder). A photo is only set where none exists yet, so admin uploads are
-- never overwritten.

UPDATE hairstyles h
SET image_url = COALESCE(h.image_url, v.img)
FROM (VALUES
  ('stitch-cornrows', '/styles/stitch-cornrows.webp'),
  ('ghana-weaving', '/styles/ghana-weaving.webp'),
  ('suku', '/styles/suku.webp'),
  ('didi-oloba', '/styles/didi-oloba.webp'),
  ('sleek-low-bun', '/styles/sleek-low-bun.webp'),
  ('sculptural-braided-updo', '/styles/sculptural-braided-updo.webp')
) AS v(slug, img)
WHERE h.slug = v.slug;
