/** Local desktop preferences (non-secret). Auth tokens stay in the OS keychain. */

export type DesktopPrefs = {
  notifyOrders: boolean;
  notifyGateway: boolean;
  notifyAlarms: boolean;
  notifyMarketing: boolean;
};

const KEY = "ijp.desktop.prefs";

const DEFAULTS: DesktopPrefs = {
  notifyOrders: true,
  notifyGateway: true,
  notifyAlarms: true,
  notifyMarketing: false,
};

export function loadPrefs(): DesktopPrefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULTS };
    return { ...DEFAULTS, ...(JSON.parse(raw) as Partial<DesktopPrefs>) };
  } catch {
    return { ...DEFAULTS };
  }
}

export function savePrefs(p: DesktopPrefs) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* ignore */
  }
}
