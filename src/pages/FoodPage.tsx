import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Cake,
  Check,
  ChevronDown,
  Clock,
  Coffee,
  Flame,
  LayoutGrid,
  Minus,
  Plus,
  ReceiptText,
  RefreshCw,
  ShoppingCart,
  Store,
  Tag,
  Trash2,
  Utensils,
  UtensilsCrossed,
  X,
} from 'lucide-react';

import {
  defaultFoodCategories,
  fetchActiveCanteens,
  fetchMenuItems,
  fetchStudentOrders,
  placeCanteenOrder,
  subscribeToCampusMenuChanges,
  subscribeToOrdersChanges,
  type CampusCanteen,
  type FoodItem,
  type OrderRecord,
  type OrderStatus,
} from '@/data/food';
import { useAuth } from '@/hooks/use-auth';
import { getFriendlyErrorMessage } from '@/lib/error-handler';
import { supabase } from '@/lib/supabase';

const CART_STORAGE_KEY = 'snez-campus-eats-cart-v1';

type StoredCartItem = {
  menuItemId: string;
  quantity: number;
};

type StoredCart = {
  canteenId: string | null;
  items: StoredCartItem[];
};

const EMPTY_CART: StoredCart = { canteenId: null, items: [] };

function loadStoredCart(): StoredCart {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return EMPTY_CART;
    const parsed = JSON.parse(raw) as Partial<StoredCart>;
    if (!Array.isArray(parsed.items)) return EMPTY_CART;
    return {
      canteenId: typeof parsed.canteenId === 'string' ? parsed.canteenId : null,
      items: parsed.items.filter(
        (entry): entry is StoredCartItem =>
          Boolean(entry) &&
          typeof entry.menuItemId === 'string' &&
          typeof entry.quantity === 'number' &&
          entry.quantity > 0,
      ),
    };
  } catch {
    return EMPTY_CART;
  }
}

function FoodCategoryIcon({ category }: { category: string }) {
  switch (category) {
    case 'All':
      return <LayoutGrid size={15} />;
    case 'Snacks':
      return <UtensilsCrossed size={15} />;
    case 'Meals':
      return <Utensils size={15} />;
    case 'Beverages':
      return <Coffee size={15} />;
    case 'Fast Food':
      return <UtensilsCrossed size={15} />;
    case 'Desserts':
      return <Cake size={15} />;
    default:
      return <Tag size={15} />;
  }
}

const orderStatusMeta: Record<OrderStatus, { label: string; bg: string; color: string }> = {
  pending: { label: 'Pending Confirmation', bg: 'var(--amber-light)', color: 'var(--amber)' },
  accepted: { label: 'Accepted', bg: 'var(--accent-light)', color: 'var(--accent)' },
  preparing: { label: 'Preparing', bg: 'var(--accent-light)', color: 'var(--accent)' },
  ready: { label: 'Ready for Pickup', bg: 'var(--green-light)', color: 'var(--green)' },
  completed: { label: 'Completed', bg: 'var(--green-light)', color: 'var(--green)' },
  rejected: { label: 'Rejected', bg: 'var(--red-light)', color: 'var(--red)' },
  uncollected: { label: 'Uncollected', bg: 'var(--red-light)', color: 'var(--red)' },
};

