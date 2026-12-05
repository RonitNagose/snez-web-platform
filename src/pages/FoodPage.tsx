import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Cake,
  Check,
  ChevronDown,
  Coffee,
  Flame,
  LayoutGrid,
  Lock,
  Plus,
  ShoppingCart,
  Store,
  Utensils,
  UtensilsCrossed,
} from 'lucide-react';

import {
  campusCanteens,
  campusFood,
  foodCategories,
  type FoodCategory,
} from '@/data/food';

function FoodCategoryIcon({ category }: { category: FoodCategory | 'All' }) {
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
  }
}

export function FoodPage() {
  const navigate = useNavigate();
  const [category, setCategory] = useState<FoodCategory | 'All'>('All');
  const [canteenId, setCanteenId] = useState<string | null>(null);
  const [canteenOpen, setCanteenOpen] = useState(false);
  const [addedItems, setAddedItems] = useState<string[]>([]);
  const [showPreviewLock, setShowPreviewLock] = useState(true);

  const selectedCanteen = useMemo(
    () => campusCanteens.find((c) => c.id === canteenId) ?? null,
    [canteenId],
  );

  const filteredFood = useMemo(() => {
    return campusFood.filter((item) => {
      const matchesCategory = category === 'All' || item.category === category;
      const matchesCanteen = canteenId === null || item.canteenId === canteenId;
      return matchesCategory && matchesCanteen;
    });
  }, [canteenId, category]);

  const toggleItem = (id: string) => {
    setAddedItems((curr) => (curr.includes(id) ? curr.filter((v) => v !== id) : [...curr, id]));
  };

  const showCart = () => {
    window.alert(
      addedItems.length > 0
        ? `${addedItems.length} items added in preview. No order will be placed and no payment will be taken.`
        : 'Your preview cart is empty. Campus Eats is not live for your college yet, so this will not place an order.',
    );
  };

  return (
    <div>
      <div className="snez-page-header">
        <button
          type="button"
          className="snez-back-btn"
          aria-label="Go back"
          onClick={() => navigate('/')}>
          <ArrowLeft size={19} />
        </button>
        <div style={{ flex: 1 }}>
          <h1 className="snez-page-title">Campus Food</h1>
          <p className="snez-page-subtitle">Preview only · no orders will be placed</p>
        </div>
        <button
          type="button"
          className="snez-icon-btn"
          aria-label={`Shopping cart, ${addedItems.length} items`}
          onClick={showCart}>
          <ShoppingCart size={19} />
          {addedItems.length > 0 && (
            <span className="snez-badge-dot" style={{ background: 'var(--accent)' }}>
              {addedItems.length > 9 ? '9+' : addedItems.length}
            </span>
          )}
        </button>
      </div>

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
          {foodCategories.map((cat) => (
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
                  : `All Canteens (${campusCanteens.length} spots)`}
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
                <span>All Canteens ({campusCanteens.length})</span>
                {canteenId === null && <Check size={15} />}
              </button>

              {campusCanteens.map((canteen) => {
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
                      <img
                        src={canteen.image}
                        alt={canteen.name}
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 9,
                          objectFit: 'cover',
                          flexShrink: 0,
                        }}
                      />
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
                              background: canteen.isOpen ? 'var(--green)' : 'var(--muted)',
                            }}
                          />
                          <span
                            style={{
                              color: canteen.isOpen ? 'var(--green)' : 'var(--muted)',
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
            <h2 className="snez-section-title">Popular food</h2>
            <p className="snez-section-sub">
              {filteredFood.length > 0
                ? `${filteredFood.length} tasty picks for your day`
                : 'Nothing matches just yet'}
            </p>
          </div>
          <Flame size={20} color="#E98955" />
        </div>

        {filteredFood.length > 0 ? (
          <div className="snez-food-grid">
            {filteredFood.map((item) => {
              const canteen = campusCanteens.find((c) => c.id === item.canteenId);
              const isAdded = addedItems.includes(item.id);
              return (
                <div key={item.id} className="snez-food-card">
                  <img src={item.image} alt={item.name} className="snez-food-img" />
                  <div className="snez-food-body">
                    <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--ink)' }}>
                      {item.name}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 3 }}>
                      {canteen?.name ?? ''}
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
                      <span style={{ fontSize: 14, fontWeight: 900, color: 'var(--ink)' }}>
                        ₹{item.price}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleItem(item.id)}
                        style={{
                          minHeight: 33,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          borderRadius: 11,
                          padding: '0 10px',
                          fontSize: 11.5,
                          fontWeight: 800,
                          border: isAdded ? '1px solid #CDE8D8' : '0',
                          background: isAdded ? 'var(--green-light)' : '#6558d9',
                          color: isAdded ? 'var(--green)' : '#ffffff',
                        }}>
                        {isAdded ? <Check size={14} /> : <Plus size={14} />}
                        <span>{isAdded ? 'Added' : 'Add'}</span>
                      </button>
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

      {showPreviewLock && (
        <div className="snez-modal-overlay" role="dialog" aria-modal="true">
          <div className="snez-modal-card" style={{ textAlign: 'center' }}>
            <div
              className="snez-empty-icon"
              style={{ width: 60, height: 60, borderRadius: 20, margin: '0 auto 16px' }}>
              <Lock size={28} />
            </div>
            <h2 style={{ margin: 0, fontSize: 21, fontWeight: 800, color: 'var(--ink)' }}>
              Campus Eats is not live yet
            </h2>
            <p
              style={{
                margin: '10px 0 22px',
                fontSize: 13.5,
                lineHeight: 1.6,
                color: 'var(--muted)',
              }}>
              This service has not started for your college. You can continue into a preview to
              see how ordering will look, but no real orders, payments, or canteen actions will be
              processed.
            </p>
            <div style={{ display: 'grid', gap: 10 }}>
              <button
                type="button"
                className="snez-btn-primary"
                onClick={() => setShowPreviewLock(false)}>
                Continue to preview
              </button>
              <button
                type="button"
                onClick={() => navigate('/')}
                style={{
                  minHeight: 44,
                  border: 0,
                  background: 'transparent',
                  color: 'var(--muted)',
                  fontSize: 13,
                  fontWeight: 700,
                }}>
                Not now
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
