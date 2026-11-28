/*
  # Create a profile (with the chosen role) at sign-up

  Before this, nothing created a row in `profiles` when someone registered, so the
  app could not know whether the person was a customer or a stylist.

  - handle_new_user(): runs when a user is created in auth.users and copies the
    name, phone and role from the sign-up form. Only 'customer' or 'stylist' can be
    chosen from the form; 'admin' can never be picked this way.
  - protect_profile_role(): stops signed-in users from changing their own role
    (otherwise anyone could make themselves an admin). Changes made from the
    Supabase SQL Editor / service role still work.
  - Backfills a profile for accounts that already exist.
*/

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, phone, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    NULLIF(NEW.raw_user_meta_data->>'full_name', ''),
    NULLIF(NEW.raw_user_meta_data->>'phone', ''),
    CASE WHEN NEW.raw_user_meta_data->>'role' = 'stylist' THEN 'stylist' ELSE 'customer' END
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.protect_profile_role()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role AND auth.uid() IS NOT NULL THEN
    NEW.role := OLD.role;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_profile_role ON public.profiles;
CREATE TRIGGER protect_profile_role
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_role();

-- Accounts created before this migration
INSERT INTO public.profiles (id, email, full_name, phone, role)
SELECT
  u.id,
  COALESCE(u.email, ''),
  NULLIF(u.raw_user_meta_data->>'full_name', ''),
  NULLIF(u.raw_user_meta_data->>'phone', ''),
  CASE WHEN u.raw_user_meta_data->>'role' = 'stylist' THEN 'stylist' ELSE 'customer' END
FROM auth.users u
WHERE NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = u.id);
