import { useCallback, useEffect, useMemo, useState } from 'react';

import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  SETTINGS_CHANGED_EVENT,
  isNotificationTypeEnabled,
  loadNotificationPrefs,
} from '../utils/settingsStorage';

const POLL_INTERVAL_MS = 60 * 1000;

async function fetchNotifications() {
  const response = await api.get('/notifications', {
    params: { limit: 30 },
  });

  return response.data.notifications || [];
}

// Loads the logged-in user's notifications, refreshes them every minute,
// and respects the on/off switches saved in Settings > Notifications.
function useNotifications() {
  const { isAuthenticated, user } = useAuth();

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [prefs, setPrefs] = useState(() => ({
    ...loadNotificationPrefs(),
    ...(user?.notificationPrefs || {}),
  }));

  // Fetch from the server and store the result. State is only updated inside
  // the promise callbacks, never synchronously.
  const refresh = useCallback(
    () =>
      fetchNotifications()
        .then((list) => {
          setItems(list);
          setError('');
        })
        .catch(() => {
          setError('Could not load notifications.');
        })
        .finally(() => {
          setLoading(false);
        }),
    []
  );

  // Initial load + polling (paused while the browser tab is hidden)
  useEffect(() => {
    if (!isAuthenticated) return undefined;

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        refresh();
      }
    }, POLL_INTERVAL_MS);

    // First load on the next tick
    const firstLoad = window.setTimeout(refresh, 0);

    return () => {
      window.clearInterval(timer);
      window.clearTimeout(firstLoad);
    };
  }, [isAuthenticated, refresh]);

  // Pick up preference changes made on the Settings page or after user sync
  useEffect(() => {
    const syncPrefs = () =>
      setPrefs({
        ...loadNotificationPrefs(),
        ...(user?.notificationPrefs || {}),
      });

    const timer = window.setTimeout(syncPrefs, 0);
    window.addEventListener(SETTINGS_CHANGED_EVENT, syncPrefs);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(SETTINGS_CHANGED_EVENT, syncPrefs);
    };
  }, [user?.notificationPrefs]);

  const notifications = useMemo(
    () => items.filter((item) => isNotificationTypeEnabled(item.type, prefs)),
    [items, prefs]
  );

  const unreadCount = useMemo(
    () => notifications.filter((item) => !item.isRead).length,
    [notifications]
  );

  const markAsRead = useCallback(
    async (id) => {
      setItems((previous) =>
        previous.map((item) =>
          item._id === id ? { ...item, isRead: true } : item
        )
      );

      try {
        await api.patch(`/notifications/${id}/read`);
      } catch {
        refresh();
      }
    },
    [refresh]
  );

  const markAllAsRead = useCallback(async () => {
    setItems((previous) => previous.map((item) => ({ ...item, isRead: true })));

    try {
      await api.patch('/notifications/mark-all-read');
    } catch {
      refresh();
    }
  }, [refresh]);

  const remove = useCallback(
    async (id) => {
      setItems((previous) => previous.filter((item) => item._id !== id));

      try {
        await api.delete(`/notifications/${id}`);
      } catch {
        refresh();
      }
    },
    [refresh]
  );

  return {
    notifications,
    unreadCount,
    loading,
    error,
    refresh,
    markAsRead,
    markAllAsRead,
    remove,
  };
}

export default useNotifications;