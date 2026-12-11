-- Campus Eats Real Ordering Platform Migration
-- Tables: canteens, canteen_owners, menu_categories, menu_items, orders, order_items
-- Storage: canteen-images
-- RPCs: place_canteen_order, canteen_update_order_status, is_canteen_owner

-- 1. Ensure profiles.role allows 'canteen_owner' if a role CHECK constraint exists
DO $$
DECLARE
  constraint_name text;
BEGIN
  SELECT con.conname
  INTO constraint_name
  FROM pg_constraint con
  JOIN pg_class rel ON rel.oid = con.conrelid
  JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
  WHERE nsp.nspname = 'public'
    AND rel.relname = 'profiles'
    AND con.contype = 'c'
    AND pg_get_constraintdef(con.oid) ILIKE '%role%';

  IF constraint_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.profiles DROP CONSTRAINT %I', constraint_name);
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_role_check
      CHECK (role IN ('student', 'admin', 'canteen_owner'));
  END IF;
END $$;

-- Fallback is_admin() if not already present in the database
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles AS p
    WHERE p.id = (SELECT auth.uid())
      AND p.role = 'admin'
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- 2. Canteens
CREATE TABLE IF NOT EXISTS public.canteens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 80),
  description text NOT NULL DEFAULT '',
  image_url text NOT NULL DEFAULT '',
  is_open boolean NOT NULL DEFAULT true,
  is_active boolean NOT NULL DEFAULT true,
  preparation_time text NOT NULL DEFAULT '15–20 min',
  owner_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS student_email text NOT NULL DEFAULT '';

-- 3. Canteen Owners (maps auth user to assigned canteen and active state)
CREATE TABLE IF NOT EXISTS public.canteen_owners (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  canteen_id uuid UNIQUE REFERENCES public.canteens(id) ON DELETE SET NULL,
  email text NOT NULL,
  full_name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS student_email text NOT NULL DEFAULT '';

-- 4. Menu Categories (per canteen)
CREATE TABLE IF NOT EXISTS public.menu_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  canteen_id uuid NOT NULL REFERENCES public.canteens(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 40),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (canteen_id, name)
);

-- 5. Menu Items
CREATE TABLE IF NOT EXISTS public.menu_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  canteen_id uuid NOT NULL REFERENCES public.canteens(id) ON DELETE CASCADE,
  category_id uuid REFERENCES public.menu_categories(id) ON DELETE SET NULL,
  category_name text NOT NULL CHECK (char_length(btrim(category_name)) BETWEEN 2 AND 40),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 100),
  description text NOT NULL DEFAULT '',
  price numeric(10, 2) NOT NULL CHECK (price > 0 AND price <= 50000),
  image_url text NOT NULL DEFAULT '',
  is_available boolean NOT NULL DEFAULT true,
  preparation_time text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS student_email text NOT NULL DEFAULT '';

-- 6. Orders
CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  canteen_id uuid NOT NULL REFERENCES public.canteens(id) ON DELETE RESTRICT,
  student_name text NOT NULL CHECK (char_length(btrim(student_name)) BETWEEN 2 AND 80),
  student_email text NOT NULL DEFAULT '',
  student_phone text NOT NULL DEFAULT '',
  pickup_note text NOT NULL DEFAULT '',
  total_amount numeric(10, 2) NOT NULL CHECK (total_amount > 0),
  order_status text NOT NULL DEFAULT 'pending'
    CHECK (order_status IN ('pending', 'accepted', 'preparing', 'ready', 'completed', 'rejected', 'uncollected')),
  payment_status text NOT NULL DEFAULT 'pending'
    CHECK (payment_status IN ('pending', 'paid')),
  payment_method text NOT NULL DEFAULT 'pay_at_shop'
    CHECK (payment_method IN ('pay_at_shop')),
  pickup_token text NOT NULL,
  rejection_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS student_email text NOT NULL DEFAULT '';

-- 7. Order Items (immutable snapshot of item name & price at order time)
CREATE TABLE IF NOT EXISTS public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  menu_item_id uuid REFERENCES public.menu_items(id) ON DELETE SET NULL,
  item_name text NOT NULL,
  item_price numeric(10, 2) NOT NULL CHECK (item_price > 0),
  quantity integer NOT NULL CHECK (quantity > 0 AND quantity <= 50),
  subtotal numeric(10, 2) NOT NULL CHECK (subtotal > 0)
);

