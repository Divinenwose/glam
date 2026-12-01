/*
  # Real data: stylists, services, bookings, messages, reviews, payouts, support

  Replaces all demo data with database-backed features.

  Security model
  - Everything is protected by Row Level Security (RLS).
  - Visitors (not signed in) may browse APPROVED stylists, their active services and
    published reviews (through the public_* views / policies below). Nothing private.
  - Bookings are created ONLY by the payment Edge Functions after Paystack confirms
    payment, and changed ONLY through the booking-action Edge Function. Clients can
    read their own bookings but cannot insert or update them directly.
  - Stylists cannot approve themselves or edit their own rating; users cannot change
    their own role. Admins (profiles.role = 'admin') can moderate.
  - Payout bank details live in their own owner-only table.
*/

-- ───────────────────────────── helpers ─────────────────────────────
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin') $$;

CREATE OR REPLACE FUNCTION public.my_stylist_id()
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT id FROM stylists WHERE user_id = auth.uid() LIMIT 1 $$;

-- ───────────────────────────── column changes ─────────────────────────────
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS settings jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE stylists
  ADD COLUMN IF NOT EXISTS is_suspended boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS approval_note text;
ALTER TABLE stylists ALTER COLUMN country SET DEFAULT 'Nigeria';
CREATE UNIQUE INDEX IF NOT EXISTS stylists_user_id_key ON stylists (user_id);

ALTER TABLE services DROP CONSTRAINT IF EXISTS services_price_positive;
ALTER TABLE services ADD CONSTRAINT services_price_positive CHECK (price > 0);

ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS service_name text,
  ADD COLUMN IF NOT EXISTS payment_reference text,
  ADD COLUMN IF NOT EXISTS cancel_reason text,
  ADD COLUMN IF NOT EXISTS cancelled_by uuid,
  ADD COLUMN IF NOT EXISTS completed_at timestamptz;
ALTER TABLE bookings ALTER COLUMN service_id DROP NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS bookings_payment_reference_key
  ON bookings (payment_reference) WHERE payment_reference IS NOT NULL;

ALTER TABLE reviews ADD COLUMN IF NOT EXISTS stylist_reply text;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS replied_at timestamptz;

-- one conversation per pair of people, regardless of who started it
ALTER TABLE conversations DROP CONSTRAINT IF EXISTS conversations_ordered_pair;
ALTER TABLE conversations ADD CONSTRAINT conversations_ordered_pair CHECK (participant1_id < participant2_id);

ALTER TABLE payments ALTER COLUMN gateway DROP NOT NULL;

-- Allow the 'refund' / 'withdrawal' rows we write
ALTER TABLE payments DROP CONSTRAINT IF EXISTS payments_amount_positive;
ALTER TABLE payments ADD CONSTRAINT payments_amount_positive CHECK (amount > 0);

-- ───────────────────────────── new tables ─────────────────────────────
CREATE TABLE IF NOT EXISTS stylist_payout_accounts (
  stylist_id uuid PRIMARY KEY REFERENCES stylists(id) ON DELETE CASCADE,
  bank_name text NOT NULL,
  account_number text NOT NULL CHECK (account_number ~ '^[0-9]{10}$'),
  account_name text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS platform_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO platform_settings (key, value) VALUES
  ('platform_fee', '1500'::jsonb),
  ('contact_email', '""'::jsonb),
  ('contact_phone', '""'::jsonb),
  ('contact_address', '""'::jsonb)
ON CONFLICT (key) DO NOTHING;

CREATE TABLE IF NOT EXISTS support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  email text NOT NULL CHECK (char_length(email) BETWEEN 3 AND 200),
  inquiry_type text NOT NULL DEFAULT 'general',
  subject text NOT NULL CHECK (char_length(subject) BETWEEN 1 AND 200),
  message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 4000),
  priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved')),
  admin_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_support_status ON support_tickets (status, created_at DESC);

