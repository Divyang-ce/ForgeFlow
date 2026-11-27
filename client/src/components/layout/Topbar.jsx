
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
} from 'lucide-react';

import { formatDistanceToNow } from 'date-fns';

import { useAuth } from '../../context/AuthContext';
import useNotifications from '../../hooks/useNotifications';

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
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setProfileOpen(false);
        setNotificationsOpen(false);
      }

      // Ctrl/Cmd + K focuses the search input.
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === 'k'
      ) {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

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
            type="search"
            aria-label="Search ForgeFlow"
            placeholder="Search anything..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="h-10 w-full rounded-lg border border-[var(--ff-border)] bg-[var(--ff-background)] pl-10 pr-3 text-sm text-[var(--ff-text)] outline-none transition placeholder:text-[var(--ff-text-muted)] focus:border-[var(--ff-primary)] focus:ring-2 focus:ring-orange-100"
          />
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

                  // Connect this to a profile route when one exists.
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