-- Indexes
CREATE INDEX IF NOT EXISTS canteens_owner_id_idx ON public.canteens (owner_id);
CREATE INDEX IF NOT EXISTS menu_categories_canteen_idx ON public.menu_categories (canteen_id, sort_order);
CREATE INDEX IF NOT EXISTS menu_items_canteen_idx ON public.menu_items (canteen_id, is_available);
CREATE INDEX IF NOT EXISTS orders_student_created_idx ON public.orders (student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS orders_canteen_status_idx ON public.orders (canteen_id, order_status, created_at DESC);
CREATE INDEX IF NOT EXISTS order_items_order_id_idx ON public.order_items (order_id);

-- Updated-at trigger helper
CREATE OR REPLACE FUNCTION public.set_campus_eats_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS canteens_updated_at_trigger ON public.canteens;
CREATE TRIGGER canteens_updated_at_trigger
BEFORE UPDATE ON public.canteens
FOR EACH ROW EXECUTE FUNCTION public.set_campus_eats_updated_at();

DROP TRIGGER IF EXISTS canteen_owners_updated_at_trigger ON public.canteen_owners;
CREATE TRIGGER canteen_owners_updated_at_trigger
BEFORE UPDATE ON public.canteen_owners
FOR EACH ROW EXECUTE FUNCTION public.set_campus_eats_updated_at();

DROP TRIGGER IF EXISTS menu_items_updated_at_trigger ON public.menu_items;
CREATE TRIGGER menu_items_updated_at_trigger
BEFORE UPDATE ON public.menu_items
FOR EACH ROW EXECUTE FUNCTION public.set_campus_eats_updated_at();

DROP TRIGGER IF EXISTS orders_updated_at_trigger ON public.orders;
CREATE TRIGGER orders_updated_at_trigger
BEFORE UPDATE ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.set_campus_eats_updated_at();

-- Prevent shopkeepers from changing owner_id or is_active on their canteen
CREATE OR REPLACE FUNCTION public.guard_canteen_admin_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT (SELECT public.is_admin()) AND (SELECT auth.uid()) IS NOT NULL THEN
    IF NEW.owner_id IS DISTINCT FROM OLD.owner_id OR NEW.is_active IS DISTINCT FROM OLD.is_active THEN
      RAISE EXCEPTION 'Only a Super Admin can modify canteen ownership or active status.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_canteen_admin_columns_trigger ON public.canteens;
CREATE TRIGGER guard_canteen_admin_columns_trigger
BEFORE UPDATE ON public.canteens
FOR EACH ROW EXECUTE FUNCTION public.guard_canteen_admin_columns();

-- Active canteen owner check
CREATE OR REPLACE FUNCTION public.is_canteen_owner(target_canteen_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.canteens AS c
    JOIN public.canteen_owners AS co ON co.user_id = (SELECT auth.uid())
    JOIN public.profiles AS p ON p.id = co.user_id
    WHERE c.id = target_canteen_id
      AND c.is_active = true
      AND (c.owner_id = co.user_id OR co.canteen_id = c.id)
      AND co.is_active = true
      AND p.role = 'canteen_owner'
  );
$$;

REVOKE ALL ON FUNCTION public.is_canteen_owner(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_canteen_owner(uuid) TO authenticated;

-- 8. Row-Level Security
ALTER TABLE public.canteens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.canteen_owners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.canteens FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.canteens TO authenticated;

REVOKE ALL ON public.canteen_owners FROM anon, authenticated;
GRANT SELECT ON public.canteen_owners TO authenticated;

REVOKE ALL ON public.menu_categories FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.menu_categories TO authenticated;

REVOKE ALL ON public.menu_items FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.menu_items TO authenticated;

REVOKE ALL ON public.orders FROM anon, authenticated;
GRANT SELECT ON public.orders TO authenticated;

REVOKE ALL ON public.order_items FROM anon, authenticated;
GRANT SELECT ON public.order_items TO authenticated;

-- Canteens policies
DROP POLICY IF EXISTS canteens_read ON public.canteens;
CREATE POLICY canteens_read
ON public.canteens FOR SELECT TO authenticated
USING (is_active = true OR owner_id = (SELECT auth.uid()) OR (SELECT public.is_admin()));

DROP POLICY IF EXISTS canteens_admin_insert ON public.canteens;
CREATE POLICY canteens_admin_insert
ON public.canteens FOR INSERT TO authenticated
WITH CHECK ((SELECT public.is_admin()));

DROP POLICY IF EXISTS canteens_admin_or_owner_update ON public.canteens;
CREATE POLICY canteens_admin_or_owner_update
ON public.canteens FOR UPDATE TO authenticated
USING ((SELECT public.is_admin()) OR (SELECT public.is_canteen_owner(id)))
WITH CHECK ((SELECT public.is_admin()) OR (SELECT public.is_canteen_owner(id)));

DROP POLICY IF EXISTS canteens_admin_delete ON public.canteens;
CREATE POLICY canteens_admin_delete
ON public.canteens FOR DELETE TO authenticated
USING ((SELECT public.is_admin()));

-- Canteen Owners policies
DROP POLICY IF EXISTS canteen_owners_read ON public.canteen_owners;
CREATE POLICY canteen_owners_read
ON public.canteen_owners FOR SELECT TO authenticated
USING (user_id = (SELECT auth.uid()) OR (SELECT public.is_admin()));

-- Menu Categories policies
DROP POLICY IF EXISTS menu_categories_read ON public.menu_categories;
CREATE POLICY menu_categories_read
ON public.menu_categories FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.canteens AS c
    WHERE c.id = canteen_id
      AND (c.is_active = true OR (SELECT public.is_canteen_owner(c.id)) OR (SELECT public.is_admin()))
  )
);