export function FoodPage() {
  const navigate = useNavigate();
  const { session } = useAuth();
  const userId = session?.user.id ?? '';

  const [canteens, setCanteens] = useState<CampusCanteen[]>([]);
  const [menuItems, setMenuItems] = useState<FoodItem[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [category, setCategory] = useState<string>('All');
  const [canteenId, setCanteenId] = useState<string | null>(null);
  const [canteenOpen, setCanteenOpen] = useState(false);

  const [cart, setCart] = useState<StoredCart>(loadStoredCart);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [ordersModalOpen, setOrdersModalOpen] = useState(false);
  const [switchPromptItem, setSwitchPromptItem] = useState<FoodItem | null>(null);
  const [highlightedOrder, setHighlightedOrder] = useState<OrderRecord | null>(null);

  const [studentName, setStudentName] = useState('');
  const [studentEmail, setStudentEmail] = useState('');
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [placingOrder, setPlacingOrder] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota issues
    }
  }, [cart]);

  useEffect(() => {
    if (!userId) return;
    const authEmail = session?.user.email ?? '';
    const metaName =
      typeof session?.user.user_metadata?.full_name === 'string'
        ? session.user.user_metadata.full_name
        : '';
    if (authEmail) setStudentEmail(authEmail);
    if (metaName) setStudentName(metaName);

    void supabase
      .from('profiles')
      .select('full_name')
      .eq('id', userId)
      .maybeSingle<{ full_name: string | null }>()
      .then(({ data }) => {
        const dbName = data?.full_name?.trim();
        if (dbName) {
          setStudentName(dbName);
        } else if (!metaName && authEmail) {
          setStudentName(authEmail.split('@')[0] || 'Student');
        }
      });
  }, [session?.user.email, session?.user.user_metadata?.full_name, userId]);

  const loadMenu = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    setLoadError(null);
    try {
      const [canteenList, itemList] = await Promise.all([
        fetchActiveCanteens(),
        fetchMenuItems(),
      ]);
      setCanteens(canteenList);
      setMenuItems(itemList);
    } catch (err) {
      setLoadError(getFriendlyErrorMessage(err, 'loading', 'Could not load Campus Eats menu.'));
    } finally {
      if (showSpinner) setLoading(false);
    }
  }, []);

  const loadOrders = useCallback(async () => {
    if (!userId) return;
    try {
      const list = await fetchStudentOrders(userId);
      setOrders(list);
      setHighlightedOrder((prev) => (prev ? list.find((o) => o.id === prev.id) ?? prev : null));
    } catch (err) {
      console.error('Could not load student orders:', err);
    }
  }, [userId]);

  useEffect(() => {
    void loadMenu(true);
    void loadOrders();

    const unsubMenu = subscribeToCampusMenuChanges(() => {
      void loadMenu(false);
    });
    const unsubOrders = userId
      ? subscribeToOrdersChanges({ column: 'student_id', value: userId }, () => {
          void loadOrders();
        })
      : () => {};

    return () => {
      unsubMenu();
      unsubOrders();
    };
  }, [loadMenu, loadOrders, userId]);

  const canteenById = useMemo(() => {
    const map = new Map<string, CampusCanteen>();
    for (const c of canteens) map.set(c.id, c);
    return map;
  }, [canteens]);

  const menuItemById = useMemo(() => {
    const map = new Map<string, FoodItem>();
    for (const item of menuItems) map.set(item.id, item);
    return map;
  }, [menuItems]);

  const categories = useMemo(() => {
    const seen = new Set<string>(defaultFoodCategories);
    for (const item of menuItems) {
      if (item.category.trim()) seen.add(item.category.trim());
    }
    return Array.from(seen);
  }, [menuItems]);

  const selectedCanteen = useMemo(
    () => canteens.find((c) => c.id === canteenId) ?? null,
    [canteenId, canteens],
  );

  const filteredFood = useMemo(() => {
    return menuItems.filter((item) => {
      const parentCanteen = canteenById.get(item.canteenId);
      if (!parentCanteen || !parentCanteen.isActive) return false;
      const matchesCategory = category === 'All' || item.category === category;
      const matchesCanteen = canteenId === null || item.canteenId === canteenId;
      return matchesCategory && matchesCanteen;
    });
  }, [canteenById, canteenId, category, menuItems]);

  // Reconcile cart items against live menu & canteen state
  const hydratedCart = useMemo(() => {
    const cartCanteen = cart.canteenId ? canteenById.get(cart.canteenId) ?? null : null;
    const rows = cart.items.map((entry) => {
      const liveItem = menuItemById.get(entry.menuItemId) ?? null;
      const isDeleted = !liveItem;
      const isSoldOut = liveItem ? !liveItem.isAvailable : false;
      const isValid = Boolean(liveItem && liveItem.isAvailable);
      const price = liveItem?.price ?? 0;
      return {
        menuItemId: entry.menuItemId,
        quantity: entry.quantity,
        liveItem,
        isDeleted,
        isSoldOut,
        isValid,
        subtotal: price * entry.quantity,
      };
    });

    const totalItems = rows.reduce((sum, r) => sum + r.quantity, 0);
    const totalAmount = rows.reduce((sum, r) => sum + r.subtotal, 0);
    const hasInvalidItems = rows.some((r) => !r.isValid);
    const isCanteenClosed = Boolean(cartCanteen && !cartCanteen.isOpen);
    const isCanteenMissing = Boolean(cart.canteenId && !cartCanteen);

    return {
      canteen: cartCanteen,
      rows,
      totalItems,
      totalAmount,
      hasInvalidItems,
      isCanteenClosed,
      isCanteenMissing,
      canCheckout:
        rows.length > 0 &&
        Boolean(cartCanteen) &&
        !isCanteenClosed &&
        !hasInvalidItems &&
        !loading,
    };
  }, [canteenById, cart.canteenId, cart.items, loading, menuItemById]);

  const activeOrdersCount = useMemo(
    () =>
      orders.filter((o) =>
        ['pending', 'accepted', 'preparing', 'ready'].includes(o.orderStatus),
      ).length,
    [orders],
  );

  const getCartQuantity = (menuItemId: string) =>
    cart.items.find((i) => i.menuItemId === menuItemId)?.quantity ?? 0;

  const setItemQuantity = (item: FoodItem, nextQty: number) => {
    setCheckoutError(null);
    if (nextQty <= 0) {
      setCart((prev) => {
        const remaining = prev.items.filter((i) => i.menuItemId !== item.id);
        return remaining.length === 0 ? EMPTY_CART : { ...prev, items: remaining };
      });
      return;
    }

    const cappedQty = Math.min(50, nextQty);

    if (cart.canteenId && cart.canteenId !== item.canteenId && cart.items.length > 0) {
      setSwitchPromptItem(item);
      return;
    }

    setCart((prev) => {
      const existing = prev.items.find((i) => i.menuItemId === item.id);
      if (existing) {
        return {
          canteenId: item.canteenId,
          items: prev.items.map((i) =>
            i.menuItemId === item.id ? { ...i, quantity: cappedQty } : i,
          ),
        };
      }
      return {
        canteenId: item.canteenId,
        items: [...prev.items, { menuItemId: item.id, quantity: cappedQty }],
      };
    });
  };

  const removeCartItem = (menuItemId: string) => {
    setCheckoutError(null);
    setCart((prev) => {
      const remaining = prev.items.filter((i) => i.menuItemId !== menuItemId);
      return remaining.length === 0 ? EMPTY_CART : { ...prev, items: remaining };
    });
  };

  const removeUnavailableCartItems = () => {
    setCheckoutError(null);
    setCart((prev) => {
      const remaining = prev.items.filter((entry) => {
        const live = menuItemById.get(entry.menuItemId);
        return Boolean(live && live.isAvailable);
      });
      return remaining.length === 0 ? EMPTY_CART : { ...prev, items: remaining };
    });
  };

  const confirmSwitchCanteen = () => {
    if (!switchPromptItem) return;
    setCart({
      canteenId: switchPromptItem.canteenId,
      items: [{ menuItemId: switchPromptItem.id, quantity: 1 }],
    });
    setSwitchPromptItem(null);
    setCheckoutError(null);
  };

  const handlePlaceOrder = async (e: FormEvent) => {
    e.preventDefault();
    if (placingOrder) return;
    setCheckoutError(null);

    if (!hydratedCart.canteen || hydratedCart.rows.length === 0) {
      setCheckoutError('Your cart is empty.');
      return;
    }
    if (hydratedCart.isCanteenClosed) {
      setCheckoutError(`${hydratedCart.canteen.name} is closed right now.`);
      return;
    }
    if (hydratedCart.hasInvalidItems) {
      setCheckoutError('Remove Sold Out or unavailable items from your cart first.');
      return;
    }

    setPlacingOrder(true);
    try {
      const createdOrder = await placeCanteenOrder({
        canteenId: hydratedCart.canteen.id,
        studentName: studentName.trim() || studentEmail.split('@')[0] || 'Student',
        studentPhone: '',
        pickupNote: '',
        items: hydratedCart.rows.map((r) => ({
          menuItemId: r.menuItemId,
          quantity: r.quantity,
        })),
      });

      setCart(EMPTY_CART);
      setCartDrawerOpen(false);
      setOrders((prev) => [createdOrder, ...prev.filter((o) => o.id !== createdOrder.id)]);
      setHighlightedOrder(createdOrder);
      setOrdersModalOpen(true);
    } catch (err) {
      setCheckoutError(
        getFriendlyErrorMessage(err, 'save', 'Could not place your order. Please try again.'),
      );
      void loadMenu(false);
    } finally {
      setPlacingOrder(false);
    }
  };

  return (
    <div>
      <div className="snez-page-header" style={{ flexWrap: 'wrap' }}>
        <button
          type="button"
          className="snez-back-btn"
          aria-label="Go back"
          onClick={() => navigate('/')}>
          <ArrowLeft size={19} />
        </button>
        <div style={{ flex: 1, minWidth: 160 }}>
          <h1 className="snez-page-title">Campus Food</h1>
          <p className="snez-page-subtitle">
            Order from live campus canteens · Pay at Shop
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            type="button"
            className="snez-chip"
            onClick={() => {
              setHighlightedOrder(null);
              setOrdersModalOpen(true);
            }}
            style={{ position: 'relative' }}>
            <ReceiptText size={16} />
            <span>My Orders</span>
            {activeOrdersCount > 0 && (
              <span
                style={{
                  minWidth: 18,
                  height: 18,
                  borderRadius: 999,
                  background: 'var(--accent)',
                  color: '#fff',
                  fontSize: 10,
                  fontWeight: 800,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '0 5px',
                }}>
                {activeOrdersCount}
              </span>
            )}
          </button>

          <button
            type="button"
            className="snez-icon-btn"
            aria-label={`Shopping cart, ${hydratedCart.totalItems} items`}
            onClick={() => {
              setCheckoutError(null);
              setCartDrawerOpen(true);
            }}>
            <ShoppingCart size={19} />
            {hydratedCart.totalItems > 0 && (
              <span className="snez-badge-dot" style={{ background: 'var(--accent)' }}>
                {hydratedCart.totalItems > 9 ? '9+' : hydratedCart.totalItems}
              </span>
            )}
          </button>
        </div>
      </div>

      {loadError && (
        <div
          className="snez-error-msg"
          style={{
            marginBottom: 16,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}>
          <span>{loadError}</span>
          <button
            type="button"
            className="snez-chip"
            onClick={() => void loadMenu(true)}
            style={{ minHeight: 34 }}>
            <RefreshCw size={14} /> Retry
          </button>
        </div>
      )}

      <section className="snez-section" style={{ marginTop: 8 }}>
        <div className="snez-section-head">
          <h2 className="snez-section-title">Craving something?</h2>
        </div>
        <div className="snez-chips-row">
          <button
            type="button"
            className={`snez-chip ${category === 'All' ? 'active' : ''}`}
            onClick={() => setCategory('All')}>
            <FoodCategoryIcon category="All" />
            <span>All</span>
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`snez-chip ${category === cat ? 'active' : ''}`}
              onClick={() => setCategory(cat)}>
              <FoodCategoryIcon category={cat} />
              <span>{cat}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="snez-section">
        <div className="snez-section-head">
          <div>
            <h2 className="snez-section-title">Campus canteens</h2>
            <p className="snez-section-sub">Pick a spot near you</p>
          </div>
          {canteenId && (
            <button
              type="button"
              onClick={() => setCanteenId(null)}
              style={{
                border: 0,
                background: 'transparent',
                color: 'var(--accent)',
                fontSize: 13,
                fontWeight: 800,
              }}>
              Clear
            </button>
          )}
        </div>

        <div className="snez-select-card" style={{ maxWidth: 460 }}>
          <button
            type="button"
            className="snez-select-pill"
            aria-expanded={canteenOpen}
            onClick={() => setCanteenOpen((v) => !v)}>
            <Store size={18} color="var(--accent)" />
            <div className="snez-select-meta">
              <span className="snez-select-label">Canteen</span>
              <span className="snez-select-value">
                {selectedCanteen
                  ? `${selectedCanteen.name} · ${selectedCanteen.isOpen ? 'Open' : 'Closed'}`
                  : `All Canteens (${canteens.length} spots)`}
              </span>
            </div>
            <ChevronDown size={17} color="var(--muted)" />
          </button>

          {canteenOpen && (
            <div className="snez-dropdown-menu">
              <button
                type="button"
                className={`snez-dropdown-item ${canteenId === null ? 'active' : ''}`}
                onClick={() => {
                  setCanteenId(null);
                  setCanteenOpen(false);
                }}>
                <span>All Canteens ({canteens.length})</span>
                {canteenId === null && <Check size={15} />}
              </button>

              {canteens.map((canteen) => {
                const active = canteenId === canteen.id;
                return (
                  <button
                    key={canteen.id}
                    type="button"
                    className={`snez-dropdown-item ${active ? 'active' : ''}`}
                    onClick={() => {
                      setCanteenId(canteen.id);
                      setCanteenOpen(false);
                    }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      {canteen.imageUrl ? (
                        <img
                          src={canteen.imageUrl}
                          alt={canteen.name}
                          style={{
                            width: 34,
                            height: 34,
                            borderRadius: 9,
                            objectFit: 'cover',
                            flexShrink: 0,
                          }}
                        />
                      ) : (
                        <span
                          style={{
                            width: 34,
                            height: 34,
                            borderRadius: 9,
                            background: 'var(--accent-light)',
                            color: 'var(--accent)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}>
                          <Store size={16} />
                        </span>
                      )}
                      <span style={{ minWidth: 0 }}>
                        <span style={{ display: 'block', fontWeight: 700 }}>{canteen.name}</span>
                        <span
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 5,
                            fontSize: 11,
                            color: 'var(--muted)',
                            marginTop: 2,
                          }}>
                          <span
                            style={{
                              width: 6,
                              height: 6,
                              borderRadius: '50%',
                              background: canteen.isOpen ? 'var(--green)' : 'var(--red)',
                            }}
                          />
                          <span
                            style={{
                              color: canteen.isOpen ? 'var(--green)' : 'var(--red)',
                              fontWeight: 700,
                            }}>
                            {canteen.isOpen ? 'Open' : 'Closed'}
                          </span>
                          <span>· {canteen.preparationTime}</span>
                        </span>
                      </span>
                    </span>
                    {active && <Check size={15} />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <section className="snez-section">
        <div className="snez-section-head">
          <div>
            <h2 className="snez-section-title">
              {selectedCanteen ? `${selectedCanteen.name} Menu` : 'Popular food'}
            </h2>
            <p className="snez-section-sub">
              {loading
                ? 'Loading live campus menu…'
                : filteredFood.length > 0
                  ? `${filteredFood.length} item${filteredFood.length === 1 ? '' : 's'} available to browse`
                  : 'Nothing matches just yet'}
            </p>
          </div>
          <Flame size={20} color="#E98955" />
        </div>

        {loading ? (
          <div className="snez-empty-box">
            <span className="snez-spinner" />
            <p className="snez-empty-desc" style={{ marginTop: 12 }}>
              Fetching canteens and live menus…
            </p>
          </div>
        ) : filteredFood.length > 0 ? (
          <div className="snez-food-grid">
            {filteredFood.map((item) => {
              const canteen = canteenById.get(item.canteenId);
              const canteenClosed = canteen ? !canteen.isOpen : false;
              const soldOut = !item.isAvailable;
              const qty = getCartQuantity(item.id);
              const prepLabel = item.preparationTime || canteen?.preparationTime;

              return (
                <div
                  key={item.id}
                  className="snez-food-card"
                  style={{ opacity: soldOut ? 0.72 : 1 }}>
                  <div style={{ position: 'relative' }}>
                    {item.image ? (
                      <img src={item.image} alt={item.name} className="snez-food-img" />
                    ) : (
                      <div
                        className="snez-food-img"
                        style={{
                          background: 'var(--accent-light)',
                          color: 'var(--accent)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}>
                        <Utensils size={28} />
                      </div>
                    )}
                    {soldOut && (
                      <span
                        style={{
                          position: 'absolute',
                          top: 8,
                          left: 8,
                          borderRadius: 8,
                          padding: '4px 8px',
                          fontSize: 10.5,
                          fontWeight: 800,
                          background: 'rgba(16, 17, 27, 0.86)',
                          color: '#fff',
                        }}>
                        Sold Out
                      </span>
                    )}
                    {!soldOut && canteenClosed && (
                      <span
                        style={{
                          position: 'absolute',
                          top: 8,
                          left: 8,
                          borderRadius: 8,
                          padding: '4px 8px',
                          fontSize: 10.5,
                          fontWeight: 800,
                          background: 'rgba(220, 38, 38, 0.9)',
                          color: '#fff',
                        }}>
                        Canteen Closed
                      </span>
                    )}
                  </div>

                  <div className="snez-food-body">
                    <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--ink)' }}>
                      {item.name}
                    </div>
                    {item.description && (
                      <div
                        style={{
                          fontSize: 11.5,
                          color: 'var(--muted)',
                          marginTop: 4,
                          lineHeight: 1.4,
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                        }}>
                        {item.description}
                      </div>
                    )}
                    <div
                      style={{
                        fontSize: 11,
                        color: 'var(--muted)',
                        marginTop: 5,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        flexWrap: 'wrap',
                      }}>
                      <span>{canteen?.name ?? ''}</span>
                      {prepLabel && (
                        <>
                          <span>·</span>
                          <span>{prepLabel}</span>
                        </>
                      )}
                    </div>

                    <div
                      style={{
                        marginTop: 'auto',
                        paddingTop: 12,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                      }}>
                      <span style={{ fontSize: 14.5, fontWeight: 900, color: 'var(--ink)' }}>
                        ₹{item.price}
                      </span>

                      {soldOut ? (
                        <button
                          type="button"
                          disabled
                          style={{
                            minHeight: 33,
                            borderRadius: 11,
                            padding: '0 10px',
                            fontSize: 11,
                            fontWeight: 800,
                            border: '1px solid var(--line)',
                            background: 'var(--bg)',
                            color: 'var(--muted)',
                            cursor: 'not-allowed',
                          }}>
                          Sold Out
                        </button>
                      ) : canteenClosed ? (
                        <button
                          type="button"
                          disabled
                          style={{
                            minHeight: 33,
                            borderRadius: 11,
                            padding: '0 10px',
                            fontSize: 11,
                            fontWeight: 800,
                            border: '1px solid var(--line)',
                            background: 'var(--bg)',
                            color: 'var(--muted)',
                            cursor: 'not-allowed',
                          }}>
                          Closed
                        </button>
                      ) : qty > 0 ? (
                        <div className="snez-qty-stepper">
                          <button
                            type="button"
                            aria-label={`Decrease quantity of ${item.name}`}
                            onClick={() => setItemQuantity(item, qty - 1)}>
                            <Minus size={13} />
                          </button>
                          <span>{qty}</span>
                          <button
                            type="button"
                            aria-label={`Increase quantity of ${item.name}`}
                            onClick={() => setItemQuantity(item, qty + 1)}>
                            <Plus size={13} />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setItemQuantity(item, 1)}
                          style={{
                            minHeight: 33,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            borderRadius: 11,
                            padding: '0 11px',
                            fontSize: 11.5,
                            fontWeight: 800,
                            border: 0,
                            background: '#6558d9',
                            color: '#ffffff',
                          }}>
                          <Plus size={14} />
                          <span>Add</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="snez-empty-box">
            <div className="snez-empty-icon">
              <Utensils size={22} />
            </div>
            <h3 className="snez-empty-title">No food found</h3>
            <p className="snez-empty-desc">Try another category or canteen.</p>
            <button
              type="button"
              className="snez-btn-primary"
              style={{ marginTop: 16 }}
              onClick={() => {
                setCategory('All');
                setCanteenId(null);
              }}>
              Show all food
            </button>
          </div>
        )}
      </section>

      {/* Sticky floating cart summary bar when cart has items */}
      {hydratedCart.totalItems > 0 && !cartDrawerOpen && (
        <div className="snez-floating-cart-wrap">
          <button
            type="button"
            className="snez-floating-cart-bar"
            onClick={() => {
              setCheckoutError(null);
              setCartDrawerOpen(true);
            }}>
            <div style={{ textAlign: 'left' }}>
              <div style={{ fontSize: 12, opacity: 0.85, fontWeight: 700 }}>
                {hydratedCart.canteen?.name ?? 'Your Cart'} · {hydratedCart.totalItems} item
                {hydratedCart.totalItems === 1 ? '' : 's'}
              </div>
              <div style={{ fontSize: 16, fontWeight: 900 }}>
                ₹{hydratedCart.totalAmount.toFixed(0)} · Pay at Shop
              </div>
            </div>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                background: 'rgba(255,255,255,0.18)',
                padding: '8px 14px',
                borderRadius: 12,
                fontSize: 13,
                fontWeight: 800,
              }}>
              <ShoppingCart size={15} />
              View Cart
            </span>
          </button>
        </div>
      )}

      {/* Cart & Checkout Modal */}
      {cartDrawerOpen && (
        <div
          className="snez-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Your Cart & Checkout">
          <div className="snez-modal-card snez-modal-wide">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                marginBottom: 14,
              }}>
              <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: 'var(--ink)' }}>
                Your Cart
              </h2>
              <button
                type="button"
                className="snez-back-btn"
                aria-label="Close cart"
                onClick={() => setCartDrawerOpen(false)}>
                <X size={18} />
              </button>
            </div>

            {hydratedCart.canteen && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  padding: '12px 14px',
                  borderRadius: 16,
                  background: 'var(--accent-light)',
                  border: '1px solid var(--accent-border)',
                  marginBottom: 16,
                }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <span
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 11,
                      background: 'var(--accent)',
                      color: '#ffffff',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}>
                    <Store size={18} />
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 10,
                        fontWeight: 800,
                        letterSpacing: '0.07em',
                        textTransform: 'uppercase',
                        color: 'var(--accent)',
                      }}>
                      Ordering From
                    </div>
                    <div
                      style={{
                        fontSize: 16,
                        fontWeight: 900,
                        color: 'var(--ink)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}>
                      {hydratedCart.canteen.name}
                    </div>
                  </div>
                </div>

                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <span
                    style={{
                      display: 'inline-block',
                      borderRadius: 999,
                      padding: '3px 9px',
                      fontSize: 11,
                      fontWeight: 800,
                      background: hydratedCart.canteen.isOpen
                        ? 'var(--green-light)'
                        : 'var(--red-light)',
                      color: hydratedCart.canteen.isOpen ? 'var(--green)' : 'var(--red)',
                    }}>
                    {hydratedCart.canteen.isOpen ? 'Open' : 'Closed'}
                  </span>
                  <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 3, fontWeight: 700 }}>
                    {hydratedCart.canteen.preparationTime}
                  </div>
                </div>
              </div>
            )}

            {hydratedCart.rows.length === 0 ? (
              <div className="snez-empty-box" style={{ padding: 28 }}>
                <div className="snez-empty-icon">
                  <ShoppingCart size={22} />
                </div>
                <h3 className="snez-empty-title">Your cart is empty</h3>
                <p className="snez-empty-desc">
                  Add food items from any open canteen to start an order.
                </p>
              </div>
            ) : (
              <form onSubmit={(e) => void handlePlaceOrder(e)}>
                {hydratedCart.isCanteenClosed && (
                  <div className="snez-error-msg" style={{ marginTop: 0, marginBottom: 14 }}>
                    {hydratedCart.canteen?.name} is currently closed. Checkout is paused until it
                    reopens.
                  </div>
                )}

                {hydratedCart.hasInvalidItems && (
                  <div
                    className="snez-error-msg"
                    style={{
                      marginTop: 0,
                      marginBottom: 14,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                    }}>
                    <span>Some items in your cart are Sold Out or removed from the menu.</span>
                    <button
                      type="button"
                      onClick={removeUnavailableCartItems}
                      style={{
                        border: 0,
                        borderRadius: 9,
                        padding: '6px 10px',
                        background: 'var(--red)',
                        color: '#fff',
                        fontSize: 11.5,
                        fontWeight: 800,
                        flexShrink: 0,
                      }}>
                      Clean Up
                    </button>
                  </div>
                )}

                <div style={{ display: 'grid', gap: 10, maxHeight: 240, overflowY: 'auto' }}>
                  {hydratedCart.rows.map((row) => (
                    <div key={row.menuItemId} className="snez-cart-row">
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 13.5, fontWeight: 800, color: 'var(--ink)' }}>
                          {row.liveItem?.name ?? 'Unavailable Item'}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
                          {row.isDeleted
                            ? 'Item was removed by the canteen'
                            : row.isSoldOut
                              ? 'Currently Sold Out'
                              : `₹${row.liveItem?.price} each · Subtotal ₹${row.subtotal}`}
                        </div>
                      </div>

                      {row.isValid && row.liveItem ? (
                        <div className="snez-qty-stepper">
                          <button
                            type="button"
                            aria-label="Decrease quantity"
                            onClick={() => setItemQuantity(row.liveItem!, row.quantity - 1)}>
                            <Minus size={13} />
                          </button>
                          <span>{row.quantity}</span>
                          <button
                            type="button"
                            aria-label="Increase quantity"
                            onClick={() => setItemQuantity(row.liveItem!, row.quantity + 1)}>
                            <Plus size={13} />
                          </button>
                        </div>
                      ) : null}

                      <button
                        type="button"
                        aria-label="Remove item"
                        onClick={() => removeCartItem(row.menuItemId)}
                        style={{
                          border: 0,
                          background: 'transparent',
                          color: 'var(--red)',
                          padding: 6,
                          display: 'inline-flex',
                        }}>
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>

                <div
                  style={{
                    marginTop: 14,
                    padding: '12px 14px',
                    borderRadius: 14,
                    background: 'var(--bg)',
                    border: '1px solid var(--line)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}>
                  <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--muted)' }}>
                    Total Amount
                  </span>
                  <strong style={{ fontSize: 18, fontWeight: 900, color: 'var(--ink)' }}>
                    ₹{hydratedCart.totalAmount}
                  </strong>
                </div>

                <div
                  style={{
                    marginTop: 14,
                    padding: '12px 14px',
                    borderRadius: 14,
                    background: 'var(--bg)',
                    border: '1px solid var(--line)',
                    display: 'grid',
                    gap: 4,
                  }}>
                  <div
                    style={{
                      fontSize: 10.5,
                      fontWeight: 800,
                      letterSpacing: '0.06em',
                      textTransform: 'uppercase',
                      color: 'var(--muted)',
                    }}>
                    Pickup Details
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--ink)' }}>
                    {studentName || 'Student'}
                  </div>
                  {studentEmail && (
                    <div style={{ fontSize: 12.5, color: 'var(--muted)', fontWeight: 600 }}>
                      {studentEmail}
                    </div>
                  )}
                </div>

                <div
                  style={{
                    marginTop: 14,
                    padding: '11px 14px',
                    borderRadius: 14,
                    background: 'var(--accent-light)',
                    border: '1px solid var(--accent-border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}>
                  <div>
                    <div style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--accent)' }}>
                      Payment: Pay at Shop
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 2 }}>
                      Pay cash or UPI at the counter when picking up your order.
                    </div>
                  </div>
                  <Check size={17} color="var(--accent)" />
                </div>

                {checkoutError && <div className="snez-error-msg">{checkoutError}</div>}

                <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
                  <button
                    type="button"
                    className="snez-btn-secondary"
                    style={{ flex: 1 }}
                    onClick={() => setCart(EMPTY_CART)}>
                    Clear Cart
                  </button>
                  <button
                    type="submit"
                    className="snez-btn-primary"
                    disabled={!hydratedCart.canCheckout || placingOrder}
                    style={{ flex: 2 }}>
                    {placingOrder ? (
                      <span className="snez-spinner" />
                    ) : (
                      `Place Order · ₹${hydratedCart.totalAmount}`
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Switch Canteen Confirmation Modal */}
      {switchPromptItem && (
        <div className="snez-modal-overlay" role="dialog" aria-modal="true">
          <div className="snez-modal-card" style={{ textAlign: 'center' }}>
            <div
              className="snez-empty-icon"
              style={{ width: 52, height: 52, borderRadius: 16, margin: '0 auto 14px' }}>
              <AlertCircle size={24} />
            </div>
            <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: 'var(--ink)' }}>
              Replace cart items?
            </h3>
            <p style={{ margin: '10px 0 20px', fontSize: 13.5, lineHeight: 1.55, color: 'var(--muted)' }}>
              Your cart has items from{' '}
              <strong>{hydratedCart.canteen?.name ?? 'another canteen'}</strong>. Clear it to order{' '}
              <strong>{switchPromptItem.name}</strong> from{' '}
              <strong>{canteenById.get(switchPromptItem.canteenId)?.name ?? 'this canteen'}</strong>?
            </p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                className="snez-btn-secondary"
                style={{ flex: 1 }}
                onClick={() => setSwitchPromptItem(null)}>
                Keep Current
              </button>
              <button
                type="button"
                className="snez-btn-primary"
                style={{ flex: 1 }}
                onClick={confirmSwitchCanteen}>
                Switch Canteen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* My Orders & Live Pickup Token Modal */}
      {ordersModalOpen && (
        <div
          className="snez-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="My Campus Eats Orders">
          <div className="snez-modal-card snez-modal-wide">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                marginBottom: 16,
              }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: 'var(--ink)' }}>
                  {highlightedOrder ? 'Order Confirmed' : 'My Orders'}
                </h2>
                <p style={{ margin: '3px 0 0', fontSize: 12.5, color: 'var(--muted)' }}>
                  Live status updates automatically as the canteen prepares your food.
                </p>
              </div>
              <button
                type="button"
                className="snez-back-btn"
                aria-label="Close orders"
                onClick={() => {
                  setOrdersModalOpen(false);
                  setHighlightedOrder(null);
                }}>
                <X size={18} />
              </button>
            </div>

            {highlightedOrder && (
              <div
                style={{
                  padding: 16,
                  borderRadius: 18,
                  background: 'var(--accent-light)',
                  border: '1px solid var(--accent-border)',
                  marginBottom: 16,
                  textAlign: 'center',
                }}>
                <div style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--accent)' }}>
                  YOUR PICKUP TOKEN
                </div>
                <div
                  style={{
                    fontSize: 32,
                    fontWeight: 900,
                    letterSpacing: '0.14em',
                    color: 'var(--ink)',
                    marginTop: 4,
                  }}>
                  {highlightedOrder.pickupToken}
                </div>
                <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>
                  Show this token &amp; pay ₹{highlightedOrder.totalAmount} at{' '}
                  {highlightedOrder.canteenName ??
                    canteenById.get(highlightedOrder.canteenId)?.name ??
                    'the counter'}
                  .
                </div>
              </div>
            )}

            {orders.length === 0 ? (
              <div className="snez-empty-box" style={{ padding: 28 }}>
                <div className="snez-empty-icon">
                  <Clock size={22} />
                </div>
                <h3 className="snez-empty-title">No orders placed yet</h3>
                <p className="snez-empty-desc">
                  Add food from any open canteen to place your first Pay at Shop order.
                </p>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 12, maxHeight: 420, overflowY: 'auto' }}>
                {orders.map((order) => {
                  const statusBadge = orderStatusMeta[order.orderStatus];
                  const canteenName =
                    order.canteenName ?? canteenById.get(order.canteenId)?.name ?? 'Campus Canteen';
                  return (
                    <div key={order.id} className="snez-card" style={{ padding: 15 }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          justifyContent: 'space-between',
                          gap: 10,
                        }}>
                        <div>
                          <div style={{ fontSize: 14.5, fontWeight: 800, color: 'var(--ink)' }}>
                            {canteenName}
                          </div>
                          <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 2 }}>
                            {new Date(order.createdAt).toLocaleString()} · Token{' '}
                            <strong style={{ color: 'var(--ink)' }}>{order.pickupToken}</strong>
                          </div>
                        </div>
                        <span
                          style={{
                            borderRadius: 999,
                            padding: '4px 10px',
                            fontSize: 11,
                            fontWeight: 800,
                            background: statusBadge.bg,
                            color: statusBadge.color,
                            flexShrink: 0,
                          }}>
                          {statusBadge.label}
                        </span>
                      </div>

                      <div
                        style={{
                          marginTop: 10,
                          paddingTop: 10,
                          borderTop: '1px solid var(--line)',
                          display: 'grid',
                          gap: 4,
                        }}>
                        {order.items.map((item) => (
                          <div
                            key={item.id}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              fontSize: 12.5,
                              color: 'var(--ink)',
                            }}>
                            <span>
                              {item.quantity} × {item.itemName}
                            </span>
                            <span style={{ fontWeight: 700 }}>₹{item.subtotal}</span>
                          </div>
                        ))}
                      </div>

                      {order.rejectionReason && (
                        <div className="snez-error-msg" style={{ marginTop: 8 }}>
                          Note from canteen: {order.rejectionReason}
                        </div>
                      )}

                      <div
                        style={{
                          marginTop: 10,
                          paddingTop: 10,
                          borderTop: '1px solid var(--line)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          fontSize: 12.5,
                        }}>
                        <span style={{ color: 'var(--muted)', fontWeight: 700 }}>
                          Pay at Shop ·{' '}
                          <strong
                            style={{
                              color:
                                order.paymentStatus === 'paid' ? 'var(--green)' : 'var(--amber)',
                            }}>
                            {order.paymentStatus === 'paid' ? 'Paid' : 'Pending'}
                          </strong>
                        </span>
                        <strong style={{ fontSize: 14, color: 'var(--ink)' }}>
                          Total ₹{order.totalAmount}
                        </strong>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
