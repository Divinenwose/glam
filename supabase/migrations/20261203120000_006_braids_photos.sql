/*
  # Photos for the Braids & Twists styles

  The photos live in the website itself (the public/styles folder), so there is nothing to upload.
  - Sets the photo for the 10 Braids & Twists styles (only where no photo is set yet, so photos
    uploaded by an admin are never overwritten).
  - Lemonade braids belongs with Braids & Twists, and the 10 are shown in this order.
*/

UPDATE hairstyles SET category = 'braids' WHERE slug = 'lemonade-braids';

UPDATE hairstyles h
SET sort_order = v.pos,
    image_url = COALESCE(h.image_url, v.img)
FROM (VALUES
  ('knotless-braids', 1, '/styles/knotless-braids.webp'),
  ('boho-braids', 2, '/styles/boho-braids.webp'),
  ('bora-bora-braids', 3, '/styles/bora-bora-braids.webp'),
  ('french-curl-bob', 4, '/styles/french-curl-bob.webp'),
  ('fulani-braids', 5, '/styles/fulani-braids.webp'),
  ('goddess-braids', 6, '/styles/goddess-braids.webp'),
  ('senegalese-twists', 7, '/styles/senegalese-twists.webp'),
  ('mermaid-braids', 8, '/styles/mermaid-braids.webp'),
  ('lemonade-braids', 9, '/styles/lemonade-braids.webp'),
  ('knotless-bob-braids', 10, '/styles/knotless-bob-braids.webp')
) AS v(slug, pos, img)
WHERE h.slug = v.slug;