DROP POLICY IF EXISTS menu_categories_manage ON public.menu_categories;
CREATE POLICY menu_categories_manage
ON public.menu_categories FOR ALL TO authenticated
USING ((SELECT public.is_canteen_owner(canteen_id)) OR (SELECT public.is_admin()))
WITH CHECK ((SELECT public.is_canteen_owner(canteen_id)) OR (SELECT public.is_admin()));

-- Menu Items policies
DROP POLICY IF EXISTS menu_items_read ON public.menu_items;
CREATE POLICY menu_items_read
ON public.menu_items FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.canteens AS c
    WHERE c.id = canteen_id
      AND (c.is_active = true OR (SELECT public.is_canteen_owner(c.id)) OR (SELECT public.is_admin()))
  )
);

DROP POLICY IF EXISTS menu_items_manage ON public.menu_items;
CREATE POLICY menu_items_manage
ON public.menu_items FOR ALL TO authenticated
USING ((SELECT public.is_canteen_owner(canteen_id)) OR (SELECT public.is_admin()))
WITH CHECK ((SELECT public.is_canteen_owner(canteen_id)) OR (SELECT public.is_admin()));

-- Orders policies (READ only via RLS; writes happen strictly through validated RPCs)
DROP POLICY IF EXISTS orders_read_student_or_owner ON public.orders;
CREATE POLICY orders_read_student_or_owner
ON public.orders FOR SELECT TO authenticated
USING (
  student_id = (SELECT auth.uid())
  OR (SELECT public.is_canteen_owner(canteen_id))
  OR (SELECT public.is_admin())
);

-- Order Items policies
DROP POLICY IF EXISTS order_items_read ON public.order_items;
CREATE POLICY order_items_read
ON public.order_items FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.orders AS o
    WHERE o.id = order_id
      AND (
        o.student_id = (SELECT auth.uid())
        OR (SELECT public.is_canteen_owner(o.canteen_id))
        OR (SELECT public.is_admin())
      )
  )
);

