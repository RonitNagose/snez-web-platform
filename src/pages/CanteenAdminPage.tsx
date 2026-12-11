import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  ImagePlus,
  Layers,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShoppingBag,
  Store,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';

import {
  createMenuCategory,
  defaultFoodCategories,
  deleteMenuCategory,
  deleteMenuItem,
  fetchCanteenOrders,
  fetchMenuCategories,
  fetchMenuItems,
  saveMenuItem,
  subscribeToOrdersChanges,
  toggleMenuItemAvailability,
  updateCanteenDetails,
  updateMenuCategory,
  updateOrderAsCanteenOwner,
  uploadCanteenImage,
  type CampusCanteen,
  type FoodItem,
  type MenuCategoryRecord,
  type OrderRecord,
  type OrderStatus,
} from '@/data/food';
import { useAuth } from '@/hooks/use-auth';
import { useCanteenOwnerCheck } from '@/hooks/use-canteen-owner';
import { getFriendlyErrorMessage, mapAuthError } from '@/lib/error-handler';
import { supabase } from '@/lib/supabase';

type ShopSection = 'orders' | 'menu' | 'categories';

const statusBadgeMap: Record<OrderStatus, { label: string; bg: string; color: string }> = {
  pending: { label: 'New Order', bg: 'var(--amber-light)', color: 'var(--amber)' },
  accepted: { label: 'Accepted', bg: 'var(--accent-light)', color: 'var(--accent)' },
  preparing: { label: 'Preparing', bg: 'var(--accent-light)', color: 'var(--accent)' },
  ready: { label: 'Ready for Pickup', bg: 'var(--green-light)', color: 'var(--green)' },
  completed: { label: 'Completed', bg: 'var(--green-light)', color: 'var(--green)' },
  rejected: { label: 'Rejected', bg: 'var(--red-light)', color: 'var(--red)' },
  uncollected: { label: 'Uncollected', bg: 'var(--red-light)', color: 'var(--red)' },
};

function ShopkeeperLoginView({ onLoggedIn }: { onLoggedIn: () => void }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      setErrorMsg('Enter your shopkeeper email and password.');
      return;
    }

    setBusy(true);
    setErrorMsg(null);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (error) {
        setErrorMsg(mapAuthError(error.message, 'login'));
        return;
      }
      if (!data.session) {
        setErrorMsg('Could not start shopkeeper session.');
        return;
      }
      onLoggedIn();
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err, 'auth', 'Sign in failed.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="snez-auth-shell">
      <div className="snez-auth-glow-1" />
      <div className="snez-auth-glow-2" />

      <form className="snez-auth-card" noValidate onSubmit={(e) => void handleSubmit(e)}>
        <div className="snez-auth-top">
          <div className="snez-brand">
            <span className="snez-brand-mark">
              <img src="/images/snez-mark.png" alt="Snez logo" />
            </span>
            <span className="snez-brand-name">Snez Canteen</span>
          </div>
          <button
            type="button"
            className="snez-back-btn"
            aria-label="Go back"
            onClick={() => navigate('/welcome')}>
            <ArrowLeft size={18} />
          </button>
        </div>

        <span className="snez-auth-eyebrow snez-auth-eyebrow-pill">SHOPKEEPER PORTAL</span>
        <h1 className="snez-auth-title">
          Canteen Owner
          <br />
          Dashboard.
        </h1>
        <p className="snez-auth-subtitle">
          Sign in with the shopkeeper credentials provided by your campus admin to manage menus and
          live orders.
        </p>

        <div className="snez-form-stack">
          <div className="snez-field">
            <label htmlFor="owner-email">Owner Email</label>
            <input
              id="owner-email"
              type="email"
              autoComplete="email"
              className="snez-input"
              placeholder="canteen@college.edu"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setErrorMsg(null);
              }}
            />
          </div>
          <div className="snez-field">
            <label htmlFor="owner-password">Password</label>
            <div className="snez-password-wrap">
              <input
                id="owner-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setErrorMsg(null);
                }}
              />
              <button
                type="button"
                className="snez-eye-btn"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((v) => !v)}>
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
        </div>

        {errorMsg && <div className="snez-error-msg">{errorMsg}</div>}

        <button
          type="submit"
          disabled={busy}
          className="snez-btn-primary"
          style={{ width: '100%', marginTop: 22 }}>
          {busy ? <span className="snez-spinner" /> : 'Sign in to Canteen →'}
        </button>
      </form>
    </div>
  );
}

