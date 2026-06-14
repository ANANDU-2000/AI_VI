import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  BarChart2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  LayoutDashboard,
  PlusCircle,
  ScanLine,
  Search,
  Settings,
  Sliders,
} from 'lucide-react';
import CommandPalette from './CommandPalette';
import { theme } from '../styles/theme';

const NAV = [
  { path: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { path: '/input', icon: PlusCircle, label: 'New Session' },
  { path: '/tickets', icon: ClipboardList, label: 'Tickets' },
  { path: '/algorithms', icon: Sliders, label: 'Algorithms' },
  { path: '/reports', icon: BarChart2, label: 'Reports' },
  { path: '/admin', icon: Settings, label: 'Settings' },
];

const ROUTE_LABELS: Record<string, string> = {
  '/': 'Dashboard',
  '/input': 'New Session',
  '/detection': 'Live Inspection',
  '/tickets': 'Tickets',
  '/algorithms': 'Algorithms',
  '/reports': 'Reports',
  '/admin': 'Settings',
  '/validation': 'Validation',
};

function resolveRouteLabel(pathname: string): string {
  if (ROUTE_LABELS[pathname]) return ROUTE_LABELS[pathname];
  const match = Object.keys(ROUTE_LABELS).find((p) => p !== '/' && pathname.startsWith(p));
  return match ? ROUTE_LABELS[match] : 'AIVI';
}

export default function Layout({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [sessionBadge, setSessionBadge] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    const stored = localStorage.getItem('aivi_sidebar_open');
    return stored !== 'false';
  });

  const sidebarW = sidebarOpen ? theme.layout.sidebarW : 60;

  const toggleSidebar = () => {
    setSidebarOpen((prev) => {
      const next = !prev;
      localStorage.setItem('aivi_sidebar_open', String(next));
      return next;
    });
  };

  useEffect(() => {
    const sync = () => {
      const raw = sessionStorage.getItem('aivi_session');
      const name = sessionStorage.getItem('aivi_session_name');
      if (!raw) {
        setSessionBadge(name ? name : null);
        return;
      }
      try {
        const session = JSON.parse(raw) as { id?: number };
        const parts = [name, session.id != null ? `Session #${session.id}` : null].filter(Boolean);
        setSessionBadge(parts.length ? parts.join(' · ') : null);
      } catch {
        setSessionBadge(name);
      }
    };
    sync();
    window.addEventListener('storage', sync);
    window.addEventListener('aivi-session-change', sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('aivi-session-change', sync);
    };
  }, [location.pathname]);

  const pageLabel = useMemo(() => resolveRouteLabel(location.pathname), [location.pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden', width: '100%' }}>
      <aside
        style={{
          width: sidebarW,
          flexShrink: 0,
          background: theme.colors.sidebar,
          display: 'flex',
          flexDirection: 'column',
          height: '100vh',
          position: 'sticky',
          top: 0,
          boxShadow: theme.shadow.sidebar,
          transition: 'width 0.2s ease',
        }}
      >
        <div
          style={{
            height: 64,
            padding: sidebarOpen ? '16px' : '16px 8px',
            borderBottom: '1px solid rgba(255,255,255,0.12)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            justifyContent: sidebarOpen ? 'flex-start' : 'center',
          }}
        >
          <ScanLine size={20} color="#FFFFFF" />
          {sidebarOpen && (
            <div>
              <div style={{ fontSize: 16, fontWeight: 700, color: '#FFFFFF' }}>AIVI</div>
              <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.55)', letterSpacing: '0.06em' }}>Visual Inspection</div>
            </div>
          )}
        </div>

        <nav style={{ flex: 1, padding: '12px 8px', overflowY: 'auto' }}>
          {NAV.map((item) => {
            const active =
              location.pathname === item.path ||
              (item.path !== '/' && location.pathname.startsWith(item.path)) ||
              (item.path === '/input' && location.pathname === '/detection');
            return (
              <Link
                key={item.path}
                to={item.path}
                title={sidebarOpen ? undefined : item.label}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: sidebarOpen ? '9px 12px' : '9px 0',
                  justifyContent: sidebarOpen ? 'flex-start' : 'center',
                  borderRadius: theme.radius.sm,
                  color: active ? '#FFFFFF' : 'rgba(255,255,255,0.65)',
                  background: active ? 'rgba(255,255,255,0.14)' : 'transparent',
                  borderLeft: sidebarOpen ? (active ? '3px solid #FFFFFF' : '3px solid transparent') : 'none',
                  textDecoration: 'none',
                  fontSize: 13,
                  fontWeight: 500,
                  marginBottom: 2,
                  transition: 'background 0.15s',
                }}
                onMouseEnter={(e) => {
                  if (!active) e.currentTarget.style.background = 'rgba(255,255,255,0.08)';
                }}
                onMouseLeave={(e) => {
                  if (!active) e.currentTarget.style.background = 'transparent';
                }}
              >
                <item.icon size={16} />
                {sidebarOpen && item.label}
              </Link>
            );
          })}
        </nav>

        <div style={{ padding: 8, borderTop: '1px solid rgba(255,255,255,0.12)', display: 'flex', flexDirection: 'column', gap: 6 }}>
          {sidebarOpen && (
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                width: '100%',
                padding: '8px 12px',
                background: 'rgba(255,255,255,0.08)',
                border: 'none',
                borderRadius: theme.radius.sm,
                color: 'rgba(255,255,255,0.75)',
                cursor: 'pointer',
                fontSize: 13,
              }}
            >
              <Search size={16} />
              Search (Ctrl+K)
            </button>
          )}
          <button
            type="button"
            onClick={toggleSidebar}
            title={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '100%',
              padding: '8px',
              background: 'rgba(255,255,255,0.08)',
              border: 'none',
              borderRadius: theme.radius.sm,
              color: 'rgba(255,255,255,0.75)',
              cursor: 'pointer',
            }}
          >
            {sidebarOpen ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
          </button>
        </div>
      </aside>

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}>
        <header
          style={{
            background: theme.colors.card,
            borderBottom: `1px solid ${theme.colors.border}`,
            padding: '0 20px',
            height: theme.layout.headerH,
            display: 'flex',
            alignItems: 'center',
            flexShrink: 0,
          }}
        >
          <span style={{ fontSize: 14, fontWeight: 500, color: theme.colors.textSecondary }}>{pageLabel}</span>
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 12 }}>
            {sessionBadge && (
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 500,
                  color: theme.colors.primary,
                  background: theme.colors.activeBg,
                  padding: '4px 10px',
                  borderRadius: 999,
                  border: `1px solid ${theme.colors.borderActive}`,
                }}
              >
                {sessionBadge}
              </span>
            )}
            <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600, color: theme.colors.success }}>
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: theme.colors.success,
                  animation: 'pulse 2s ease-in-out infinite',
                }}
              />
              LIVE
            </span>
          </div>
        </header>
        <main
          style={{
            flex: 1,
            padding: theme.spacing.pagePad,
            background: theme.colors.bg,
            minHeight: 0,
            overflow: 'hidden',
          }}
        >
          {children}
        </main>
      </div>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