ALTER TABLE stylist_payout_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_tickets ENABLE ROW LEVEL SECURITY;

-- ───────────────────────────── protect sensitive columns ─────────────────────────────
CREATE OR REPLACE FUNCTION public.protect_stylist_fields()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') AND NOT public.is_admin() THEN
    IF TG_OP = 'INSERT' THEN
      NEW.is_verified := false; NEW.is_suspended := false;
      NEW.rating_avg := 0; NEW.rating_count := 0;
      NEW.approved_at := NULL; NEW.approval_note := NULL;
    ELSE
      NEW.user_id := OLD.user_id;
      NEW.is_verified := OLD.is_verified; NEW.is_suspended := OLD.is_suspended;
      NEW.rating_avg := OLD.rating_avg; NEW.rating_count := OLD.rating_count;
      NEW.approved_at := OLD.approved_at; NEW.approval_note := OLD.approval_note;
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS protect_stylist_fields ON stylists;
CREATE TRIGGER protect_stylist_fields BEFORE INSERT OR UPDATE ON stylists
  FOR EACH ROW EXECUTE FUNCTION public.protect_stylist_fields();

-- Sign-up: stylists also get their (unapproved) business profile row
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE chosen text;
BEGIN
  chosen := CASE WHEN NEW.raw_user_meta_data->>'role' = 'stylist' THEN 'stylist' ELSE 'customer' END;
  INSERT INTO public.profiles (id, email, full_name, phone, role)
  VALUES (NEW.id, COALESCE(NEW.email, ''), NULLIF(NEW.raw_user_meta_data->>'full_name', ''),
          NULLIF(NEW.raw_user_meta_data->>'phone', ''), chosen)
  ON CONFLICT (id) DO NOTHING;
  IF chosen = 'stylist' THEN
    INSERT INTO public.stylists (user_id, business_name)
    VALUES (NEW.id, COALESCE(NULLIF(NEW.raw_user_meta_data->>'full_name', ''), 'My') || '''s Studio')
    ON CONFLICT (user_id) DO NOTHING;
  END IF;
  RETURN NEW;
END $$;

INSERT INTO stylists (user_id, business_name)
SELECT p.id, COALESCE(NULLIF(p.full_name, ''), 'My') || '''s Studio'
FROM profiles p
WHERE p.role = 'stylist' AND NOT EXISTS (SELECT 1 FROM stylists s WHERE s.user_id = p.id);

-- ───────────────────────────── policies ─────────────────────────────
-- profiles: own row, plus admins can read everyone
DROP POLICY IF EXISTS "admin_read_profiles" ON profiles;
CREATE POLICY "admin_read_profiles" ON profiles FOR SELECT TO authenticated USING (public.is_admin());

-- stylists
DROP POLICY IF EXISTS "read_published_stylists" ON stylists;
DROP POLICY IF EXISTS "public_read_approved_stylists" ON stylists;
CREATE POLICY "public_read_approved_stylists" ON stylists FOR SELECT TO anon, authenticated
  USING (is_verified AND is_active AND NOT is_suspended);
DROP POLICY IF EXISTS "read_own_stylist" ON stylists;
CREATE POLICY "read_own_stylist" ON stylists FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "admin_all_stylists" ON stylists;
CREATE POLICY "admin_all_stylists" ON stylists FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- services
DROP POLICY IF EXISTS "read_active_services" ON services;
DROP POLICY IF EXISTS "public_read_services" ON services;
CREATE POLICY "public_read_services" ON services FOR SELECT TO anon, authenticated
  USING (is_active AND stylist_id IN (SELECT id FROM stylists WHERE is_verified AND is_active AND NOT is_suspended));
DROP POLICY IF EXISTS "read_own_services" ON services;
CREATE POLICY "read_own_services" ON services FOR SELECT TO authenticated
  USING (stylist_id IN (SELECT id FROM stylists WHERE user_id = auth.uid()));
DROP POLICY IF EXISTS "admin_all_services" ON services;
CREATE POLICY "admin_all_services" ON services FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "update_own_services" ON services;
CREATE POLICY "update_own_services" ON services FOR UPDATE TO authenticated
  USING (stylist_id IN (SELECT id FROM stylists WHERE user_id = auth.uid()))
  WITH CHECK (stylist_id IN (SELECT id FROM stylists WHERE user_id = auth.uid()));

-- bookings: read only. Writes happen in Edge Functions (service role).
DROP POLICY IF EXISTS "create_booking" ON bookings;
DROP POLICY IF EXISTS "update_own_bookings" ON bookings;
DROP POLICY IF EXISTS "read_own_bookings" ON bookings;
CREATE POLICY "read_own_bookings" ON bookings FOR SELECT TO authenticated
  USING (customer_id = auth.uid() OR stylist_id IN (SELECT id FROM stylists WHERE user_id = auth.uid()) OR public.is_admin());

-- reviews
DROP POLICY IF EXISTS "read_reviews" ON reviews;
CREATE POLICY "read_reviews" ON reviews FOR SELECT TO authenticated
  USING (customer_id = auth.uid() OR is_published OR public.is_admin()
         OR stylist_id IN (SELECT id FROM stylists WHERE user_id = auth.uid()));
DROP POLICY IF EXISTS "create_review" ON reviews;
CREATE POLICY "create_review" ON reviews FOR INSERT TO authenticated
  WITH CHECK (
    customer_id = auth.uid()
    AND EXISTS (SELECT 1 FROM bookings b WHERE b.id = booking_id AND b.customer_id = auth.uid()
                AND b.stylist_id = reviews.stylist_id AND b.status = 'completed')
  );
DROP POLICY IF EXISTS "admin_update_reviews" ON reviews;
CREATE POLICY "admin_update_reviews" ON reviews FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- payments: customers/stylists read their own; admins read all. Writes: server only.
DROP POLICY IF EXISTS "admin_read_payments" ON payments;
CREATE POLICY "admin_read_payments" ON payments FOR SELECT TO authenticated USING (public.is_admin());

-- conversations / messages: created through RPC below
DROP POLICY IF EXISTS "create_conversation" ON conversations;

-- notifications: created by triggers; users can read, mark read, delete their own
DROP POLICY IF EXISTS "delete_own_notifications" ON notifications;
CREATE POLICY "delete_own_notifications" ON notifications FOR DELETE TO authenticated USING (user_id = auth.uid());

-- payout accounts: owner + admin only
DROP POLICY IF EXISTS "owner_payout_account" ON stylist_payout_accounts;
CREATE POLICY "owner_payout_account" ON stylist_payout_accounts FOR ALL TO authenticated
  USING (stylist_id IN (SELECT id FROM stylists WHERE user_id = auth.uid()))
  WITH CHECK (stylist_id IN (SELECT id FROM stylists WHERE user_id = auth.uid()));
DROP POLICY IF EXISTS "admin_read_payout_accounts" ON stylist_payout_accounts;
CREATE POLICY "admin_read_payout_accounts" ON stylist_payout_accounts FOR SELECT TO authenticated USING (public.is_admin());

-- platform settings: everyone reads (fee, contact details); admin writes
DROP POLICY IF EXISTS "read_settings" ON platform_settings;
CREATE POLICY "read_settings" ON platform_settings FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "admin_write_settings" ON platform_settings;
CREATE POLICY "admin_write_settings" ON platform_settings FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- support tickets: anyone can send one; admins manage
DROP POLICY IF EXISTS "send_ticket" ON support_tickets;
CREATE POLICY "send_ticket" ON support_tickets FOR INSERT TO anon, authenticated
  WITH CHECK (user_id IS NULL OR user_id = auth.uid());
DROP POLICY IF EXISTS "read_own_tickets" ON support_tickets;
CREATE POLICY "read_own_tickets" ON support_tickets FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.is_admin());
DROP POLICY IF EXISTS "admin_update_tickets" ON support_tickets;
CREATE POLICY "admin_update_tickets" ON support_tickets FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ───────────────────────────── public views ─────────────────────────────
-- Approved stylists with their name/photo and starting price. Safe for visitors.
CREATE OR REPLACE VIEW public.public_stylists AS
SELECT
  s.id, s.user_id, s.business_name, s.bio, s.experience_years, s.specializations,
  s.certifications, s.location_address, s.city, s.country, s.working_hours,
  s.offers_home_service, s.offers_salon_service, s.rating_avg, s.rating_count,
  s.portfolio_images, s.created_at,
  p.full_name, p.avatar_url,
  (SELECT min(v.price) FROM services v WHERE v.stylist_id = s.id AND v.is_active) AS min_price,
  (SELECT count(*) FROM services v WHERE v.stylist_id = s.id AND v.is_active) AS services_count,
  (SELECT count(*) FROM bookings b WHERE b.stylist_id = s.id AND b.status = 'completed') AS completed_bookings