export function CanteenAdminPage() {
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const { isAuthenticated, isLoading, isOwner, owner, canteen, error, retry } =
    useCanteenOwnerCheck();

  if (isLoading) {
    return (
      <div className="snez-empty-box" style={{ marginTop: 40 }}>
        <div className="snez-empty-icon">
          <span className="snez-spinner" />
        </div>
        <h2 className="snez-empty-title">Loading Shopkeeper Dashboard…</h2>
        <p className="snez-empty-desc">Verifying your assigned canteen account.</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <ShopkeeperLoginView onLoggedIn={retry} />;
  }

  if (error) {
    return (
      <div className="snez-empty-box" style={{ marginTop: 40 }}>
        <div className="snez-empty-icon">
          <ShieldAlert size={24} />
        </div>
        <h2 className="snez-empty-title">Could not verify shopkeeper access</h2>
        <p className="snez-empty-desc">{error}</p>
        <button type="button" className="snez-btn-primary" style={{ marginTop: 18 }} onClick={retry}>
          Try again
        </button>
      </div>
    );
  }

  if (!isOwner) {
    return (
      <div className="snez-empty-box" style={{ marginTop: 40 }}>
        <div className="snez-empty-icon">
          <ShieldAlert size={24} />
        </div>
        <h2 className="snez-empty-title">Canteen owner access required</h2>
        <p className="snez-empty-desc">
          This account is not registered as a Campus Eats canteen owner.
        </p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 18 }}>
          <button type="button" className="snez-btn-secondary" onClick={() => navigate('/')}>
            Back to Home
          </button>
          <button
            type="button"
            className="snez-btn-primary"
            onClick={() => void signOut()}>
            Sign out &amp; Switch Account
          </button>
        </div>
      </div>
    );
  }

  if (owner && !owner.isActive) {
    return (
      <div className="snez-empty-box" style={{ marginTop: 40 }}>
        <div className="snez-empty-icon">
          <ShieldAlert size={24} />
        </div>
        <h2 className="snez-empty-title">Owner account deactivated</h2>
        <p className="snez-empty-desc">
          Your canteen owner access is currently paused by the Super Admin.
        </p>
        <button
          type="button"
          className="snez-btn-secondary"
          style={{ marginTop: 18 }}
          onClick={() => void signOut()}>
          Sign out
        </button>
      </div>
    );
  }

  if (!canteen) {
    return (
      <div className="snez-empty-box" style={{ marginTop: 40 }}>
        <div className="snez-empty-icon">
          <Store size={24} />
        </div>
        <h2 className="snez-empty-title">No canteen assigned yet</h2>
        <p className="snez-empty-desc">
          Ask the Super Admin to assign your account to a campus canteen.
        </p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 18 }}>
          <button type="button" className="snez-btn-secondary" onClick={retry}>
            Refresh
          </button>
          <button type="button" className="snez-btn-primary" onClick={() => void signOut()}>
            Sign out
          </button>
        </div>
      </div>
    );
  }

  return <CanteenWorkspace initialCanteen={canteen} ownerName={owner?.fullName ?? 'Shopkeeper'} />;
}

