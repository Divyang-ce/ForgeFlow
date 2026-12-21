
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  Search,
  Bell,
  BellOff,
  ChevronDown,
  UserRound,
  Settings,
  LogOut,
  TriangleAlert,
  ShieldAlert,
  Factory,
  Truck,
  Wrench,
  Info,
  CheckCheck,
  X,
  LoaderCircle,
  Package,
  Boxes,
  Users,
  Cog,
  GitBranch,
  ArrowRight,
  LayoutDashboard,
  ClipboardCheck,
  ArrowLeftRight,
  FileBarChart,
  UserCog,
} from 'lucide-react';

import { formatDistanceToNow } from 'date-fns';

import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import useNotifications from '../../hooks/useNotifications';

// Quick-jump pages for instant navigation in global search
const QUICK_PAGES = [
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, keywords: 'home kpi overview' },
  { label: 'Production Batches', path: '/production', icon: Factory, keywords: 'batch yield press operator' },
  { label: 'Quality Inspections', path: '/quality', icon: ClipboardCheck, keywords: 'qc inspection pass fail' },
  { label: 'Rejections', path: '/rejections', icon: TriangleAlert, keywords: 'scrap rework defect hold' },
  { label: 'Dispatch', path: '/dispatch', icon: Truck, keywords: 'shipping delivery truck lr' },
  { label: 'Raw Materials', path: '/inventory/materials', icon: Package, keywords: 'inventory stock heat steel' },
  { label: 'Transactions', path: '/inventory/transactions', icon: ArrowLeftRight, keywords: 'ledger receive issue stock' },
  { label: 'Traceability', path: '/traceability', icon: GitBranch, keywords: 'genealogy root cause heat batch' },
  { label: 'Reports', path: '/reports', icon: FileBarChart, keywords: 'excel pdf certificate export' },
  { label: 'Products', path: '/master/products', icon: Boxes, keywords: 'master sku forged' },
  { label: 'Suppliers', path: '/master/suppliers', icon: Users, keywords: 'vendor mill master' },
  { label: 'Customers', path: '/master/customers', icon: UserRound, keywords: 'client buyer gst master' },
  { label: 'Machines', path: '/master/machines', icon: Cog, keywords: 'press hammer equipment master' },
  { label: 'Settings', path: '/settings', icon: Settings, keywords: 'company profile password' },
  { label: 'My Profile', path: '/settings?tab=profile', icon: UserRound, keywords: 'account email phone name' },
  { label: 'Users', path: '/admin/users', icon: UserCog, keywords: 'admin roles access', adminOnly: true },
];

// Icon and color for each notification type
const NOTIFICATION_STYLES = {
  LOW_STOCK: {
    icon: TriangleAlert,
    color: 'text-amber-600 bg-amber-50',
  },
  QUALITY_ALERT: {
    icon: ShieldAlert,
    color: 'text-red-600 bg-red-50',
  },
  PRODUCTION_ALERT: {
    icon: Factory,
    color: 'text-blue-600 bg-blue-50',
  },
  DISPATCH_ALERT: {
    icon: Truck,
    color: 'text-emerald-600 bg-emerald-50',
  },
  MAINTENANCE_ALERT: {
    icon: Wrench,
    color: 'text-purple-600 bg-purple-50',
  },
  GENERAL: {
    icon: Info,
    color: 'text-gray-600 bg-gray-100',
  },
};

function timeAgo(dateValue) {
  const date = new Date(dateValue);

  return Number.isNaN(date.getTime())
    ? ''
    : formatDistanceToNow(date, { addSuffix: true });
}