FROM stylists s
JOIN profiles p ON p.id = s.user_id
WHERE s.is_verified AND s.is_active AND NOT s.is_suspended;

-- Published reviews with a shortened reviewer name ("Aisha M.")
CREATE OR REPLACE VIEW public.public_reviews AS
SELECT
  r.id, r.stylist_id, r.rating, r.comment, r.images, r.stylist_reply, r.replied_at, r.created_at,
  r.is_published,
  CASE WHEN p.full_name IS NULL OR p.full_name = '' THEN 'Customer'
       ELSE split_part(p.full_name, ' ', 1) ||
            CASE WHEN position(' ' IN trim(p.full_name)) > 0
                 THEN ' ' || upper(left(split_part(trim(p.full_name), ' ', 2), 1)) || '.' ELSE '' END
  END AS reviewer_name,
  p.avatar_url AS reviewer_avatar,
  (SELECT business_name FROM stylists s WHERE s.id = r.stylist_id) AS stylist_name
FROM reviews r
JOIN profiles p ON p.id = r.customer_id
WHERE r.is_published
  AND r.stylist_id IN (SELECT id FROM stylists WHERE is_verified AND is_active AND NOT is_suspended);

-- Names/photos of people you deal with (stylists, your customers, chat partners)
CREATE OR REPLACE VIEW public.public_profiles AS
SELECT p.id, p.full_name, p.avatar_url, p.role
FROM profiles p
WHERE p.id = auth.uid()
   OR public.is_admin()
   OR EXISTS (SELECT 1 FROM stylists s WHERE s.user_id = p.id AND s.is_verified AND s.is_active AND NOT s.is_suspended)
   OR EXISTS (SELECT 1 FROM bookings b JOIN stylists s ON s.id = b.stylist_id
              WHERE (b.customer_id = p.id AND s.user_id = auth.uid()) OR (s.user_id = p.id AND b.customer_id = auth.uid()))
   OR EXISTS (SELECT 1 FROM conversations c
              WHERE (c.participant1_id = p.id AND c.participant2_id = auth.uid())
                 OR (c.participant2_id = p.id AND c.participant1_id = auth.uid()));