-- 9. Secure Order Placement RPC
CREATE OR REPLACE FUNCTION public.place_canteen_order(
  p_canteen_id uuid,
  p_student_name text,
  p_student_phone text,
  p_pickup_note text,
  p_items jsonb
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := (SELECT auth.uid());
  v_canteen public.canteens%ROWTYPE;
  v_profile_name text;
  v_auth_email text;
  v_clean_name text;
  v_clean_email text;
  v_clean_phone text := btrim(coalesce(p_student_phone, ''));
  v_clean_note text := btrim(coalesce(p_pickup_note, ''));
  v_total numeric(10, 2) := 0;
  v_token text;
  v_order public.orders%ROWTYPE;
  v_item_row record;
  v_menu_item public.menu_items%ROWTYPE;
  v_qty integer;
  v_subtotal numeric(10, 2);
  v_item_count integer := 0;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Please sign in to place an order.';
  END IF;

  SELECT p.full_name INTO v_profile_name
  FROM public.profiles AS p
  WHERE p.id = v_user_id;

  SELECT u.email INTO v_auth_email
  FROM auth.users AS u
  WHERE u.id = v_user_id;

  v_clean_email := btrim(coalesce(v_auth_email, ''));
  v_clean_name := coalesce(
    nullif(btrim(coalesce(v_profile_name, '')), ''),
    nullif(btrim(coalesce(p_student_name, '')), ''),
    nullif(split_part(v_clean_email, '@', 1), ''),
    'Student'
  );

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Your cart is empty.';
  END IF;

  SELECT * INTO v_canteen
  FROM public.canteens
  WHERE id = p_canteen_id
  FOR SHARE;

  IF NOT FOUND OR v_canteen.is_active = false THEN
    RAISE EXCEPTION 'This canteen is currently unavailable.';
  END IF;

  IF v_canteen.is_open = false THEN
    RAISE EXCEPTION '% is currently closed. Checkout is disabled until it opens.', v_canteen.name;
  END IF;

  -- Aggregate quantities by menu_item_id and validate against live database prices & availability
  FOR v_item_row IN
    SELECT
      (entry->>'menu_item_id')::uuid AS menu_item_id,
      sum((entry->>'quantity')::integer)::integer AS qty
    FROM jsonb_array_elements(p_items) AS entry
    GROUP BY (entry->>'menu_item_id')::uuid
  LOOP
    v_qty := v_item_row.qty;
    IF v_qty IS NULL OR v_qty < 1 OR v_qty > 50 THEN
      RAISE EXCEPTION 'Invalid item quantity requested.';
    END IF;

    SELECT * INTO v_menu_item
    FROM public.menu_items
    WHERE id = v_item_row.menu_item_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'One or more items in your cart are no longer on the menu.';
    END IF;

    IF v_menu_item.canteen_id <> p_canteen_id THEN
      RAISE EXCEPTION 'All items in one order must belong to the same canteen.';
    END IF;

    IF v_menu_item.is_available = false THEN
      RAISE EXCEPTION '"%" is marked Sold Out. Please remove it from your cart.', v_menu_item.name;
    END IF;

    v_subtotal := round(v_menu_item.price * v_qty, 2);
    v_total := v_total + v_subtotal;
    v_item_count := v_item_count + 1;
  END LOOP;

  IF v_item_count = 0 OR v_total <= 0 THEN
    RAISE EXCEPTION 'Your cart has no valid items.';
  END IF;

  -- Generate 6-digit pickup token
  v_token := lpad((floor(random() * 900000) + 100000)::bigint::text, 6, '0');

  INSERT INTO public.orders (
    student_id,
    canteen_id,
    student_name,
    student_email,
    student_phone,
    pickup_note,
    total_amount,
    order_status,
    payment_status,
    payment_method,
    pickup_token
  )
  VALUES (
    v_user_id,
    p_canteen_id,
    v_clean_name,
    v_clean_email,
    v_clean_phone,
    v_clean_note,
    v_total,
    'pending',
    'pending',
    'pay_at_shop',
    v_token
  )
  RETURNING * INTO v_order;

  -- Save immutable item snapshots
  FOR v_item_row IN
    SELECT
      (entry->>'menu_item_id')::uuid AS menu_item_id,
      sum((entry->>'quantity')::integer)::integer AS qty
    FROM jsonb_array_elements(p_items) AS entry
    GROUP BY (entry->>'menu_item_id')::uuid
  LOOP
    SELECT * INTO v_menu_item
    FROM public.menu_items
    WHERE id = v_item_row.menu_item_id;

    v_subtotal := round(v_menu_item.price * v_item_row.qty, 2);

    INSERT INTO public.order_items (
      order_id,
      menu_item_id,
      item_name,
      item_price,
      quantity,
      subtotal
    )
    VALUES (
      v_order.id,
      v_menu_item.id,
      v_menu_item.name,
      v_menu_item.price,
      v_item_row.qty,
      v_subtotal
    );
  END LOOP;

  RETURN v_order;
END;
$$;

REVOKE ALL ON FUNCTION public.place_canteen_order(uuid, text, text, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.place_canteen_order(uuid, text, text, text, jsonb) TO authenticated;

-- 10. Secure Shopkeeper Order Status Update RPC
CREATE OR REPLACE FUNCTION public.canteen_update_order_status(
  p_order_id uuid,
  p_action text,
  p_pickup_token text DEFAULT NULL,
  p_payment_confirmed boolean DEFAULT false,
  p_rejection_reason text DEFAULT NULL
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_updated public.orders%ROWTYPE;
BEGIN
  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found.';
  END IF;

  IF NOT (SELECT public.is_canteen_owner(v_order.canteen_id)) AND NOT (SELECT public.is_admin()) THEN
    RAISE EXCEPTION 'Only an active owner of this canteen can update its orders.';
  END IF;

  CASE p_action
    WHEN 'accept' THEN
      IF v_order.order_status <> 'pending' THEN
        RAISE EXCEPTION 'Only pending orders can be accepted.';
      END IF;
      UPDATE public.orders SET order_status = 'accepted' WHERE id = p_order_id RETURNING * INTO v_updated;

    WHEN 'reject' THEN
      IF v_order.order_status NOT IN ('pending', 'accepted') THEN
        RAISE EXCEPTION 'Only pending or accepted orders can be rejected.';
      END IF;
      UPDATE public.orders
      SET order_status = 'rejected',
          rejection_reason = nullif(btrim(coalesce(p_rejection_reason, '')), '')
      WHERE id = p_order_id
      RETURNING * INTO v_updated;

    WHEN 'preparing' THEN
      IF v_order.order_status NOT IN ('pending', 'accepted') THEN
        RAISE EXCEPTION 'Order must be pending or accepted before marking Preparing.';
      END IF;
      UPDATE public.orders SET order_status = 'preparing' WHERE id = p_order_id RETURNING * INTO v_updated;

    WHEN 'ready' THEN
      IF v_order.order_status NOT IN ('accepted', 'preparing') THEN
        RAISE EXCEPTION 'Order must be accepted or preparing before marking Ready.';
      END IF;
      UPDATE public.orders SET order_status = 'ready' WHERE id = p_order_id RETURNING * INTO v_updated;

    WHEN 'confirm_payment' THEN
      IF v_order.order_status IN ('rejected', 'uncollected') THEN
        RAISE EXCEPTION 'Cannot confirm payment for a rejected or uncollected order.';
      END IF;
      UPDATE public.orders SET payment_status = 'paid' WHERE id = p_order_id RETURNING * INTO v_updated;

    WHEN 'uncollected' THEN
      IF v_order.order_status <> 'ready' THEN
        RAISE EXCEPTION 'Only ready orders can be marked uncollected.';
      END IF;
      UPDATE public.orders SET order_status = 'uncollected' WHERE id = p_order_id RETURNING * INTO v_updated;

    WHEN 'complete' THEN
      IF v_order.order_status <> 'ready' THEN
        RAISE EXCEPTION 'Order must be Ready before completing pickup.';
      END IF;
      IF upper(btrim(coalesce(p_pickup_token, ''))) <> upper(v_order.pickup_token) THEN
        RAISE EXCEPTION 'Invalid pickup token. Ask the student for their 6-digit token.';
      END IF;
      IF NOT (p_payment_confirmed OR v_order.payment_status = 'paid') THEN
        RAISE EXCEPTION 'Confirm cash or UPI payment received at the counter before completing.';
      END IF;
      UPDATE public.orders
      SET order_status = 'completed',
          payment_status = 'paid'
      WHERE id = p_order_id
      RETURNING * INTO v_updated;

    ELSE
      RAISE EXCEPTION 'Unsupported order action: %', p_action;
  END CASE;

  RETURN v_updated;
END;
$$;

REVOKE ALL ON FUNCTION public.canteen_update_order_status(uuid, text, text, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.canteen_update_order_status(uuid, text, text, boolean, text) TO authenticated;

-- 11. Storage bucket & policies for canteen/menu images
INSERT INTO storage.buckets (id, name, public)
VALUES ('canteen-images', 'canteen-images', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS canteen_images_public_read ON storage.objects;
CREATE POLICY canteen_images_public_read
ON storage.objects FOR SELECT TO public
USING (bucket_id = 'canteen-images');

DROP POLICY IF EXISTS canteen_images_owner_insert ON storage.objects;
CREATE POLICY canteen_images_owner_insert
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'canteen-images'
  AND (
    (SELECT public.is_admin())
    OR (
      (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
      AND (SELECT public.is_canteen_owner(((storage.foldername(name))[1])::uuid))
    )
  )
);

DROP POLICY IF EXISTS canteen_images_owner_update ON storage.objects;
CREATE POLICY canteen_images_owner_update
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'canteen-images'
  AND (
    (SELECT public.is_admin())
    OR (
      (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
      AND (SELECT public.is_canteen_owner(((storage.foldername(name))[1])::uuid))
    )
  )
);

DROP POLICY IF EXISTS canteen_images_owner_delete ON storage.objects;
CREATE POLICY canteen_images_owner_delete
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'canteen-images'
  AND (
    (SELECT public.is_admin())
    OR (
      (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
      AND (SELECT public.is_canteen_owner(((storage.foldername(name))[1])::uuid))
    )
  )
);

-- 12. Enable Supabase Realtime for live menu and order synchronization
ALTER TABLE public.canteens REPLICA IDENTITY FULL;
ALTER TABLE public.menu_categories REPLICA IDENTITY FULL;
ALTER TABLE public.menu_items REPLICA IDENTITY FULL;
ALTER TABLE public.orders REPLICA IDENTITY FULL;

DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['canteens', 'menu_categories', 'menu_items', 'orders', 'order_items']
  LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
    END IF;
  END LOOP;
END $$;

-- 13. Seed initial Campus Eats canteens & menu items ONLY if canteens table is empty
DO $$
DECLARE
  c_central uuid;
  c_green uuid;
  c_bites uuid;
  c_noodle uuid;
  c_sweet uuid;
  cat_snacks uuid;
  cat_meals uuid;
  cat_bev uuid;
  cat_fast uuid;
  cat_des uuid;
BEGIN
  IF EXISTS (SELECT 1 FROM public.canteens LIMIT 1) THEN
    RETURN;
  END IF;

  INSERT INTO public.canteens (name, description, image_url, is_open, preparation_time)
  VALUES ('Central Cafe', 'All-day coffee, toasts, and quick bites', 'https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=800&q=80', true, '15–20 min')
  RETURNING id INTO c_central;

  INSERT INTO public.canteens (name, description, image_url, is_open, preparation_time)
  VALUES ('Green Bowl', 'Fresh grain bowls, wraps, and smoothies', 'https://images.unsplash.com/photo-1552566626-52f8b828add9?auto=format&fit=crop&w=800&q=80', true, '10–15 min')
  RETURNING id INTO c_green;

  INSERT INTO public.canteens (name, description, image_url, is_open, preparation_time)
  VALUES ('Campus Bites', 'Burgers, crispy tenders, and thick shakes', 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=80', false, 'Opens at 4 PM')
  RETURNING id INTO c_bites;

  INSERT INTO public.canteens (name, description, image_url, is_open, preparation_time)
  VALUES ('The Noodle Hut', 'Hot ramen bowls, dumplings, and iced teas', 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=800&q=80', true, '20–25 min')
  RETURNING id INTO c_noodle;

  INSERT INTO public.canteens (name, description, image_url, is_open, preparation_time)
  VALUES ('Sweet Stop', 'Cakes, brownies, cold brews, and fruit cups', 'https://images.unsplash.com/photo-1559925393-8be0ec4767c8?auto=format&fit=crop&w=800&q=80', true, '10–15 min')
  RETURNING id INTO c_sweet;

  -- Central Cafe categories & items
  INSERT INTO public.menu_categories (canteen_id, name, sort_order) VALUES (c_central, 'Snacks', 1) RETURNING id INTO cat_snacks;
  INSERT INTO public.menu_categories (canteen_id, name, sort_order) VALUES (c_central, 'Beverages', 2) RETURNING id INTO cat_bev;
  INSERT INTO public.menu_categories (canteen_id, name, sort_order) VALUES (c_central, 'Fast Food', 3) RETURNING id INTO cat_fast;
  INSERT INTO public.menu_categories (canteen_id, name, sort_order) VALUES (c_central, 'Desserts', 4) RETURNING id INTO cat_des;

  INSERT INTO public.menu_items (canteen_id, category_id, category_name, name, description, price, image_url, preparation_time) VALUES
  (c_central, cat_snacks, 'Snacks', 'Avocado Toast', 'Crisp sourdough topped with seasoned avocado mash', 80, 'https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=800&q=80', '10 min'),
  (c_central, cat_bev, 'Beverages', 'Berry Smoothie', 'Chilled mixed berries blended with yogurt', 50, 'https://images.unsplash.com/photo-1505252585461-04db1eb84625?auto=format&fit=crop&w=800&q=80', '5–8 min'),
  (c_central, cat_fast, 'Fast Food', 'Grilled Cheese', 'Golden melted cheddar on toasted artisan bread', 70, 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=800&q=80', '10–12 min'),
  (c_central, cat_des, 'Desserts', 'Pancake Stack', 'Fluffy pancakes drizzled with warm maple syrup', 90, 'https://images.unsplash.com/photo-1528207776546-365bb710ee93?auto=format&fit=crop&w=800&q=80', '15 min');

  -- Green Bowl categories & items
  INSERT INTO public.menu_categories (canteen_id, name, sort_order) VALUES (c_green, 'Meals', 1) RETURNING id INTO cat_meals;
  INSERT INTO public.menu_categories (canteen_id, name, sort_order) VALUES (c_green, 'Beverages', 2) RETURNING id INTO cat_bev;
  INSERT INTO public.menu_categories (canteen_id, name, sort_order) VALUES (c_green, 'Snacks', 3) RETURNING id INTO cat_snacks;

  INSERT INTO public.menu_items (canteen_id, category_id, category_name, name, description, price, image_url, preparation_time) VALUES
  (c_green, cat_meals, 'Meals', 'Rainbow Grain Bowl', 'Warm quinoa, roasted veggies, greens, and tahini dressing', 120, 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=800&q=80', '12–15 min'),
  (c_green, cat_meals, 'Meals', 'Garden Veggie Wrap', 'Grilled vegetables and herb spread in a soft tortilla', 90, 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=800&q=80', '10 min'),
  (c_green, cat_bev, 'Beverages', 'Mango Lassi', 'Sweet chilled mango and creamy yogurt blend', 40, 'https://images.unsplash.com/photo-1553530666-ba11a7da3888?auto=format&fit=crop&w=800&q=80', '5 min'),
  (c_green, cat_snacks, 'Snacks', 'Hummus Snack Plate', 'Creamy hummus served with warm pita and fresh crudites', 70, 'https://images.unsplash.com/photo-1577805947697-89e18249d767?auto=format&fit=crop&w=800&q=80', '8 min');

  -- Campus Bites categories & items
  INSERT INTO public.menu_categories (canteen_id, name, sort_order) VALUES (c_bites, 'Fast Food', 1) RETURNING id INTO cat_fast;
  INSERT INTO public.menu_categories (canteen_id, name, sort_order) VALUES (c_bites, 'Snacks', 2) RETURNING id INTO cat_snacks;
  INSERT INTO public.menu_categories (canteen_id, name, sort_order) VALUES (c_bites, 'Beverages', 3) RETURNING id INTO cat_bev;

  INSERT INTO public.menu_items (canteen_id, category_id, category_name, name, description, price, image_url, preparation_time) VALUES
  (c_bites, cat_fast, 'Fast Food', 'Classic Smash Burger', 'Double-seared patty, cheddar cheese, and house sauce', 130, 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=80', '15 min'),
  (c_bites, cat_snacks, 'Snacks', 'Crispy Fries', 'Seasoned golden shoestring fries', 50, 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=800&q=80', '8 min'),
  (c_bites, cat_fast, 'Fast Food', 'Chicken Tenders', 'Crunchy spiced chicken strips with dip', 110, 'https://images.unsplash.com/photo-1562967914-608f82629710?auto=format&fit=crop&w=800&q=80', '12 min'),
  (c_bites, cat_bev, 'Beverages', 'Chocolate Milkshake', 'Thick double-chocolate shake topped with cocoa', 60, 'https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&w=800&q=80', '5–8 min');

  -- The Noodle Hut categories & items
  INSERT INTO public.menu_categories (canteen_id, name, sort_order) VALUES (c_noodle, 'Meals', 1) RETURNING id INTO cat_meals;
  INSERT INTO public.menu_categories (canteen_id, name, sort_order) VALUES (c_noodle, 'Snacks', 2) RETURNING id INTO cat_snacks;
  INSERT INTO public.menu_categories (canteen_id, name, sort_order) VALUES (c_noodle, 'Beverages', 3) RETURNING id INTO cat_bev;

  INSERT INTO public.menu_items (canteen_id, category_id, category_name, name, description, price, image_url, preparation_time) VALUES
  (c_noodle, cat_meals, 'Meals', 'Spicy Miso Ramen', 'Rich broth, spring noodles, corn, and chili oil', 140, 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=800&q=80', '18–22 min'),
  (c_noodle, cat_snacks, 'Snacks', 'Veggie Dumplings', 'Steamed pan-seared dumplings with soy dipping sauce', 80, 'https://images.unsplash.com/photo-1563245372-f21724e3856d?auto=format&fit=crop&w=800&q=80', '12 min'),
  (c_noodle, cat_meals, 'Meals', 'Sesame Noodles', 'Tossed wok noodles with roasted sesame and scallions', 110, 'https://images.unsplash.com/photo-1555126634-323283e090fa?auto=format&fit=crop&w=800&q=80', '15 min'),
  (c_noodle, cat_bev, 'Beverages', 'Iced Matcha Latte', 'Chilled ceremonial matcha over milk and ice', 80, 'https://images.unsplash.com/photo-1515823064-d6e0c04616a7?auto=format&fit=crop&w=800&q=80', '5 min');

  -- Sweet Stop categories & items
  INSERT INTO public.menu_categories (canteen_id, name, sort_order) VALUES (c_sweet, 'Desserts', 1) RETURNING id INTO cat_des;
  INSERT INTO public.menu_categories (canteen_id, name, sort_order) VALUES (c_sweet, 'Snacks', 2) RETURNING id INTO cat_snacks;
  INSERT INTO public.menu_categories (canteen_id, name, sort_order) VALUES (c_sweet, 'Beverages', 3) RETURNING id INTO cat_bev;

  INSERT INTO public.menu_items (canteen_id, category_id, category_name, name, description, price, image_url, preparation_time) VALUES
  (c_sweet, cat_des, 'Desserts', 'Strawberry Cheesecake', 'Creamy cheesecake slice glazed with strawberry compote', 70, 'https://images.unsplash.com/photo-1533134242443-d4fd215305ad?auto=format&fit=crop&w=800&q=80', '5 min'),
  (c_sweet, cat_des, 'Desserts', 'Fudge Brownie', 'Warm dark chocolate brownie square', 50, 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=800&q=80', '5 min'),
  (c_sweet, cat_snacks, 'Snacks', 'Fruit & Yogurt Cup', 'Fresh seasonal fruit layered with honey granola', 60, 'https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=800&q=80', '5 min'),
  (c_sweet, cat_bev, 'Beverages', 'Vanilla Cold Brew', 'Smooth cold brew coffee finished with sweet vanilla cream', 70, 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=800&q=80', '5 min');
END $$;