function CanteenWorkspace({
  initialCanteen,
  ownerName,
}: {
  initialCanteen: CampusCanteen;
  ownerName: string;
}) {
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const [canteen, setCanteen] = useState<CampusCanteen>(initialCanteen);
  const [section, setSection] = useState<ShopSection>('orders');
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [menuItems, setMenuItems] = useState<FoodItem[]>([]);
  const [categories, setCategories] = useState<MenuCategoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [errorNotice, setErrorNotice] = useState('');

  const [prepInput, setPrepInput] = useState(initialCanteen.preparationTime);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setCanteen(initialCanteen);
    setPrepInput(initialCanteen.preparationTime);
  }, [initialCanteen]);

  const loadWorkspaceData = useCallback(
    async (showSpinner = false) => {
      if (showSpinner) setLoading(true);
      try {
        const [orderList, itemList, categoryList] = await Promise.all([
          fetchCanteenOrders(canteen.id),
          fetchMenuItems(canteen.id),
          fetchMenuCategories(canteen.id),
        ]);
        setOrders(orderList);
        setMenuItems(itemList);
        setCategories(categoryList);
      } catch (err) {
        setErrorNotice(getFriendlyErrorMessage(err, 'loading', 'Could not load canteen data.'));
      } finally {
        if (showSpinner) setLoading(false);
      }
    },
    [canteen.id],
  );

  useEffect(() => {
    void loadWorkspaceData(true);

    const unsubOrders = subscribeToOrdersChanges(
      { column: 'canteen_id', value: canteen.id },
      () => {
        void fetchCanteenOrders(canteen.id)
          .then(setOrders)
          .catch((err) => console.error('Realtime order sync error:', err));
      },
    );

    return () => {
      unsubOrders();
    };
  }, [canteen.id, loadWorkspaceData]);

  const toggleCanteenOpen = async () => {
    setSavingSettings(true);
    setErrorNotice('');
    try {
      const updated = await updateCanteenDetails(canteen.id, { isOpen: !canteen.isOpen });
      setCanteen(updated);
      setNotice(
        updated.isOpen
          ? `${updated.name} is now Open for student orders.`
          : `${updated.name} is now Closed. Student checkout is paused.`,
      );
    } catch (err) {
      setErrorNotice(getFriendlyErrorMessage(err, 'save', 'Could not update canteen status.'));
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSavePrepTime = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = prepInput.trim();
    if (!cleaned) return;
    setSavingSettings(true);
    setErrorNotice('');
    try {
      const updated = await updateCanteenDetails(canteen.id, { preparationTime: cleaned });
      setCanteen(updated);
      setNotice(`Preparation time updated to "${updated.preparationTime}".`);
    } catch (err) {
      setErrorNotice(getFriendlyErrorMessage(err, 'save', 'Could not update preparation time.'));
    } finally {
      setSavingSettings(false);
    }
  };

  const pendingCount = orders.filter((o) => o.orderStatus === 'pending').length;
  const activeKitchenCount = orders.filter((o) =>
    ['accepted', 'preparing'].includes(o.orderStatus),
  ).length;
  const readyCount = orders.filter((o) => o.orderStatus === 'ready').length;
  const availableItemsCount = menuItems.filter((m) => m.isAvailable).length;

  return (
    <div>
      <div className="snez-page-header" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <button
            type="button"
            className="snez-back-btn"
            aria-label="Go to student Campus Eats"
            onClick={() => navigate('/food')}>
            <ArrowLeft size={19} />
          </button>
          <div>
            <h1 className="snez-page-title">{canteen.name} Dashboard</h1>
            <p className="snez-page-subtitle">
              Signed in as {ownerName} · Live menu &amp; order console
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <button
            type="button"
            className="snez-icon-btn"
            aria-label="Refresh canteen data"
            onClick={() => void loadWorkspaceData(false)}>
            <RefreshCw size={17} />
          </button>
          <button
            type="button"
            className="snez-chip"
            style={{ color: 'var(--red)' }}
            onClick={() => void signOut()}>
            <LogOut size={15} />
            <span>Logout</span>
          </button>
        </div>
      </div>

      {/* Assigned Canteen Status & Quick Settings Card */}
      <div className="snez-admin-banner" style={{ flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, minWidth: 220, flex: 1 }}>
          {canteen.imageUrl ? (
            <img
              src={canteen.imageUrl}
              alt={canteen.name}
              style={{
                width: 66,
                height: 66,
                borderRadius: 18,
                objectFit: 'cover',
                border: '2px solid rgba(255,255,255,0.28)',
                flexShrink: 0,
              }}
            />
          ) : (
            <div
              style={{
                width: 66,
                height: 66,
                borderRadius: 18,
                background: 'rgba(255,255,255,0.16)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}>
              <Store size={28} />
            </div>
          )}
          <div>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 10.5,
                fontWeight: 800,
                letterSpacing: '0.08em',
                background: canteen.isOpen ? 'rgba(34, 197, 94, 0.25)' : 'rgba(239, 68, 68, 0.28)',
                padding: '4px 10px',
                borderRadius: 999,
              }}>
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: '50%',
                  background: canteen.isOpen ? '#4ade80' : '#fca5a5',
                }}
              />
              {canteen.isOpen ? 'OPEN FOR ORDERS' : 'CANTEEN CLOSED'}
            </span>
            <h2 style={{ margin: '8px 0 3px', fontSize: 22, fontWeight: 800 }}>{canteen.name}</h2>
            <p style={{ margin: 0, fontSize: 12.5, opacity: 0.88 }}>
              Prep time: {canteen.preparationTime} · {availableItemsCount}/{menuItems.length} items
              available
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          <form
            onSubmit={(e) => void handleSavePrepTime(e)}
            style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <input
              type="text"
              aria-label="Canteen preparation time"
              placeholder="e.g. 15–20 min"
              value={prepInput}
              onChange={(e) => setPrepInput(e.target.value)}
              style={{
                height: 40,
                width: 138,
                borderRadius: 12,
                border: '1px solid rgba(255,255,255,0.28)',
                background: 'rgba(255,255,255,0.14)',
                color: '#fff',
                padding: '0 12px',
                fontSize: 13,
                fontWeight: 700,
              }}
            />
            <button
              type="submit"
              disabled={savingSettings}
              style={{
                height: 40,
                borderRadius: 12,
                border: 0,
                background: 'rgba(255,255,255,0.2)',
                color: '#fff',
                padding: '0 12px',
                fontSize: 12.5,
                fontWeight: 800,
              }}>
              Save Time
            </button>
          </form>

          <button
            type="button"
            disabled={savingSettings}
            onClick={() => void toggleCanteenOpen()}
            style={{
              minHeight: 42,
              borderRadius: 13,
              border: 0,
              background: '#ffffff',
              color: canteen.isOpen ? 'var(--red)' : 'var(--green)',
              fontWeight: 800,
              fontSize: 13,
              padding: '0 16px',
            }}>
            {canteen.isOpen ? 'Close Canteen' : 'Open Canteen'}
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="snez-admin-stats">
        {[
          { label: 'Incoming Orders', value: loading ? '—' : pendingCount, target: 'orders' as const },
          { label: 'Accepted / Preparing', value: loading ? '—' : activeKitchenCount, target: 'orders' as const },
          { label: 'Ready for Pickup', value: loading ? '—' : readyCount, target: 'orders' as const },
          { label: 'Menu Items', value: loading ? '—' : menuItems.length, target: 'menu' as const },
        ].map((stat) => (
          <button
            key={stat.label}
            type="button"
            className="snez-stat-card"
            onClick={() => setSection(stat.target)}>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--muted)' }}>{stat.label}</span>
            <strong style={{ fontSize: 28, fontWeight: 900, color: 'var(--ink)' }}>
              {stat.value}
            </strong>
          </button>
        ))}
      </div>

      {/* Navigation Tabs */}
      <div className="snez-chips-row" style={{ marginBottom: 18 }}>
        <button
          type="button"
          className={`snez-chip ${section === 'orders' ? 'active' : ''}`}
          onClick={() => setSection('orders')}>
          <ShoppingBag size={15} />
          <span>Orders ({pendingCount + activeKitchenCount + readyCount})</span>
        </button>
        <button
          type="button"
          className={`snez-chip ${section === 'menu' ? 'active' : ''}`}
          onClick={() => setSection('menu')}>
          <Utensils size={15} />
          <span>Menu Items ({menuItems.length})</span>
        </button>
        <button
          type="button"
          className={`snez-chip ${section === 'categories' ? 'active' : ''}`}
          onClick={() => setSection('categories')}>
          <Layers size={15} />
          <span>Categories ({categories.length})</span>
        </button>
      </div>

      {notice && (
        <div
          className="snez-success-msg"
          style={{
            marginBottom: 16,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}>
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice('')}
            style={{ border: 0, background: 'transparent', color: 'inherit' }}>
            <X size={16} />
          </button>
        </div>
      )}

      {errorNotice && (
        <div
          className="snez-error-msg"
          style={{
            marginBottom: 16,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}>
          <span>{errorNotice}</span>
          <button
            type="button"
            onClick={() => setErrorNotice('')}
            style={{ border: 0, background: 'transparent', color: 'inherit' }}>
            <X size={16} />
          </button>
        </div>
      )}

      {section === 'orders' && (
        <ShopOrdersSection
          orders={orders}
          loading={loading}
          onUpdated={(updatedOrder, msg) => {
            setOrders((curr) => curr.map((o) => (o.id === updatedOrder.id ? updatedOrder : o)));
            setNotice(msg);
          }}
          onError={setErrorNotice}
        />
      )}

      {section === 'menu' && (
        <ShopMenuSection
          canteenId={canteen.id}
          items={menuItems}
          categories={categories}
          loading={loading}
          onItemsChanged={setMenuItems}
          onCategoriesRefresh={() => void loadWorkspaceData(false)}
          onNotice={setNotice}
          onError={setErrorNotice}
        />
      )}

      {section === 'categories' && (
        <ShopCategoriesSection
          canteenId={canteen.id}
          categories={categories}
          onCategoriesChanged={setCategories}
          onMenuRefresh={() => void loadWorkspaceData(false)}
          onNotice={setNotice}
          onError={setErrorNotice}
        />
      )}
    </div>
  );
}