GRANT SELECT ON public.public_stylists, public.public_reviews TO anon, authenticated;
GRANT SELECT ON public.public_profiles TO authenticated;

-- ───────────────────────────── RPC functions ─────────────────────────────
-- Times already taken for a stylist (so the booking page can grey them out)
CREATE OR REPLACE FUNCTION public.get_stylist_busy(p_stylist uuid, p_from date, p_to date)
RETURNS TABLE (booking_date date, booking_time time, duration_minutes integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT b.booking_date, b.booking_time, b.duration_minutes
  FROM bookings b
  WHERE b.stylist_id = p_stylist AND b.booking_date BETWEEN p_from AND p_to
    AND b.status IN ('pending', 'confirmed', 'in_progress')
$$;

-- Headline numbers for the home page
CREATE OR REPLACE FUNCTION public.public_stats()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'stylists', (SELECT count(*) FROM stylists WHERE is_verified AND is_active AND NOT is_suspended),
    'bookings', (SELECT count(*) FROM bookings WHERE status = 'completed'),
    'reviews',  (SELECT count(*) FROM reviews WHERE is_published),
    'avg_rating', COALESCE((SELECT round(avg(rating)::numeric, 1) FROM reviews WHERE is_published), 0)
  )
$$;

-- Start (or find) a chat with another person
CREATE OR REPLACE FUNCTION public.start_conversation(p_other uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a uuid; b uuid; cid uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  IF p_other IS NULL OR p_other = auth.uid() THEN RAISE EXCEPTION 'Invalid recipient'; END IF;
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = p_other) THEN RAISE EXCEPTION 'Recipient not found'; END IF;
  a := LEAST(auth.uid(), p_other); b := GREATEST(auth.uid(), p_other);
  INSERT INTO conversations (participant1_id, participant2_id) VALUES (a, b)
  ON CONFLICT (participant1_id, participant2_id) DO NOTHING;
  SELECT id INTO cid FROM conversations WHERE participant1_id = a AND participant2_id = b;
  RETURN cid;
