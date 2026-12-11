import { supabase } from '@/lib/supabase';

export type OrderStatus =
  | 'pending'
  | 'accepted'
  | 'preparing'
  | 'ready'
  | 'completed'
  | 'rejected'
  | 'uncollected';

export type PaymentStatus = 'pending' | 'paid';
export type PaymentMethod = 'pay_at_shop';

export type FoodCategory = 'Snacks' | 'Meals' | 'Beverages' | 'Fast Food' | 'Desserts';

export const defaultFoodCategories: FoodCategory[] = [
  'Snacks',
  'Meals',
  'Beverages',
  'Fast Food',
  'Desserts',
];

export const CANTEEN_IMAGES_BUCKET = 'canteen-images';

export type CampusCanteen = {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  isOpen: boolean;
  isActive: boolean;
  preparationTime: string;
  ownerId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type MenuCategoryRecord = {
  id: string;
  canteenId: string;
  name: string;
  sortOrder: number;
  createdAt: string;
};

export type FoodItem = {
  id: string;
  canteenId: string;
  categoryId: string | null;
  category: string;
  name: string;
  description: string;
  price: number;
  image: string;
  isAvailable: boolean;
  preparationTime: string | null;
  createdAt: string;
  updatedAt: string;
};

export type OrderItemRecord = {
  id: string;
  orderId: string;
  menuItemId: string | null;
  itemName: string;
  itemPrice: number;
  quantity: number;
  subtotal: number;
};

export type OrderRecord = {
  id: string;
  studentId: string;
  canteenId: string;
  canteenName?: string;
  studentName: string;
  studentEmail: string;
  studentPhone: string;
  pickupNote: string;
  totalAmount: number;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  pickupToken: string;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
  items: OrderItemRecord[];
};

export type CanteenOwnerRecord = {
  userId: string;
  canteenId: string | null;
  email: string;
  fullName: string;
  isActive: boolean;
  createdAt: string;
};

type CanteenRow = {
  id: string;
  name: string;
  description: string;
  image_url: string;
  is_open: boolean;
  is_active: boolean;
  preparation_time: string;
  owner_id: string | null;
  created_at: string;
  updated_at: string;
};

type MenuCategoryRow = {
  id: string;
  canteen_id: string;
  name: string;
  sort_order: number;
  created_at: string;
};

type MenuItemRow = {
  id: string;
  canteen_id: string;
  category_id: string | null;
  category_name: string;
  name: string;
  description: string;
  price: number | string;
  image_url: string;
  is_available: boolean;
  preparation_time: string | null;
  created_at: string;
  updated_at: string;
};

type OrderItemRow = {
  id: string;
  order_id: string;
  menu_item_id: string | null;
  item_name: string;
  item_price: number | string;
  quantity: number;
  subtotal: number | string;
};

type OrderRow = {
  id: string;
  student_id: string;
  canteen_id: string;
  student_name: string;
  student_email?: string;
  student_phone: string;
  pickup_note: string;
  total_amount: number | string;
  order_status: OrderStatus;
  payment_status: PaymentStatus;
  payment_method: PaymentMethod;
  pickup_token: string;
  rejection_reason: string | null;
  created_at: string;
  updated_at: string;
  order_items?: OrderItemRow[] | null;
  canteens?: { name: string } | null;
};

type CanteenOwnerRow = {
  user_id: string;
  canteen_id: string | null;
  email: string;
  full_name: string;
  is_active: boolean;
  created_at: string;
};

function mapCanteen(row: CanteenRow): CampusCanteen {
  return {
    id: row.id,
    name: row.name,
    description: row.description ?? '',
    imageUrl: row.image_url ?? '',
    isOpen: Boolean(row.is_open),
    isActive: Boolean(row.is_active),
    preparationTime: row.preparation_time ?? '15–20 min',
    ownerId: row.owner_id ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapCategory(row: MenuCategoryRow): MenuCategoryRecord {
  return {
    id: row.id,
    canteenId: row.canteen_id,
    name: row.name,
    sortOrder: row.sort_order ?? 0,
    createdAt: row.created_at,
  };
}

function mapMenuItem(row: MenuItemRow): FoodItem {
  return {
    id: row.id,
    canteenId: row.canteen_id,
    categoryId: row.category_id ?? null,
    category: row.category_name,
    name: row.name,
    description: row.description ?? '',
    price: Number(row.price),
    image: row.image_url ?? '',
    isAvailable: Boolean(row.is_available),
    preparationTime: row.preparation_time ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapOrder(row: OrderRow): OrderRecord {
  return {
    id: row.id,
    studentId: row.student_id,
    canteenId: row.canteen_id,
    canteenName: row.canteens?.name ?? undefined,
    studentName: row.student_name,
    studentEmail: row.student_email ?? '',
    studentPhone: row.student_phone ?? '',
    pickupNote: row.pickup_note ?? '',
    totalAmount: Number(row.total_amount),
    orderStatus: row.order_status,
    paymentStatus: row.payment_status,
    paymentMethod: row.payment_method,
    pickupToken: row.pickup_token,
    rejectionReason: row.rejection_reason ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    items: (row.order_items ?? []).map((item) => ({
      id: item.id,
      orderId: item.order_id,
      menuItemId: item.menu_item_id ?? null,
      itemName: item.item_name,
      itemPrice: Number(item.item_price),
      quantity: item.quantity,
      subtotal: Number(item.subtotal),
    })),
  };
}

function mapOwner(row: CanteenOwnerRow): CanteenOwnerRecord {
  return {
    userId: row.user_id,
    canteenId: row.canteen_id ?? null,
    email: row.email,
    fullName: row.full_name,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
  };
}

// ── Student / Shared Reads ─────────────────────────────────────────────────

export async function fetchActiveCanteens(): Promise<CampusCanteen[]> {
  const { data, error } = await supabase
    .from('canteens')
    .select('*')
    .eq('is_active', true)
    .order('name', { ascending: true })
    .returns<CanteenRow[]>();

  if (error) throw new Error(error.message);
  return (data ?? []).map(mapCanteen);
}

export async function fetchAllCanteensAdmin(): Promise<CampusCanteen[]> {
  const { data, error } = await supabase
    .from('canteens')
    .select('*')
    .order('created_at', { ascending: true })
    .returns<CanteenRow[]>();

  if (error) throw new Error(error.message);
  return (data ?? []).map(mapCanteen);
}

export async function fetchMenuCategories(canteenId?: string): Promise<MenuCategoryRecord[]> {
  let query = supabase
    .from('menu_categories')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true });

  if (canteenId) {
    query = query.eq('canteen_id', canteenId);
  }

  const { data, error } = await query.returns<MenuCategoryRow[]>();
  if (error) throw new Error(error.message);
  return (data ?? []).map(mapCategory);
}

export async function fetchMenuItems(canteenId?: string): Promise<FoodItem[]> {
  let query = supabase
    .from('menu_items')
    .select('*')
    .order('created_at', { ascending: false });

  if (canteenId) {
    query = query.eq('canteen_id', canteenId);
  }

  const { data, error } = await query.returns<MenuItemRow[]>();
  if (error) throw new Error(error.message);
  return (data ?? []).map(mapMenuItem);
}

export async function fetchStudentOrders(studentId: string): Promise<OrderRecord[]> {
  const { data, error } = await supabase
    .from('orders')
    .select('*, order_items(*), canteens(name)')
    .eq('student_id', studentId)
    .order('created_at', { ascending: false })
    .limit(40)
    .returns<OrderRow[]>();

  if (error) throw new Error(error.message);
  return (data ?? []).map(mapOrder);
}

export async function placeCanteenOrder(input: {
  canteenId: string;
  studentName: string;
  studentPhone: string;
  pickupNote: string;
  items: Array<{ menuItemId: string; quantity: number }>;
}): Promise<OrderRecord> {
  const payloadItems = input.items.map((item) => ({
    menu_item_id: item.menuItemId,
    quantity: item.quantity,
  }));

  const { data, error } = await supabase.rpc('place_canteen_order', {
    p_canteen_id: input.canteenId,
    p_student_name: input.studentName,
    p_student_phone: input.studentPhone,
    p_pickup_note: input.pickupNote,
    p_items: payloadItems,
  });

  if (error) throw new Error(error.message);
  const created = data as OrderRow;

  const { data: fullOrder, error: fetchError } = await supabase
    .from('orders')
    .select('*, order_items(*), canteens(name)')
    .eq('id', created.id)
    .single<OrderRow>();

  if (fetchError || !fullOrder) {
    return mapOrder(created);
  }
  return mapOrder(fullOrder);
}

// ── Shopkeeper Operations ──────────────────────────────────────────────────

export async function fetchAssignedOwnerCanteen(userId: string): Promise<{
  owner: CanteenOwnerRecord | null;
  canteen: CampusCanteen | null;
}> {
  const { data: ownerData, error: ownerError } = await supabase
    .from('canteen_owners')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle<CanteenOwnerRow>();

  if (ownerError) throw new Error(ownerError.message);
  if (!ownerData) {
    return { owner: null, canteen: null };
  }

  const owner = mapOwner(ownerData);
  if (!owner.isActive || !owner.canteenId) {
    return { owner, canteen: null };
  }

  const { data: canteenData, error: canteenError } = await supabase
    .from('canteens')
    .select('*')
    .eq('id', owner.canteenId)
    .maybeSingle<CanteenRow>();

  if (canteenError) throw new Error(canteenError.message);
  return {
    owner,
    canteen: canteenData ? mapCanteen(canteenData) : null,
  };
}

export async function updateCanteenDetails(
  canteenId: string,
  updates: Partial<{
    name: string;
    description: string;
    imageUrl: string;
    isOpen: boolean;
    isActive: boolean;
    preparationTime: string;
  }>,
): Promise<CampusCanteen> {
  const payload: Record<string, unknown> = {};
  if (updates.name !== undefined) payload.name = updates.name.trim();
  if (updates.description !== undefined) payload.description = updates.description.trim();
  if (updates.imageUrl !== undefined) payload.image_url = updates.imageUrl.trim();
  if (updates.isOpen !== undefined) payload.is_open = updates.isOpen;
  if (updates.isActive !== undefined) payload.is_active = updates.isActive;
  if (updates.preparationTime !== undefined) {
    payload.preparation_time = updates.preparationTime.trim();
  }

  const { data, error } = await supabase
    .from('canteens')
    .update(payload)
    .eq('id', canteenId)
    .select('*')
    .single<CanteenRow>();

  if (error) throw new Error(error.message);
  return mapCanteen(data);
}

export async function createMenuCategory(canteenId: string, name: string, sortOrder = 0) {
  const { data, error } = await supabase
    .from('menu_categories')
    .insert({
      canteen_id: canteenId,
      name: name.trim(),
      sort_order: sortOrder,
    })
    .select('*')
    .single<MenuCategoryRow>();

  if (error) throw new Error(error.message);
  return mapCategory(data);
}

export async function updateMenuCategory(
  categoryId: string,
  canteenId: string,
  oldName: string,
  newName: string,
) {
  const trimmed = newName.trim();
  const { data, error } = await supabase
    .from('menu_categories')
    .update({ name: trimmed })
    .eq('id', categoryId)
    .eq('canteen_id', canteenId)
    .select('*')
    .single<MenuCategoryRow>();

  if (error) throw new Error(error.message);

  if (oldName !== trimmed) {
    await supabase
      .from('menu_items')
      .update({ category_name: trimmed })
      .eq('canteen_id', canteenId)
      .eq('category_id', categoryId);
  }

  return mapCategory(data);
}

export async function deleteMenuCategory(categoryId: string, canteenId: string) {
  const { error } = await supabase
    .from('menu_categories')
    .delete()
    .eq('id', categoryId)
    .eq('canteen_id', canteenId);

  if (error) throw new Error(error.message);
}

export async function uploadCanteenImage(canteenId: string, file: File): Promise<string> {
  const cleanExt = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  const safeBase =
    file.name
      .replace(/\.[^.]+$/, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32) || 'item';
  const objectPath = `${canteenId}/${Date.now()}-${safeBase}.${cleanExt}`;

  const { error: uploadError } = await supabase.storage
    .from(CANTEEN_IMAGES_BUCKET)
    .upload(objectPath, file, {
      contentType: file.type || 'image/jpeg',
      upsert: false,
    });

  if (uploadError) throw new Error(uploadError.message);

  const { data } = supabase.storage.from(CANTEEN_IMAGES_BUCKET).getPublicUrl(objectPath);
  return data.publicUrl;
}

export async function saveMenuItem(input: {
  id?: string;
  canteenId: string;
  categoryId: string | null;
  categoryName: string;
  name: string;
  description: string;
  price: number;
  imageUrl: string;
  isAvailable: boolean;
  preparationTime: string | null;
}): Promise<FoodItem> {
  let resolvedCategoryId = input.categoryId;
  const cleanCategoryName = input.categoryName.trim();

  if (!resolvedCategoryId && cleanCategoryName) {
    const { data: existingCat } = await supabase
      .from('menu_categories')
      .select('id')
      .eq('canteen_id', input.canteenId)
      .ilike('name', cleanCategoryName)
      .maybeSingle<{ id: string }>();

    if (existingCat) {
      resolvedCategoryId = existingCat.id;
    } else {
      const { data: insertedCat } = await supabase
        .from('menu_categories')
        .insert({ canteen_id: input.canteenId, name: cleanCategoryName, sort_order: 10 })
        .select('id')
        .maybeSingle<{ id: string }>();
      resolvedCategoryId = insertedCat?.id ?? null;
    }
  }

  const payload = {
    canteen_id: input.canteenId,
    category_id: resolvedCategoryId,
    category_name: cleanCategoryName,
    name: input.name.trim(),
    description: input.description.trim(),
    price: input.price,
    image_url: input.imageUrl.trim(),
    is_available: input.isAvailable,
    preparation_time: input.preparationTime?.trim() || null,
  };

  if (input.id) {
    const { data, error } = await supabase
      .from('menu_items')
      .update(payload)
      .eq('id', input.id)
      .eq('canteen_id', input.canteenId)
      .select('*')
      .single<MenuItemRow>();
    if (error) throw new Error(error.message);
    return mapMenuItem(data);
  }

  const { data, error } = await supabase
    .from('menu_items')
    .insert(payload)
    .select('*')
    .single<MenuItemRow>();
  if (error) throw new Error(error.message);
  return mapMenuItem(data);
}

export async function toggleMenuItemAvailability(itemId: string, isAvailable: boolean) {
  const { data, error } = await supabase
    .from('menu_items')
    .update({ is_available: isAvailable })
    .eq('id', itemId)
    .select('*')
    .single<MenuItemRow>();

  if (error) throw new Error(error.message);
  return mapMenuItem(data);
}

export async function deleteMenuItem(itemId: string) {
  const { error } = await supabase.from('menu_items').delete().eq('id', itemId);
  if (error) throw new Error(error.message);
}

export async function fetchCanteenOrders(canteenId: string): Promise<OrderRecord[]> {
  const { data, error } = await supabase
    .from('orders')
    .select('*, order_items(*)')
    .eq('canteen_id', canteenId)
    .order('created_at', { ascending: false })
    .limit(100)
    .returns<OrderRow[]>();

  if (error) throw new Error(error.message);
  return (data ?? []).map(mapOrder);
}

export type CanteenOrderAction =
  | 'accept'
  | 'reject'
  | 'preparing'
  | 'ready'
  | 'confirm_payment'
  | 'complete'
  | 'uncollected';

export async function updateOrderAsCanteenOwner(input: {
  orderId: string;
  action: CanteenOrderAction;
  pickupToken?: string;
  paymentConfirmed?: boolean;
  rejectionReason?: string;
}): Promise<OrderRecord> {
  const { data, error } = await supabase.rpc('canteen_update_order_status', {
    p_order_id: input.orderId,
    p_action: input.action,
    p_pickup_token: input.pickupToken ?? null,
    p_payment_confirmed: input.paymentConfirmed ?? false,
    p_rejection_reason: input.rejectionReason ?? null,
  });

  if (error) throw new Error(error.message);
  const updated = data as OrderRow;

  const { data: fullOrder } = await supabase
    .from('orders')
    .select('*, order_items(*)')
    .eq('id', updated.id)
    .maybeSingle<OrderRow>();

  return mapOrder(fullOrder ?? updated);
}

// ── Super Admin Onboarding ─────────────────────────────────────────────────

export async function createCanteenAsAdmin(input: {
  name: string;
  description: string;
  imageUrl: string;
  preparationTime: string;
  isOpen: boolean;
}): Promise<CampusCanteen> {
  const { data, error } = await supabase
    .from('canteens')
    .insert({
      name: input.name.trim(),
      description: input.description.trim(),
      image_url: input.imageUrl.trim(),
      preparation_time: input.preparationTime.trim() || '15–20 min',
      is_open: input.isOpen,
      is_active: true,
    })
    .select('*')
    .single<CanteenRow>();

  if (error) throw new Error(error.message);

  // Seed starter categories for convenience
  await supabase.from('menu_categories').insert(
    defaultFoodCategories.map((name, index) => ({
      canteen_id: data.id,
      name,
      sort_order: index + 1,
    })),
  );

  return mapCanteen(data);
}

export async function fetchCanteenOwnersAdmin(): Promise<CanteenOwnerRecord[]> {
  const { data, error } = await supabase
    .from('canteen_owners')
    .select('*')
    .order('created_at', { ascending: false })
    .returns<CanteenOwnerRow[]>();

  if (error) throw new Error(error.message);
  return (data ?? []).map(mapOwner);
}

async function invokeManageOwnerFunction(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke('manage-canteen-owner', { body });
  if (error) {
    let detail = error.message;
    const ctx = (error as { context?: Response }).context;
    if (ctx && typeof ctx.json === 'function') {
      try {
        const parsed = (await ctx.json()) as { error?: string };
        if (parsed?.error) detail = parsed.error;
      } catch {
        // Keep generic message
      }
    }
    throw new Error(detail);
  }
  if (data && typeof data === 'object' && 'error' in data && typeof data.error === 'string') {
    throw new Error(data.error);
  }
  return data as { owner: CanteenOwnerRow };
}

export async function createCanteenOwnerAsAdmin(input: {
  fullName: string;
  email: string;
  password: string;
  canteenId: string | null;
}): Promise<CanteenOwnerRecord> {
  const res = await invokeManageOwnerFunction({
    action: 'create_owner',
    fullName: input.fullName,
    email: input.email,
    password: input.password,
    canteenId: input.canteenId,
  });
  return mapOwner(res.owner);
}

export async function assignCanteenToOwnerAsAdmin(
  ownerUserId: string,
  canteenId: string | null,
): Promise<CanteenOwnerRecord> {
  const res = await invokeManageOwnerFunction({
    action: 'assign_canteen',
    ownerUserId,
    canteenId,
  });
  return mapOwner(res.owner);
}

export async function setCanteenOwnerActiveAsAdmin(
  ownerUserId: string,
  isActive: boolean,
): Promise<CanteenOwnerRecord> {
  const res = await invokeManageOwnerFunction({
    action: 'set_owner_active',
    ownerUserId,
    isActive,
  });
  return mapOwner(res.owner);
}

// ── Realtime Helpers ───────────────────────────────────────────────────────

export function subscribeToCampusMenuChanges(onChange: () => void) {
  let timer: number | undefined;
  const trigger = () => {
    if (timer) window.clearTimeout(timer);
    timer = window.setTimeout(() => onChange(), 180);
  };

  const channel = supabase
    .channel(`campus-eats-menu-${Math.random().toString(36).slice(2, 8)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'canteens' }, trigger)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'menu_categories' }, trigger)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'menu_items' }, trigger)
    .subscribe();

  return () => {
    if (timer) window.clearTimeout(timer);
    void supabase.removeChannel(channel);
  };
}

export function subscribeToOrdersChanges(
  filter: { column: 'student_id' | 'canteen_id'; value: string },
  onChange: () => void,
) {
  let timer: number | undefined;
  const trigger = () => {
    if (timer) window.clearTimeout(timer);
    timer = window.setTimeout(() => onChange(), 160);
  };

  const channel = supabase
    .channel(`campus-eats-orders-${filter.column}-${filter.value}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'orders',
        filter: `${filter.column}=eq.${filter.value}`,
      },
      trigger,
    )
    .subscribe();

  return () => {
    if (timer) window.clearTimeout(timer);
    void supabase.removeChannel(channel);
  };
}
