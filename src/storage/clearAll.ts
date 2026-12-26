import { clearAllSessions } from './db';
import { EYE_REST_KEY } from './eyeRest';
import { PERSONAL_BEST_KEY } from './personalBest';
import { PREFS_KEY } from './prefs';

const KNOWN_LOCAL_STORAGE_KEYS = [
  PREFS_KEY,
  'kid_logic_lab_engagement_v1',
  EYE_REST_KEY,
  PERSONAL_BEST_KEY,
] as const;

/**
 * Clears all local records stored by Kid Logic Lab across IndexedDB and localStorage.
 * Safe in Safari private mode or restricted environments.
 */
export async function clearAllLocalData(): Promise<void> {
  await clearAllSessions();

  try {
    for (const key of KNOWN_LOCAL_STORAGE_KEYS) {
      localStorage.removeItem(key);
    }
    // Sweep any other keys prefixed with kid_logic_lab_
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('kid_logic_lab_')) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      localStorage.removeItem(k);
    }
  } catch {
    // Ignore storage restrictions gracefully
  }
}