// ── Orders Management Section ────────────────────────────────────────────────

function ShopOrdersSection({
  orders,
  loading,
  onUpdated,
  onError,
}: {
  orders: OrderRecord[];
  loading: boolean;
  onUpdated: (order: OrderRecord, message: string) => void;
  onError: (msg: string) => void;
}) {
  const [filter, setFilter] = useState<'active' | 'completed' | 'other' | 'all'>('active');
  const [busyId, setBusyId] = useState('');
  const [completingOrder, setCompletingOrder] = useState<OrderRecord | null>(null);
  const [rejectingOrder, setRejectingOrder] = useState<OrderRecord | null>(null);

  const filtered = useMemo(() => {
    return orders.filter((order) => {
      if (filter === 'active') {
        return ['pending', 'accepted', 'preparing', 'ready'].includes(order.orderStatus);
      }
      if (filter === 'completed') return order.orderStatus === 'completed';
      if (filter === 'other') return ['rejected', 'uncollected'].includes(order.orderStatus);
      return true;
    });
  }, [filter, orders]);

  const runAction = async (
    order: OrderRecord,
    action: 'accept' | 'preparing' | 'ready' | 'confirm_payment' | 'uncollected',
    successMessage: string,
  ) => {
    setBusyId(order.id);
    onError('');
    try {
      const updated = await updateOrderAsCanteenOwner({ orderId: order.id, action });
      onUpdated(updated, successMessage);
    } catch (err) {
      onError(getFriendlyErrorMessage(err, 'save', 'Could not update order status.'));
    } finally {
      setBusyId('');
    }
  };

  return (
    <div>
      <div className="snez-chips-row" style={{ marginBottom: 16 }}>
        {(
          [
            ['active', 'Active'],
            ['completed', 'Completed'],
            ['other', 'Rejected / Uncollected'],
            ['all', 'All Orders'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`snez-chip ${filter === key ? 'active' : ''}`}
            onClick={() => setFilter(key)}>
            <span>{label}</span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="snez-empty-box">
          <span className="snez-spinner" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="snez-empty-box">
          <div className="snez-empty-icon">
            <Clock size={22} />
          </div>
          <h3 className="snez-empty-title">No orders in this view</h3>
          <p className="snez-empty-desc">
            New student orders appear here automatically in real time.
          </p>
        </div>
      ) : (
        <div className="snez-materials-list">
          {filtered.map((order) => {
            const badge = statusBadgeMap[order.orderStatus];
            const isBusy = busyId === order.id;

            return (
              <div key={order.id} className="snez-card" style={{ padding: 16 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}>
                  <div>
                    <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--ink)' }}>
                      {order.studentName}
                    </div>
                    {order.studentEmail && (
                      <div style={{ fontSize: 12, color: 'var(--accent)', fontWeight: 600, marginTop: 1 }}>
                        {order.studentEmail}
                      </div>
                    )}
                    <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
                      {new Date(order.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}{' '}
                      {order.studentPhone ? `· ${order.studentPhone}` : ''}
                    </div>
                  </div>
                  <span
                    style={{
                      borderRadius: 999,
                      padding: '4px 10px',
                      fontSize: 11,
                      fontWeight: 800,
                      background: badge.bg,
                      color: badge.color,
                    }}>
                    {badge.label}
                  </span>
                </div>

                <div
                  style={{
                    marginTop: 10,
                    padding: '10px 12px',
                    borderRadius: 12,
                    background: 'var(--bg)',
                    display: 'grid',
                    gap: 4,
                  }}>
                  {order.items.map((item) => (
                    <div
                      key={item.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: 13,
                        color: 'var(--ink)',
                      }}>
                      <span>
                        <strong>{item.quantity} ×</strong> {item.itemName}
                      </span>
                      <span style={{ fontWeight: 700 }}>₹{item.subtotal}</span>
                    </div>
                  ))}
                </div>

                {order.pickupNote && (
                  <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 8 }}>
                    Note: <strong style={{ color: 'var(--ink)' }}>{order.pickupNote}</strong>
                  </div>
                )}

                <div
                  style={{
                    marginTop: 10,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: 12.5,
                  }}>
                  <span style={{ color: 'var(--muted)', fontWeight: 700 }}>
                    Pay at Shop:{' '}
                    <strong
                      style={{
                        color: order.paymentStatus === 'paid' ? 'var(--green)' : 'var(--amber)',
                      }}>
                      {order.paymentStatus === 'paid' ? 'Paid' : 'Pending Counter Payment'}
                    </strong>
                  </span>
                  <strong style={{ fontSize: 16, color: 'var(--ink)' }}>
                    ₹{order.totalAmount}
                  </strong>
                </div>

                {/* Action buttons based on current order_status */}
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
                  {order.orderStatus === 'pending' && (
                    <>
                      <button
                        type="button"
                        disabled={isBusy}
                        className="snez-btn-primary"
                        style={{ flex: 1, minHeight: 40, fontSize: 13 }}
                        onClick={() =>
                          void runAction(order, 'accept', `Order from ${order.studentName} accepted.`)
                        }>
                        Accept Order
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        className="snez-btn-secondary"
                        style={{ minHeight: 40, fontSize: 13, color: 'var(--red)' }}
                        onClick={() => setRejectingOrder(order)}>
                        Reject
                      </button>
                    </>
                  )}

                  {order.orderStatus === 'accepted' && (
                    <>
                      <button
                        type="button"
                        disabled={isBusy}
                        className="snez-btn-primary"
                        style={{ flex: 1, minHeight: 40, fontSize: 13 }}
                        onClick={() =>
                          void runAction(
                            order,
                            'preparing',
                            `Order for ${order.studentName} marked Preparing.`,
                          )
                        }>
                        Mark Preparing
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        className="snez-btn-secondary"
                        style={{ minHeight: 40, fontSize: 13, color: 'var(--red)' }}
                        onClick={() => setRejectingOrder(order)}>
                        Reject
                      </button>
                    </>
                  )}

                  {order.orderStatus === 'preparing' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      className="snez-btn-primary"
                      style={{ flex: 1, minHeight: 40, fontSize: 13 }}
                      onClick={() =>
                        void runAction(
                          order,
                          'ready',
                          `Order for ${order.studentName} is Ready for pickup.`,
                        )
                      }>
                      Mark Ready for Pickup
                    </button>
                  )}

                  {order.orderStatus === 'ready' && (
                    <>
                      {order.paymentStatus !== 'paid' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          className="snez-chip"
                          style={{ minHeight: 40 }}
                          onClick={() =>
                            void runAction(
                              order,
                              'confirm_payment',
                              `Confirmed ₹${order.totalAmount} counter payment.`,
                            )
                          }>
                          <CheckCircle2 size={14} /> Confirm Payment
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        className="snez-btn-primary"
                        style={{ flex: 1, minHeight: 40, fontSize: 13 }}
                        onClick={() => setCompletingOrder(order)}>
                        Verify Token &amp; Complete
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        className="snez-chip"
                        style={{ minHeight: 40, color: 'var(--muted)' }}
                        onClick={() =>
                          void runAction(
                            order,
                            'uncollected',
                            `Order for ${order.studentName} marked uncollected.`,
                          )
                        }>
                        Uncollected
                      </button>
                    </>
                  )}

                  {order.orderStatus === 'completed' && (
                    <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--green)' }}>
                      Verified pickup · Token {order.pickupToken}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {completingOrder && (
        <CompleteOrderModal
          order={completingOrder}
          onClose={() => setCompletingOrder(null)}
          onCompleted={(updated) => {
            setCompletingOrder(null);
            onUpdated(updated, `Order completed and verified for ${updated.studentName}.`);
          }}
        />
      )}

      {rejectingOrder && (
        <RejectOrderModal
          order={rejectingOrder}
          onClose={() => setRejectingOrder(null)}
          onRejected={(updated) => {
            setRejectingOrder(null);
            onUpdated(updated, `Order from ${updated.studentName} rejected.`);
          }}
        />
      )}
    </div>
  );
}

function CompleteOrderModal({
  order,
  onClose,
  onCompleted,
}: {
  order: OrderRecord;
  onClose: () => void;
  onCompleted: (updated: OrderRecord) => void;
}) {
  const [tokenInput, setTokenInput] = useState('');
  const [paymentConfirmed, setPaymentConfirmed] = useState(order.paymentStatus === 'paid');
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const handleComplete = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setErrorMsg('');

    if (!tokenInput.trim()) {
      setErrorMsg('Enter the student pickup token.');
      return;
    }
    if (!paymentConfirmed) {
      setErrorMsg('Confirm cash or UPI payment received at the counter.');
      return;
    }

    setBusy(true);
    try {
      const updated = await updateOrderAsCanteenOwner({
        orderId: order.id,
        action: 'complete',
        pickupToken: tokenInput.trim(),
        paymentConfirmed: true,
      });
      onCompleted(updated);
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err, 'save', 'Could not complete order.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="snez-modal-overlay" role="dialog" aria-modal="true">
      <div className="snez-modal-card">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 14,
          }}>
          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: 'var(--ink)' }}>
            Verify Pickup &amp; Complete
          </h3>
          <button type="button" className="snez-back-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <p style={{ margin: '0 0 16px', fontSize: 13, color: 'var(--muted)', lineHeight: 1.5 }}>
          Ask <strong>{order.studentName}</strong> for their 6-digit pickup token and collect{' '}
          <strong>₹{order.totalAmount}</strong> (cash or UPI) at the counter.
        </p>

        <form onSubmit={(e) => void handleComplete(e)}>
          <div className="snez-field">
            <label htmlFor="verify-token">Student Pickup Token</label>
            <input
              id="verify-token"
              type="text"
              className="snez-input"
              placeholder="Enter 6-digit token"
              value={tokenInput}
              onChange={(e) => {
                setTokenInput(e.target.value);
                setErrorMsg('');
              }}
            />
          </div>

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              marginTop: 14,
              fontSize: 13,
              fontWeight: 700,
              color: 'var(--ink)',
              cursor: 'pointer',
            }}>
            <input
              type="checkbox"
              checked={paymentConfirmed}
              onChange={(e) => {
                setPaymentConfirmed(e.target.checked);
                setErrorMsg('');
              }}
              style={{ width: 18, height: 18, accentColor: 'var(--accent)' }}
            />
            <span>Cash or UPI payment (₹{order.totalAmount}) received at counter</span>
          </label>

          {errorMsg && <div className="snez-error-msg">{errorMsg}</div>}

          <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
            <button type="button" className="snez-btn-secondary" style={{ flex: 1 }} onClick={onClose}>
              Cancel
            </button>
            <button type="submit" disabled={busy} className="snez-btn-primary" style={{ flex: 1 }}>
              {busy ? <span className="snez-spinner" /> : 'Complete Order'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function RejectOrderModal({
  order,
  onClose,
  onRejected,
}: {
  order: OrderRecord;
  onClose: () => void;
  onRejected: (updated: OrderRecord) => void;
}) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleReject = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErrorMsg('');
    try {
      const updated = await updateOrderAsCanteenOwner({
        orderId: order.id,
        action: 'reject',
        rejectionReason: reason.trim() || undefined,
      });
      onRejected(updated);
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err, 'save', 'Could not reject order.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="snez-modal-overlay" role="dialog" aria-modal="true">
      <div className="snez-modal-card">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 12,
          }}>
          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: 'var(--ink)' }}>
            Reject Order
          </h3>
          <button type="button" className="snez-back-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <form onSubmit={(e) => void handleReject(e)}>
          <div className="snez-field">
            <label htmlFor="reject-reason">Reason (shown to student, optional)</label>
            <input
              id="reject-reason"
              type="text"
              className="snez-input"
              placeholder="e.g. Ingredient ran out"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
          {errorMsg && <div className="snez-error-msg">{errorMsg}</div>}
          <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
            <button type="button" className="snez-btn-secondary" style={{ flex: 1 }} onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="snez-btn-primary"
              style={{ flex: 1, background: 'var(--red)' }}>
              {busy ? <span className="snez-spinner" /> : 'Confirm Reject'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Menu Items Section ───────────────────────────────────────────────────────

function ShopMenuSection({
  canteenId,
  items,
  categories,
  loading,
  onItemsChanged,
  onCategoriesRefresh,
  onNotice,
  onError,
}: {
  canteenId: string;
  items: FoodItem[];
  categories: MenuCategoryRecord[];
  loading: boolean;
  onItemsChanged: (next: FoodItem[]) => void;
  onCategoriesRefresh: () => void;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [editingItem, setEditingItem] = useState<FoodItem | null>(null);
  const [addingNew, setAddingNew] = useState(false);
  const [busyId, setBusyId] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter(
      (i) => !q || `${i.name} ${i.category} ${i.description}`.toLowerCase().includes(q),
    );
  }, [items, search]);

  const handleToggleStock = async (item: FoodItem) => {
    setBusyId(item.id);
    onError('');
    try {
      const updated = await toggleMenuItemAvailability(item.id, !item.isAvailable);
      onItemsChanged(items.map((row) => (row.id === updated.id ? updated : row)));
      onNotice(
        updated.isAvailable
          ? `"${updated.name}" is now Available.`
          : `"${updated.name}" marked Sold Out.`,
      );
    } catch (err) {
      onError(getFriendlyErrorMessage(err, 'save', 'Could not update item status.'));
    } finally {
      setBusyId('');
    }
  };

  const handleDelete = async (item: FoodItem) => {
    if (!window.confirm(`Delete "${item.name}" from your menu? Past orders keep their snapshots.`)) {
      return;
    }
    setBusyId(item.id);
    onError('');
    try {
      await deleteMenuItem(item.id);
      onItemsChanged(items.filter((row) => row.id !== item.id));
      onNotice(`Deleted "${item.name}".`);
    } catch (err) {
      onError(getFriendlyErrorMessage(err, 'delete', 'Could not delete item.'));
    } finally {
      setBusyId('');
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
        <div className="snez-searchbar" style={{ flex: 1, minWidth: 220 }}>
          <Search size={18} color="var(--muted)" />
          <input
            type="text"
            placeholder="Search menu items..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <button type="button" className="snez-btn-primary" onClick={() => setAddingNew(true)}>
          <Plus size={17} /> Add Food Item
        </button>
      </div>

      {loading ? (
        <div className="snez-empty-box">
          <span className="snez-spinner" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="snez-empty-box">
          <h3 className="snez-empty-title">No menu items yet</h3>
          <p className="snez-empty-desc">
            Add your first dish — it appears immediately in Campus Eats for students.
          </p>
        </div>
      ) : (
        <div className="snez-materials-list">
          {filtered.map((item) => (
            <div key={item.id} className="snez-card" style={{ padding: 15 }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                {item.image ? (
                  <img
                    src={item.image}
                    alt={item.name}
                    style={{
                      width: 64,
                      height: 64,
                      borderRadius: 14,
                      objectFit: 'cover',
                      flexShrink: 0,
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: 64,
                      height: 64,
                      borderRadius: 14,
                      background: 'var(--accent-light)',
                      color: 'var(--accent)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}>
                    <Utensils size={22} />
                  </div>
                )}

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--ink)' }}>
                    {item.name}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--accent)', fontWeight: 700, marginTop: 2 }}>
                    ₹{item.price} · {item.category}
                    {item.preparationTime ? ` · ${item.preparationTime}` : ''}
                  </div>
                  {item.description && (
                    <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 3 }}>
                      {item.description}
                    </div>
                  )}
                </div>

                <span
                  style={{
                    borderRadius: 999,
                    padding: '4px 10px',
                    fontSize: 11,
                    fontWeight: 800,
                    background: item.isAvailable ? 'var(--green-light)' : 'var(--red-light)',
                    color: item.isAvailable ? 'var(--green)' : 'var(--red)',
                  }}>
                  {item.isAvailable ? 'Available' : 'Sold Out'}
                </span>
              </div>

              <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  disabled={busyId === item.id}
                  className="snez-chip"
                  style={{ flex: 1, justifyContent: 'center' }}
                  onClick={() => void handleToggleStock(item)}>
                  {item.isAvailable ? 'Mark Sold Out' : 'Mark Available'}
                </button>
                <button
                  type="button"
                  className="snez-chip"
                  onClick={() => setEditingItem(item)}>
                  <Pencil size={14} /> Edit
                </button>
                <button
                  type="button"
                  disabled={busyId === item.id}
                  className="snez-chip"
                  style={{ color: 'var(--red)' }}
                  onClick={() => void handleDelete(item)}>
                  <Trash2 size={14} /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {(addingNew || editingItem) && (
        <MenuItemModal
          canteenId={canteenId}
          item={editingItem}
          categories={categories}
          onClose={() => {
            setAddingNew(false);
            setEditingItem(null);
          }}
          onSaved={(saved) => {
            if (editingItem) {
              onItemsChanged(items.map((row) => (row.id === saved.id ? saved : row)));
              onNotice(`Updated "${saved.name}".`);
            } else {
              onItemsChanged([saved, ...items]);
              onNotice(`Added "${saved.name}" to live menu.`);
            }
            onCategoriesRefresh();
            setAddingNew(false);
            setEditingItem(null);
          }}
        />
      )}
    </div>
  );
}

function MenuItemModal({
  canteenId,
  item,
  categories,
  onClose,
  onSaved,
}: {
  canteenId: string;
  item: FoodItem | null;
  categories: MenuCategoryRecord[];
  onClose: () => void;
  onSaved: (saved: FoodItem) => void;
}) {
  const categoryOptions = useMemo(() => {
    const names = new Set<string>(categories.map((c) => c.name));
    for (const def of defaultFoodCategories) names.add(def);
    return Array.from(names);
  }, [categories]);

  const [name, setName] = useState(item?.name ?? '');
  const [description, setDescription] = useState(item?.description ?? '');
  const [price, setPrice] = useState(item ? String(item.price) : '');
  const [categoryName, setCategoryName] = useState(item?.category ?? categoryOptions[0] ?? 'Snacks');
  const [prepTime, setPrepTime] = useState(item?.preparationTime ?? '');
  const [imageUrl, setImageUrl] = useState(item?.image ?? '');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [isAvailable, setIsAvailable] = useState(item?.isAvailable ?? true);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setErrorMsg('');

    const numericPrice = Number(price);
    if (name.trim().length < 2) {
      setErrorMsg('Enter an item name (at least 2 characters).');
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setErrorMsg('Enter a valid price greater than 0.');
      return;
    }
    if (!categoryName.trim()) {
      setErrorMsg('Select or enter a category.');
      return;
    }

    setBusy(true);
    try {
      let finalImageUrl = imageUrl.trim();
      if (imageFile) {
        finalImageUrl = await uploadCanteenImage(canteenId, imageFile);
      }

      const matchingCategory = categories.find(
        (c) => c.name.toLowerCase() === categoryName.trim().toLowerCase(),
      );

      const saved = await saveMenuItem({
        id: item?.id,
        canteenId,
        categoryId: matchingCategory?.id ?? null,
        categoryName: categoryName.trim(),
        name: name.trim(),
        description: description.trim(),
        price: numericPrice,
        imageUrl: finalImageUrl,
        isAvailable,
        preparationTime: prepTime.trim() || null,
      });

      onSaved(saved);
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err, 'save', 'Could not save menu item.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="snez-modal-overlay" role="dialog" aria-modal="true">
      <div className="snez-modal-card snez-modal-wide">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 16,
          }}>
          <h3 style={{ margin: 0, fontSize: 19, fontWeight: 800, color: 'var(--ink)' }}>
            {item ? 'Edit Food Item' : 'Add Food Item'}
          </h3>
          <button type="button" className="snez-back-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)}>
          <div className="snez-form-stack" style={{ gap: 12 }}>
            <div className="snez-field">
              <label htmlFor="item-name">Food Name</label>
              <input
                id="item-name"
                type="text"
                className="snez-input"
                placeholder="e.g. Paneer Tikka Sandwich"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div className="snez-field">
                <label htmlFor="item-price">Price (₹)</label>
                <input
                  id="item-price"
                  type="number"
                  step="0.5"
                  min="1"
                  className="snez-input"
                  placeholder="90"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                />
              </div>

              <div className="snez-field">
                <label htmlFor="item-category">Category</label>
                <select
                  id="item-category"
                  className="snez-input"
                  value={categoryName}
                  onChange={(e) => setCategoryName(e.target.value)}>
                  {categoryOptions.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="snez-field">
              <label htmlFor="item-desc">Description</label>
              <input
                id="item-desc"
                type="text"
                className="snez-input"
                placeholder="Short description shown on student card"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="snez-field">
              <label htmlFor="item-prep">Preparation Time (optional)</label>
              <input
                id="item-prep"
                type="text"
                className="snez-input"
                placeholder="e.g. 10–15 min"
                value={prepTime}
                onChange={(e) => setPrepTime(e.target.value)}
              />
            </div>

            <div className="snez-field">
              <label htmlFor="item-image-file">Upload Food Image</label>
              <label
                htmlFor="item-image-file"
                className="snez-input"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  cursor: 'pointer',
                  paddingTop: 12,
                  paddingBottom: 12,
                }}>
                <ImagePlus size={18} color="var(--accent)" />
                <span style={{ fontSize: 13, color: imageFile ? 'var(--ink)' : 'var(--muted)' }}>
                  {imageFile ? imageFile.name : 'Choose image file (JPG, PNG, WebP)'}
                </span>
              </label>
              <input
                id="item-image-file"
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
              />
            </div>

            <div className="snez-field">
              <label htmlFor="item-image-url">Or Image URL</label>
              <input
                id="item-image-url"
                type="url"
                className="snez-input"
                placeholder="https://..."
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
              />
            </div>

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                fontSize: 13,
                fontWeight: 700,
                color: 'var(--ink)',
                cursor: 'pointer',
              }}>
              <input
                type="checkbox"
                checked={isAvailable}
                onChange={(e) => setIsAvailable(e.target.checked)}
                style={{ width: 18, height: 18, accentColor: 'var(--accent)' }}
              />
              <span>Available for ordering (uncheck to mark Sold Out)</span>
            </label>
          </div>

          {errorMsg && <div className="snez-error-msg">{errorMsg}</div>}

          <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
            <button type="button" className="snez-btn-secondary" style={{ flex: 1 }} onClick={onClose}>
              Cancel
            </button>
            <button type="submit" disabled={busy} className="snez-btn-primary" style={{ flex: 1 }}>
              {busy ? <span className="snez-spinner" /> : item ? 'Save Changes' : 'Add Item'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Categories Management Section ────────────────────────────────────────────

function ShopCategoriesSection({
  canteenId,
  categories,
  onCategoriesChanged,
  onMenuRefresh,
  onNotice,
  onError,
}: {
  canteenId: string;
  categories: MenuCategoryRecord[];
  onCategoriesChanged: (next: MenuCategoryRecord[]) => void;
  onMenuRefresh: () => void;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const [newName, setNewName] = useState('');
  const [busy, setBusy] = useState(false);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = newName.trim();
    if (cleaned.length < 2 || busy) return;
    setBusy(true);
    onError('');
    try {
      const created = await createMenuCategory(canteenId, cleaned, categories.length + 1);
      onCategoriesChanged([...categories, created]);
      setNewName('');
      onNotice(`Category "${created.name}" added.`);
    } catch (err) {
      onError(getFriendlyErrorMessage(err, 'save', 'Could not create category.'));
    } finally {
      setBusy(false);
    }
  };

  const handleRename = async (cat: MenuCategoryRecord) => {
    const next = window.prompt('Rename category:', cat.name)?.trim();
    if (!next || next === cat.name) return;
    onError('');
    try {
      const updated = await updateMenuCategory(cat.id, canteenId, cat.name, next);
      onCategoriesChanged(categories.map((c) => (c.id === updated.id ? updated : c)));
      onMenuRefresh();
      onNotice(`Renamed category to "${updated.name}".`);
    } catch (err) {
      onError(getFriendlyErrorMessage(err, 'save', 'Could not rename category.'));
    }
  };

  const handleDelete = async (cat: MenuCategoryRecord) => {
    if (!window.confirm(`Delete category "${cat.name}"? Existing menu items keep their names.`)) {
      return;
    }
    onError('');
    try {
      await deleteMenuCategory(cat.id, canteenId);
      onCategoriesChanged(categories.filter((c) => c.id !== cat.id));
      onNotice(`Deleted category "${cat.name}".`);
    } catch (err) {
      onError(getFriendlyErrorMessage(err, 'delete', 'Could not delete category.'));
    }
  };

  return (
    <div>
      <form
        onSubmit={(e) => void handleCreate(e)}
        style={{ display: 'flex', gap: 10, marginBottom: 18, maxWidth: 480 }}>
        <input
          type="text"
          className="snez-input"
          placeholder="New category name (e.g. Combos)"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
        />
        <button type="submit" disabled={busy || newName.trim().length < 2} className="snez-btn-primary">
          <Plus size={16} /> Add
        </button>
      </form>

      {categories.length === 0 ? (
        <div className="snez-empty-box">
          <h3 className="snez-empty-title">No custom categories yet</h3>
          <p className="snez-empty-desc">Add a category above to organize your menu.</p>
        </div>
      ) : (
        <div className="snez-materials-list">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="snez-card"
              style={{
                padding: 14,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}>
              <strong style={{ fontSize: 14.5, color: 'var(--ink)' }}>{cat.name}</strong>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="snez-chip" onClick={() => void handleRename(cat)}>
                  <Pencil size={13} /> Rename
                </button>
                <button
                  type="button"
                  className="snez-chip"
                  style={{ color: 'var(--red)' }}
                  onClick={() => void handleDelete(cat)}>
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