function Topbar() {
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [searchData, setSearchData] = useState(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const headerRef = useRef(null);
  const searchRef = useRef(null);
  const profileButtonRef = useRef(null);
  const notificationButtonRef = useRef(null);

  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const {
    notifications,
    unreadCount,
    loading: notificationsLoading,
    error: notificationsError,
    refresh: refreshNotifications,
    markAsRead,
    markAllAsRead,
    remove: removeNotification,
  } = useNotifications();

  // Close dropdowns when clicking outside.
  useEffect(() => {
    const handlePointerDown = (event) => {
      if (
        headerRef.current &&
        !headerRef.current.contains(event.target)
      ) {
        setProfileOpen(false);
        setNotificationsOpen(false);
        setSearchOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setProfileOpen(false);
        setNotificationsOpen(false);
        setSearchOpen(false);
      }

      // Ctrl/Cmd + K focuses the search input.
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === 'k'
      ) {
        event.preventDefault();
        searchRef.current?.focus();
        setSearchOpen(true);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Debounced global search against GET /api/search
  useEffect(() => {
    const trimmed = search.trim();

    if (trimmed.length < 2) {
      const clearTimer = window.setTimeout(() => {
        setSearchData(null);
        setSearchError('');
        setSearchLoading(false);
      }, 0);
      return () => window.clearTimeout(clearTimer);
    }

    let cancelled = false;

    const timer = window.setTimeout(async () => {
      if (!cancelled) {
        setSearchLoading(true);
        setSearchError('');
      }
      try {
        const response = await api.get('/search', {
          params: { q: trimmed, limit: 4 },
        });
        if (!cancelled) {
          setSearchData(response.data?.data || null);
        }
      } catch {
        if (!cancelled) {
          setSearchError('Could not search records. Please check connection.');
          setSearchData(null);
        }
      } finally {
        if (!cancelled) {
          setSearchLoading(false);
        }
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [search]);

  const trimmedSearch = search.trim();
  const isAdmin = user?.role?.toUpperCase() === 'ADMIN';

  const matchingPages = trimmedSearch
    ? QUICK_PAGES.filter((page) => {
        if (page.adminOnly && !isAdmin) return false;
        const q = trimmedSearch.toLowerCase();
        return (
          page.label.toLowerCase().includes(q) ||
          page.keywords.toLowerCase().includes(q)
        );
      }).slice(0, 4)
    : [];

  const searchGroups = searchData
    ? [
        {
          title: 'Production Batches',
          icon: Factory,
          items: (searchData.batches || []).map((item) => ({
            id: `batch-${item._id}`,
            title: item.batchNumber,
            subtitle: [item.product?.name, item.heatNumber ? `Heat: ${item.heatNumber}` : '']
              .filter(Boolean)
              .join(' · '),
            badge: item.status?.replace(/_/g, ' '),
            path: `/traceability?batch=${encodeURIComponent(item.batchNumber)}`,
          })),
        },
        {
          title: 'Raw Materials',
          icon: Package,
          items: (searchData.materials || []).map((item) => ({
            id: `mat-${item._id}`,
            title: `${item.materialName}${item.grade ? ` (${item.grade})` : ''}`,
            subtitle: [
              item.heatNumber ? `Heat: ${item.heatNumber}` : '',
              item.availableQuantity !== undefined
                ? `${item.availableQuantity} ${item.unit || 'KG'}`
                : '',
            ]
              .filter(Boolean)
              .join(' · '),
            badge: item.status?.replace(/_/g, ' '),
            path: '/inventory/materials',
          })),
        },
        {
          title: 'Products',
          icon: Boxes,
          items: (searchData.products || []).map((item) => ({
            id: `prod-${item._id}`,
            title: item.name,
            subtitle: [item.productCode, item.materialGrade].filter(Boolean).join(' · '),
            path: '/master/products',
          })),
        },
        {
          title: 'Suppliers',
          icon: Users,
          items: (searchData.suppliers || []).map((item) => ({
            id: `sup-${item._id}`,
            title: item.name,
            subtitle: [item.code, item.city].filter(Boolean).join(' · '),
            path: '/master/suppliers',
          })),
        },
        {
          title: 'Customers',
          icon: UserRound,
          items: (searchData.customers || []).map((item) => ({
            id: `cust-${item._id}`,
            title: item.name,
            subtitle: [item.contactPerson, item.gstNumber].filter(Boolean).join(' · '),
            path: '/master/customers',
          })),
        },
        {
          title: 'Machines',
          icon: Cog,
          items: (searchData.machines || []).map((item) => ({
            id: `mach-${item._id}`,
            title: item.machineName,
            subtitle: [item.machineCode, item.machineType].filter(Boolean).join(' · '),
            badge: item.status?.replace(/_/g, ' '),
            path: '/master/machines',
          })),
        },
        {
          title: 'Dispatches',
          icon: Truck,
          items: (searchData.dispatches || []).map((item) => ({
            id: `disp-${item._id}`,
            title: item.dispatchNumber,
            subtitle: [item.customer?.name, item.batch?.batchNumber].filter(Boolean).join(' · '),
            badge: item.status?.replace(/_/g, ' '),
            path: '/dispatch',
          })),
        },
      ].filter((group) => group.items.length > 0)
    : [];

  const totalApiMatches = searchGroups.reduce(
    (sum, group) => sum + group.items.length,
    0
  );

  const handleSelectSearchPath = (path) => {
    setSearchOpen(false);
    setSearch('');
    navigate(path);
  };

  const handleSearchKeyDown = (event) => {
    if (event.key === 'Enter') {
      const firstResult =
        searchGroups[0]?.items[0]?.path || matchingPages[0]?.path;
      if (firstResult) {
        event.preventDefault();
        handleSelectSearchPath(firstResult);
      }
    }
  };

  // Open a notification, mark it read, and navigate if a link exists.
  const handleNotificationClick = async (notification) => {
    if (!notification.isRead) {
      try {
        await markAsRead(notification._id);
      } catch (error) {
        console.error('Failed to mark notification as read:', error);
      }
    }

    setNotificationsOpen(false);

    if (notification.link) {
      navigate(notification.link);
    }
  };

  // Handle logout.
  const handleLogout = async () => {
    setProfileOpen(false);
    setNotificationsOpen(false);

    await logout();

    navigate('/login', { replace: true });
  };

  // User display details.
  const displayName =
    user?.name ||
    user?.fullName ||
    user?.username ||
    'User';

  const displayRole = user?.role
    ? user.role.replace(/_/g, ' ')
    : 'User';

  // Generate initials from the display name.
  const initials =
    displayName
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase() || 'U';

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-30 flex h-16 min-w-0 items-center justify-between gap-3 border-b border-[var(--ff-border)] bg-white px-3 sm:px-6"
    >
      {/* Search */}
      <div className="min-w-0 flex-1">
        <div className="relative w-full max-w-md">
          <Search
            size={18}
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ff-text-muted)]"
          />

          <input
            ref={searchRef}
            type="text"
            role="combobox"
            aria-expanded={searchOpen && Boolean(trimmedSearch)}
            aria-label="Search ForgeFlow"
            placeholder="Search batches, heat #, products, pages..."
            value={search}
            onFocus={() => setSearchOpen(true)}
            onKeyDown={handleSearchKeyDown}
            onChange={(event) => {
              setSearch(event.target.value);
              setSearchOpen(true);
            }}
            className="h-10 w-full rounded-lg border border-[var(--ff-border)] bg-[var(--ff-background)] pl-10 pr-9 text-sm text-[var(--ff-text)] outline-none transition placeholder:text-[var(--ff-text-muted)] focus:border-[var(--ff-primary)] focus:ring-2 focus:ring-orange-100"
          />

          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSearchData(null);
                setSearchError('');
                searchRef.current?.focus();
              }}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-[var(--ff-text-muted)] transition hover:bg-black/5 hover:text-[var(--ff-text)]"
            >
              <X size={15} />
            </button>
          )}

          {/* Global Search Results Dropdown */}
          {searchOpen && trimmedSearch && (
            <div
              role="listbox"
              aria-label="Search results"
              className="absolute left-0 right-0 top-12 z-50 max-h-[70vh] overflow-y-auto rounded-xl border border-[var(--ff-border)] bg-white shadow-xl"
            >
              {/* Quick Page Navigation */}
              {matchingPages.length > 0 && (
                <div className="border-b border-[var(--ff-border-light)] p-2">
                  <p className="px-2.5 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--ff-text-muted)]">
                    Pages
                  </p>
                  {matchingPages.map((page) => {
                    const PageIcon = page.icon;
                    return (
                      <button
                        key={page.path}
                        type="button"
                        onClick={() => handleSelectSearchPath(page.path)}
                        className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm text-[var(--ff-text)] transition hover:bg-[var(--ff-primary-light)] hover:text-[var(--ff-primary-dark)]"
                      >
                        <span className="flex items-center gap-2.5">
                          <PageIcon size={15} className="shrink-0 opacity-75" />
                          <span className="font-medium">{page.label}</span>
                        </span>
                        <ArrowRight size={14} className="shrink-0 opacity-50" />
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Loading */}
              {searchLoading && (
                <div className="flex items-center gap-2 px-4 py-4 text-xs text-[var(--ff-text-muted)]">
                  <LoaderCircle size={14} className="animate-spin text-[var(--ff-primary)]" />
                  Searching records...
                </div>
              )}

              {/* Error */}
              {!searchLoading && searchError && (
                <div className="px-4 py-3 text-xs text-[#A64C23]">
                  {searchError}
                </div>
              )}

              {/* Grouped Live Records */}
              {!searchLoading &&
                !searchError &&
                searchGroups.map((group) => {
                  const GroupIcon = group.icon;
                  return (
                    <div
                      key={group.title}
                      className="border-b border-[var(--ff-border-light)] p-2 last:border-b-0"
                    >
                      <p className="px-2.5 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--ff-text-muted)]">
                        {group.title}
                      </p>
                      {group.items.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectSearchPath(item.path)}
                          className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition hover:bg-[var(--ff-background)]"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <GroupIcon
                              size={15}
                              className="shrink-0 text-[var(--ff-text-muted)]"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-[var(--ff-text)]">
                                {item.title}
                              </p>
                              {item.subtitle && (
                                <p className="truncate text-xs text-[var(--ff-text-muted)]">
                                  {item.subtitle}
                                </p>
                              )}
                            </div>
                          </div>
                          {item.badge && (
                            <span className="shrink-0 rounded-full bg-[var(--ff-info-bg)] px-2 py-0.5 text-[10px] font-semibold text-[var(--ff-text-secondary)]">
                              {item.badge}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  );
                })}

              {/* Empty state */}
              {!searchLoading &&
                !searchError &&
                trimmedSearch.length >= 2 &&
                totalApiMatches === 0 &&
                matchingPages.length === 0 && (
                  <div className="px-4 py-5 text-center text-xs text-[var(--ff-text-muted)]">
                    No matching records or pages for "{trimmedSearch}".
                  </div>
                )}

              {!searchLoading &&
                !searchError &&
                trimmedSearch.length === 1 &&
                matchingPages.length === 0 && (
                  <div className="px-4 py-4 text-center text-xs text-[var(--ff-text-muted)]">
                    Type at least 2 characters to search database records.
                  </div>
                )}
            </div>
          )}
        </div>
      </div>

      {/* Notifications and Profile */}
      <div className="flex shrink-0 items-center gap-1 sm:gap-3">
        {/* Notifications */}
        <div className="relative">
          <button
            ref={notificationButtonRef}
            type="button"
            onClick={() => {
              const willOpen = !notificationsOpen;

              setNotificationsOpen(willOpen);
              setProfileOpen(false);

              if (willOpen) {
                refreshNotifications();
              }
            }}
            aria-label={
              unreadCount > 0
                ? `Notifications, ${unreadCount} unread`
                : 'Notifications'
            }
            aria-expanded={notificationsOpen}
            aria-haspopup="dialog"
            className="relative flex h-10 w-10 items-center justify-center rounded-lg text-[var(--ff-text-secondary)] transition hover:bg-[var(--ff-background)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ff-primary)]"
          >
            <Bell size={20} strokeWidth={1.8} />

            {unreadCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-white bg-[var(--ff-primary)] px-1 text-[10px] font-bold leading-none text-white">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {notificationsOpen && (
            <div
              role="dialog"
              aria-label="Notifications"
              className="absolute right-0 top-12 z-50 w-[calc(100vw-1.5rem)] max-w-sm overflow-hidden rounded-xl border border-[var(--ff-border)] bg-white shadow-xl sm:w-96"
            >
              {/* Dropdown Header */}
              <div className="flex items-center justify-between gap-3 border-b border-[var(--ff-border-light)] px-4 py-3">
                <div className="flex min-w-0 items-center gap-2">
                  <h2 className="text-sm font-semibold text-[var(--ff-text)]">
                    Notifications
                  </h2>

                  {unreadCount > 0 && (
                    <span className="rounded-full bg-[var(--ff-primary-light)] px-2 py-0.5 text-xs font-medium text-[var(--ff-primary-dark)]">
                      {unreadCount} new
                    </span>
                  )}
                </div>

                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllAsRead}
                    className="flex shrink-0 items-center gap-1 text-xs font-medium text-[var(--ff-primary-dark)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ff-primary)]"
                  >
                    <CheckCheck size={14} />
                    <span>Mark all read</span>
                  </button>
                )}
              </div>

              {/* Notification List */}
              <div className="max-h-[min(24rem,65vh)] overflow-y-auto overscroll-contain">
                {notificationsLoading && notifications.length === 0 && (
                  <div
                    role="status"
                    className="flex items-center justify-center gap-2 py-10 text-sm text-[var(--ff-text-muted)]"
                  >
                    <LoaderCircle size={18} className="animate-spin" />
                    Loading notifications...
                  </div>
                )}

                {!notificationsLoading &&
                  notificationsError &&
                  notifications.length === 0 && (
                    <div className="px-4 py-10 text-center">
                      <p className="text-sm text-[var(--ff-danger)]">
                        {notificationsError}
                      </p>

                      <button
                        type="button"
                        onClick={refreshNotifications}
                        className="mt-3 text-sm font-medium text-[var(--ff-primary-dark)] hover:underline"
                      >
                        Try again
                      </button>
                    </div>
                  )}

                {!notificationsLoading &&
                  !notificationsError &&
                  notifications.length === 0 && (
                    <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
                      <BellOff
                        size={26}
                        aria-hidden="true"
                        className="text-[var(--ff-text-muted)]"
                      />

                      <p className="text-sm font-medium text-[var(--ff-text)]">
                        You're all caught up
                      </p>

                      <p className="text-xs text-[var(--ff-text-muted)]">
                        New alerts about stock, quality and dispatch will
                        appear here.
                      </p>
                    </div>
                  )}

                {notifications.map((notification) => {
                  const style =
                    NOTIFICATION_STYLES[notification.type] ||
                    NOTIFICATION_STYLES.GENERAL;

                  const Icon = style.icon;

                  return (
                    <div
                      key={notification._id}
                      className={`group flex items-start gap-3 border-b border-[var(--ff-border-light)] px-4 py-3 last:border-b-0 ${notification.isRead
                        ? 'bg-white'
                        : 'bg-[var(--ff-primary-light)]/40'
                        }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleNotificationClick(notification)}
                        className="flex min-w-0 flex-1 items-start gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ff-primary)]"
                      >
                        <span
                          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${style.color}`}
                        >
                          <Icon size={16} aria-hidden="true" />
                        </span>

                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-2">
                            <span className="truncate text-sm font-medium text-[var(--ff-text)]">
                              {notification.title}
                            </span>

                            {!notification.isRead && (
                              <span
                                className="h-2 w-2 shrink-0 rounded-full bg-[var(--ff-primary)]"
                                aria-label="Unread"
                              />
                            )}
                          </span>

                          <span className="mt-0.5 block break-words text-xs leading-5 text-[var(--ff-text-muted)]">
                            {notification.message}
                          </span>

                          <span className="mt-1 block text-[10px] text-[var(--ff-text-muted)]">
                            {timeAgo(notification.createdAt)}
                          </span>
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => removeNotification(notification._id)}
                        aria-label={`Dismiss notification: ${notification.title}`}
                        className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded text-[var(--ff-text-muted)] transition hover:bg-[var(--ff-background)] hover:text-[var(--ff-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ff-primary)] sm:opacity-60 sm:group-hover:opacity-100"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Divider */}
        <div className="hidden h-8 w-px bg-[var(--ff-border)] sm:block" />

        {/* User Profile */}
        <div className="relative">
          <button
            ref={profileButtonRef}
            type="button"
            onClick={() => {
              const willOpen = !profileOpen;

              setProfileOpen(willOpen);
              setNotificationsOpen(false);
            }}
            aria-label="User profile menu"
            aria-expanded={profileOpen}
            aria-haspopup="menu"
            className="flex items-center gap-2 rounded-lg p-1.5 transition hover:bg-[var(--ff-background)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ff-primary)] sm:gap-3"
          >
            {/* User Initials */}
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--ff-primary-light)] text-sm font-bold text-[var(--ff-primary-dark)]">
              {initials}
            </div>

            {/* User Name and Role */}
            <div className="hidden max-w-40 text-left sm:block">
              <p className="truncate text-sm font-semibold text-[var(--ff-text)]">
                {displayName}
              </p>

              <p className="mt-0.5 truncate text-xs capitalize text-[var(--ff-text-muted)]">
                {displayRole}
              </p>
            </div>

            <ChevronDown
              size={16}
              aria-hidden="true"
              className="hidden shrink-0 text-[var(--ff-text-muted)] sm:block"
            />
          </button>

          {/* Profile Dropdown */}
          {profileOpen && (
            <div
              role="menu"
              aria-label="User profile options"
              className="absolute right-0 top-12 z-50 w-56 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-xl border border-[var(--ff-border)] bg-white py-2 shadow-xl"
            >
              {/* User Details */}
              <div className="border-b border-[var(--ff-border-light)] px-4 py-3">
                <p className="break-words text-sm font-semibold text-[var(--ff-text)]">
                  {displayName}
                </p>

                <p className="mt-1 break-words text-xs capitalize text-[var(--ff-text-muted)]">
                  {displayRole}
                </p>

                {user?.email && (
                  <p className="mt-1 break-all text-xs text-[var(--ff-text-muted)]">
                    {user.email}
                  </p>
                )}
              </div>

              {/* Profile */}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setProfileOpen(false);
                  navigate('/settings?tab=profile');
                }}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-sm text-[var(--ff-text-secondary)] transition hover:bg-[var(--ff-background)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ff-primary)]"
              >
                <UserRound size={16} aria-hidden="true" />
                My Profile
              </button>

              {/* Settings */}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setProfileOpen(false);
                  navigate('/settings');
                }}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-sm text-[var(--ff-text-secondary)] transition hover:bg-[var(--ff-background)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ff-primary)]"
              >
                <Settings size={16} aria-hidden="true" />
                Settings
              </button>

              <div className="my-1 border-t border-[var(--ff-border-light)]" />

              {/* Logout */}
              <button
                type="button"
                role="menuitem"
                onClick={handleLogout}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-sm text-red-600 transition hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-red-400"
              >
                <LogOut size={16} aria-hidden="true" />
                Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export default Topbar;

