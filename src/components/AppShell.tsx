import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  BookOpen,
  ChevronRight,
  Home,
  LogOut,
  MessageSquarePlus,
  Moon,
  ShieldCheck,
  Store,
  Sun,
  User,
  UtensilsCrossed,
  X,
} from 'lucide-react';

import { fetchUnreadNotificationCount } from '@/data/notifications';
import { useAdminCheck } from '@/hooks/use-admin-check';
import { useAppTheme } from '@/hooks/use-app-theme';
import { useAuth } from '@/hooks/use-auth';
import { useCanteenOwnerCheck } from '@/hooks/use-canteen-owner';

type AppShellProps = {
  children: ReactNode;
  hideBottomNav?: boolean;
};

export function AppShell({ children, hideBottomNav = false }: AppShellProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { session, signOut } = useAuth();
  const { isAdmin } = useAdminCheck();
  const { isOwner } = useCanteenOwnerCheck();
  const { isDark, setTheme } = useAppTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const menuWrapRef = useRef<HTMLDivElement>(null);

  const pathname = location.pathname;
  const activeTab =
    pathname.startsWith('/notes') || pathname.startsWith('/subject') || pathname.startsWith('/document-viewer')
      ? 'My Notes'
      : pathname.startsWith('/food')
        ? 'Eats'
        : 'Home';

  useEffect(() => {
    let active = true;
    if (!session?.user.id) return;
    void fetchUnreadNotificationCount(session.user.id)
      .then((count) => {
        if (active) setUnreadCount(count);
      })
      .catch(() => {
        // Ignore transient unread count failure
      });
    return () => {
      active = false;
    };
  }, [session?.user.id, pathname]);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [menuOpen]);

  const handleLogout = async () => {
    setMenuOpen(false);
    try {
      await signOut();
      navigate('/login', { replace: true });
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  return (
    <div className="snez-shell">
      <header className="snez-topbar">
        <div className="snez-topbar-inner">
          <button
            type="button"
            className="snez-brand"
            onClick={() => navigate('/')}
            aria-label="Snez Home">
            <span className="snez-brand-mark">
              <img src="/images/snez-mark.png" alt="Snez logo" />
            </span>
            <span className="snez-brand-name">Snez</span>
          </button>

          <nav className="snez-desktop-nav" aria-label="Main navigation">
            <button
              type="button"
              className={`snez-nav-pill ${activeTab === 'My Notes' ? 'active' : ''}`}
              onClick={() => navigate('/notes')}>
              <BookOpen size={16} />
              <span>My Notes</span>
            </button>
            <button
              type="button"
              className={`snez-nav-pill ${activeTab === 'Home' ? 'active' : ''}`}
              onClick={() => navigate('/')}>
              <Home size={16} />
              <span>Home</span>
            </button>
            <button
              type="button"
              className={`snez-nav-pill ${activeTab === 'Eats' ? 'active' : ''}`}
              onClick={() => navigate('/food')}>
              <UtensilsCrossed size={16} />
              <span>Eats</span>
            </button>
          </nav>

          <div className="snez-topbar-actions" ref={menuWrapRef}>
            <button
              type="button"
              className="snez-icon-btn"
              aria-label="Notifications"
              onClick={() => navigate('/notifications')}>
              <Bell size={19} />
              {unreadCount > 0 && (
                <span className="snez-badge-dot">{unreadCount > 9 ? '9+' : unreadCount}</span>
              )}
            </button>

            <button
              type="button"
              className="snez-avatar-btn"
              aria-label="Open profile menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}>
              <User size={19} />
            </button>

            {menuOpen && (
              <>
                <div className="snez-menu-backdrop" onClick={() => setMenuOpen(false)} />
                <div className="snez-profile-menu" role="menu">
                  <div className="snez-menu-header">
                    <span className="snez-menu-eyebrow">Your account</span>
                    <button
                      type="button"
                      aria-label="Close profile menu"
                      onClick={() => setMenuOpen(false)}
                      style={{
                        border: 0,
                        background: 'transparent',
                        color: 'var(--muted)',
                        display: 'inline-flex',
                        padding: 4,
                      }}>
                      <X size={16} />
                    </button>
                  </div>

                  <div className="snez-theme-row">
                    <span className="snez-theme-label">Theme</span>
                    <div className="snez-theme-toggle">
                      <button
                        type="button"
                        className={`snez-theme-opt ${!isDark ? 'active' : ''}`}
                        onClick={() => setTheme('light')}>
                        <Sun size={13} />
                        <span>Light</span>
                      </button>
                      <button
                        type="button"
                        className={`snez-theme-opt ${isDark ? 'active' : ''}`}
                        onClick={() => setTheme('dark')}>
                        <Moon size={13} />
                        <span>Dark</span>
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="snez-menu-item"
                    onClick={() => {
                      setMenuOpen(false);
                      navigate('/feedback');
                    }}>
                    <MessageSquarePlus size={18} />
                    <span>Feedback &amp; Suggestions</span>
                    <ChevronRight size={15} color="var(--muted)" />
                  </button>

                  {isAdmin && (
                    <button
                      type="button"
                      className="snez-menu-item accent"
                      onClick={() => {
                        setMenuOpen(false);
                        navigate('/admin');
                      }}>
                      <ShieldCheck size={18} />
                      <span>Admin Panel</span>
                      <ChevronRight size={15} color="var(--muted)" />
                    </button>
                  )}

                  {isOwner && (
                    <button
                      type="button"
                      className="snez-menu-item accent"
                      onClick={() => {
                        setMenuOpen(false);
                        navigate('/canteen-admin');
                      }}>
                      <Store size={18} />
                      <span>Canteen Dashboard</span>
                      <ChevronRight size={15} color="var(--muted)" />
                    </button>
                  )}

                  <button
                    type="button"
                    className="snez-menu-item danger"
                    onClick={() => void handleLogout()}>
                    <LogOut size={18} />
                    <span>Logout</span>
                    <ChevronRight size={15} color="var(--muted)" />
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="snez-main">{children}</main>

      {!hideBottomNav && (
        <nav className="snez-mobile-bottom-nav" aria-label="Mobile navigation">
          <div className="snez-mobile-pill">
            <button
              type="button"
              className={`snez-mobile-tab ${activeTab === 'My Notes' ? 'active' : ''}`}
              onClick={() => navigate('/notes')}>
              <BookOpen size={22} />
              <span>My Notes</span>
            </button>
            <button
              type="button"
              className={`snez-mobile-tab ${activeTab === 'Home' ? 'active' : ''}`}
              onClick={() => navigate('/')}>
              <Home size={22} />
              <span>Home</span>
            </button>
            <button
              type="button"
              className={`snez-mobile-tab ${activeTab === 'Eats' ? 'active' : ''}`}
              onClick={() => navigate('/food')}>
              <UtensilsCrossed size={22} />
              <span>Eats</span>
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}
