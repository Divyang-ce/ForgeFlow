// Browser-side settings cache for company details (synced with server; admin-only writes)
// and notification preferences. Profile and password are saved directly to the server.

export const SETTINGS_CHANGED_EVENT = 'forgeflow:settings-changed';

const COMPANY_KEY = 'forgeflow_company_settings';
const NOTIFICATIONS_KEY = 'forgeflow_notification_settings';

export const defaultCompany = {
  companyName: 'ForgeFlow Manufacturing',
  legalName: '',
  email: '',
  phone: '',
  address: '',
  city: 'Rajkot',
  state: 'Gujarat',
  gst: '',
};

export const defaultNotificationPrefs = {
  lowStock: true,
  production: true,
  quality: true,
  dispatch: false,
  dailySummary: true,
};

// Which notification type is controlled by which preference switch.
// Types not listed here (GENERAL, MAINTENANCE_ALERT) are always shown.
const PREF_BY_TYPE = {
  LOW_STOCK: 'lowStock',
  PRODUCTION_ALERT: 'production',
  QUALITY_ALERT: 'quality',
  DISPATCH_ALERT: 'dispatch',
};

function read(key, defaults) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...defaults, ...JSON.parse(raw) } : { ...defaults };
  } catch {
    return { ...defaults };
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function announceChange() {
  window.dispatchEvent(new Event(SETTINGS_CHANGED_EVENT));
}

export const loadCompanySettings = () => read(COMPANY_KEY, defaultCompany);

export const saveCompanySettings = (company) => write(COMPANY_KEY, company);

export const clearCompanySettings = () => localStorage.removeItem(COMPANY_KEY);

export const loadNotificationPrefs = () =>
  read(NOTIFICATIONS_KEY, defaultNotificationPrefs);

export const saveNotificationPrefs = (prefs) => {
  const saved = write(NOTIFICATIONS_KEY, prefs);
  announceChange();
  return saved;
};

export const clearNotificationPrefs = () => {
  localStorage.removeItem(NOTIFICATIONS_KEY);
  announceChange();
};

export const isNotificationTypeEnabled = (type, prefs) => {
  const prefKey = PREF_BY_TYPE[type];
  return prefKey ? prefs[prefKey] !== false : true;
};