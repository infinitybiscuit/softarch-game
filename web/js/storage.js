// Saved data (high scores, settings). Every call is wrapped in try/catch
// because private browsing and some phones block storage.
import { STORAGE_PREFIX } from './config.js';

export function load(key, fallback = null) {
  try {
    const v = localStorage.getItem(STORAGE_PREFIX + key);
    return v === null ? fallback : JSON.parse(v);
  } catch { return fallback; }
}

export function save(key, value) {
  try { localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value)); } catch { /* storage unavailable */ }
}