END $$;

CREATE OR REPLACE FUNCTION public.mark_conversation_read(p_conversation uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE messages SET is_read = true
  WHERE conversation_id = p_conversation AND sender_id <> auth.uid() AND is_read = false
    AND conversation_id IN (SELECT id FROM conversations WHERE participant1_id = auth.uid() OR participant2_id = auth.uid())
$$;

CREATE OR REPLACE FUNCTION public.reply_to_review(p_review uuid, p_reply text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF char_length(trim(COALESCE(p_reply, ''))) = 0 OR char_length(p_reply) > 1000 THEN
    RAISE EXCEPTION 'Reply must be 1-1000 characters';
  END IF;
  UPDATE reviews SET stylist_reply = trim(p_reply), replied_at = now()
  WHERE id = p_review AND stylist_id = public.my_stylist_id();
  IF NOT FOUND THEN RAISE EXCEPTION 'Review not found'; END IF;
END $$;

-- Stylist balance: completed earnings minus money already paid out or requested
CREATE OR REPLACE FUNCTION public.stylist_balance()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE sid uuid := public.my_stylist_id(); earned numeric; paid numeric; pending numeric;
BEGIN
  IF sid IS NULL THEN RETURN jsonb_build_object('earned', 0, 'paid_out', 0, 'pending_withdrawals', 0, 'available', 0); END IF;
  SELECT COALESCE(sum(stylist_earnings), 0) INTO earned FROM bookings WHERE stylist_id = sid AND status = 'completed';
  SELECT COALESCE(sum(amount), 0) INTO paid FROM payments WHERE user_id = auth.uid() AND type = 'withdrawal' AND status = 'completed';
  SELECT COALESCE(sum(amount), 0) INTO pending FROM payments WHERE user_id = auth.uid() AND type = 'withdrawal' AND status = 'pending';
  RETURN jsonb_build_object('earned', earned, 'paid_out', paid, 'pending_withdrawals', pending,
                            'available', earned - paid - pending);
END $$;

CREATE OR REPLACE FUNCTION public.request_withdrawal(p_amount numeric)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE sid uuid := public.my_stylist_id(); acct stylist_payout_accounts%ROWTYPE; avail numeric; pid uuid;
BEGIN
  IF sid IS NULL THEN RAISE EXCEPTION 'Only stylists can withdraw'; END IF;
  IF p_amount IS NULL OR p_amount < 1000 THEN RAISE EXCEPTION 'The minimum withdrawal is ₦1,000'; END IF;
  SELECT * INTO acct FROM stylist_payout_accounts WHERE stylist_id = sid;
  IF NOT FOUND THEN RAISE EXCEPTION 'Add your bank account first'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('withdraw:' || auth.uid()::text));
  avail := (public.stylist_balance()->>'available')::numeric;
  IF p_amount > avail THEN RAISE EXCEPTION 'You can withdraw up to ₦% right now', trim(to_char(avail, 'FM999,999,999,990')); END IF;
  INSERT INTO payments (user_id, amount, currency, type, status, gateway, reference, metadata)
  VALUES (auth.uid(), p_amount, 'NGN', 'withdrawal', 'pending', 'manual',
          'WD-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 16)),
          jsonb_build_object('bank_name', acct.bank_name, 'account_number', acct.account_number, 'account_name', acct.account_name))
  RETURNING id INTO pid;
  INSERT INTO notifications (user_id, type, title, message, data)
  SELECT p.id, 'payout', 'New withdrawal request', 'A stylist requested a withdrawal of ₦' || trim(to_char(p_amount, 'FM999,999,999,990')) || '.', jsonb_build_object('payment_id', pid)
  FROM profiles p WHERE p.role = 'admin';
  RETURN pid;
END $$;

-- Admin marks a withdrawal as paid (after sending the money) or rejects it
CREATE OR REPLACE FUNCTION public.admin_resolve_withdrawal(p_payment uuid, p_paid boolean, p_note text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE pay payments%ROWTYPE;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Admins only'; END IF;
  SELECT * INTO pay FROM payments WHERE id = p_payment AND type = 'withdrawal' FOR UPDATE;
  IF NOT FOUND OR pay.status <> 'pending' THEN RAISE EXCEPTION 'Withdrawal not found or already handled'; END IF;
  UPDATE payments
     SET status = CASE WHEN p_paid THEN 'completed' ELSE 'failed' END,
         paid_at = CASE WHEN p_paid THEN now() ELSE NULL END,
         updated_at = now(),
         metadata = metadata || jsonb_build_object('admin_note', p_note, 'resolved_by', auth.uid())
   WHERE id = p_payment;
  INSERT INTO notifications (user_id, type, title, message, data)
  VALUES (pay.user_id, 'payout',
          CASE WHEN p_paid THEN 'Withdrawal paid' ELSE 'Withdrawal declined' END,
          CASE WHEN p_paid THEN 'Your withdrawal of ₦' || trim(to_char(pay.amount, 'FM999,999,999,990')) || ' has been sent to your bank account.'
               ELSE 'Your withdrawal was declined and the money is back in your balance.' || COALESCE(' Note: ' || p_note, '') END,
          jsonb_build_object('payment_id', p_payment));
END $$;

-- Turns a confirmed payment into a booking. Only the server (service role) may call it.
-- Returns: created | exists | slot_taken | not_paid | not_found | no_booking
CREATE OR REPLACE FUNCTION public.create_booking_from_payment(p_reference text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE pay payments%ROWTYPE; b jsonb; sid uuid; new_id uuid; start_ts timestamp; dur integer;
BEGIN
  SELECT * INTO pay FROM payments WHERE reference = p_reference FOR UPDATE;
  IF NOT FOUND THEN RETURN 'not_found'; END IF;
  IF pay.status <> 'completed' THEN RETURN 'not_paid'; END IF;
  IF pay.booking_id IS NOT NULL THEN RETURN 'exists'; END IF;
  b := pay.metadata->'booking';
  IF b IS NULL THEN RETURN 'no_booking'; END IF;

  sid := (b->>'stylist_id')::uuid;
  dur := (b->>'duration_minutes')::int;
  start_ts := ((b->>'date') || ' ' || (b->>'time'))::timestamp;

  PERFORM pg_advisory_xact_lock(hashtext('slot:' || sid::text));
  IF EXISTS (
    SELECT 1 FROM bookings x
    WHERE x.stylist_id = sid AND x.status IN ('pending', 'confirmed', 'in_progress')
      AND (x.booking_date + x.booking_time) < start_ts + make_interval(mins => dur)
      AND (x.booking_date + x.booking_time) + make_interval(mins => x.duration_minutes) > start_ts
  ) THEN
    RETURN 'slot_taken';
  END IF;

  INSERT INTO bookings (customer_id, stylist_id, service_id, service_name, booking_date, booking_time,
                        duration_minutes, service_type, amount, platform_fee, stylist_earnings,
                        service_address, notes, status, payment_reference)
  VALUES (pay.user_id, sid, NULLIF(b->>'service_id', '')::uuid, b->>'service_name',
          (b->>'date')::date, (b->>'time')::time, dur, b->>'service_type',
          (b->>'subtotal')::numeric, (b->>'platform_fee')::numeric, (b->>'subtotal')::numeric,
          b->>'address', b->>'notes', 'pending', p_reference)
  RETURNING id INTO new_id;

  UPDATE payments SET booking_id = new_id, updated_at = now() WHERE id = pay.id;
  RETURN 'created';
END $$;

REVOKE ALL ON FUNCTION public.create_booking_from_payment(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_booking_from_payment(text) TO service_role;

GRANT EXECUTE ON FUNCTION public.get_stylist_busy(uuid, date, date) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.public_stats() TO anon, authenticated;

-- ───────────────────────────── triggers ─────────────────────────────
CREATE OR REPLACE FUNCTION public.touch_conversation()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE conversations SET last_message_at = NEW.created_at WHERE id = NEW.conversation_id;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS on_message_created ON messages;
CREATE TRIGGER on_message_created AFTER INSERT ON messages FOR EACH ROW EXECUTE FUNCTION public.touch_conversation();

CREATE OR REPLACE FUNCTION public.refresh_stylist_rating()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE sid uuid := COALESCE(NEW.stylist_id, OLD.stylist_id);
BEGIN
  UPDATE stylists SET
    rating_avg = COALESCE((SELECT round(avg(rating)::numeric, 2) FROM reviews WHERE stylist_id = sid AND is_published), 0),
    rating_count = (SELECT count(*) FROM reviews WHERE stylist_id = sid AND is_published)
  WHERE id = sid;
  RETURN COALESCE(NEW, OLD);
END $$;
DROP TRIGGER IF EXISTS on_review_change ON reviews;
CREATE TRIGGER on_review_change AFTER INSERT OR UPDATE OF rating, is_published OR DELETE ON reviews
  FOR EACH ROW EXECUTE FUNCTION public.refresh_stylist_rating();

CREATE OR REPLACE FUNCTION public.notify_booking_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s_user uuid; label text;
BEGIN
  SELECT user_id INTO s_user FROM stylists WHERE id = NEW.stylist_id;
  label := COALESCE(NEW.service_name, 'Booking') || ' on ' || to_char(NEW.booking_date, 'DD Mon YYYY') || ' at ' || to_char(NEW.booking_time, 'HH12:MI AM');
  IF TG_OP = 'INSERT' THEN
    INSERT INTO notifications (user_id, type, title, message, data) VALUES
      (s_user, 'booking', 'New booking request', label || '. Please confirm or decline.', jsonb_build_object('booking_id', NEW.id)),
      (NEW.customer_id, 'booking', 'Booking received', 'Payment received for ' || label || '. Waiting for the stylist to confirm.', jsonb_build_object('booking_id', NEW.id));
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status = 'confirmed' THEN
      INSERT INTO notifications (user_id, type, title, message, data)
      VALUES (NEW.customer_id, 'booking', 'Booking confirmed', label || ' is confirmed.', jsonb_build_object('booking_id', NEW.id));
    ELSIF NEW.status = 'completed' THEN
      INSERT INTO notifications (user_id, type, title, message, data)
      VALUES (NEW.customer_id, 'booking', 'Service completed', 'How was ' || label || '? Leave a review.', jsonb_build_object('booking_id', NEW.id));
    ELSIF NEW.status = 'cancelled' THEN
      INSERT INTO notifications (user_id, type, title, message, data) VALUES
        (NEW.customer_id, 'booking', 'Booking cancelled', label || ' was cancelled.' || COALESCE(' Reason: ' || NEW.cancel_reason, ''), jsonb_build_object('booking_id', NEW.id)),
        (s_user, 'booking', 'Booking cancelled', label || ' was cancelled.', jsonb_build_object('booking_id', NEW.id));
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS on_booking_change ON bookings;
CREATE TRIGGER on_booking_change AFTER INSERT OR UPDATE OF status ON bookings
  FOR EACH ROW EXECUTE FUNCTION public.notify_booking_change();

CREATE OR REPLACE FUNCTION public.notify_new_review()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO notifications (user_id, type, title, message, data)
  SELECT s.user_id, 'review', 'New review', 'You received a ' || NEW.rating || '-star review.', jsonb_build_object('review_id', NEW.id)
  FROM stylists s WHERE s.id = NEW.stylist_id;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS on_review_created ON reviews;
CREATE TRIGGER on_review_created AFTER INSERT ON reviews FOR EACH ROW EXECUTE FUNCTION public.notify_new_review();

CREATE OR REPLACE FUNCTION public.notify_stylist_approval()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.is_verified AND NOT OLD.is_verified THEN
    NEW.approved_at := COALESCE(NEW.approved_at, now());
    INSERT INTO notifications (user_id, type, title, message)
    VALUES (NEW.user_id, 'account', 'You are approved!', 'Your stylist profile is live. Customers can now find and book you.');
  END IF;
  RETURN NEW;
END $$;
-- named z_* so it fires after protect_stylist_fields (triggers run alphabetically)
DROP TRIGGER IF EXISTS on_stylist_approved ON stylists;
DROP TRIGGER IF EXISTS z_on_stylist_approved ON stylists;
CREATE TRIGGER z_on_stylist_approved BEFORE UPDATE OF is_verified ON stylists
  FOR EACH ROW EXECUTE FUNCTION public.notify_stylist_approval();

DROP TRIGGER IF EXISTS update_support_updated_at ON support_tickets;
CREATE TRIGGER update_support_updated_at BEFORE UPDATE ON support_tickets
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ───────────────────────────── storage (photos) ─────────────────────────────
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('avatars', 'avatars', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('portfolio', 'portfolio', true, 8388608, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "photos_public_read" ON storage.objects;
CREATE POLICY "photos_public_read" ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id IN ('avatars', 'portfolio'));
DROP POLICY IF EXISTS "photos_owner_insert" ON storage.objects;
CREATE POLICY "photos_owner_insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id IN ('avatars', 'portfolio') AND (storage.foldername(name))[1] = auth.uid()::text);
DROP POLICY IF EXISTS "photos_owner_update" ON storage.objects;
CREATE POLICY "photos_owner_update" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id IN ('avatars', 'portfolio') AND (storage.foldername(name))[1] = auth.uid()::text);
DROP POLICY IF EXISTS "photos_owner_delete" ON storage.objects;
CREATE POLICY "photos_owner_delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id IN ('avatars', 'portfolio') AND (storage.foldername(name))[1] = auth.uid()::text);

-- ───────────────────────────── live updates ─────────────────────────────
DO $$
DECLARE t text;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH t IN ARRAY ARRAY['messages', 'notifications', 'bookings', 'conversations', 'payments'] LOOP
      BEGIN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
      EXCEPTION WHEN duplicate_object THEN NULL;
      END;
    END LOOP;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_payments_type_status ON payments (type, status);
CREATE INDEX IF NOT EXISTS idx_conversations_p1 ON conversations (participant1_id);
CREATE INDEX IF NOT EXISTS idx_conversations_p2 ON conversations (participant2_id);
