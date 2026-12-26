import { PersonalBestSummary } from '../engine/types';

export interface PersonalBestEntry {
  metricKey: string;
  label: string;
  value: number;
  unit: string;
  better: 'lower' | 'higher';
  updatedAt: number;
}

export type PersonalBestMap = Record<string, PersonalBestEntry>;

export const PERSONAL_BEST_KEY = 'kid_logic_lab_pb_v1';

export function loadPersonalBests(): PersonalBestMap {
  try {
    const raw = localStorage.getItem(PERSONAL_BEST_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as PersonalBestMap;
  } catch {
    return {};
  }
}

export function savePersonalBests(map: PersonalBestMap): void {
  try {
    localStorage.setItem(PERSONAL_BEST_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export interface PersonalBestUpdateResult {
  isNewBest: boolean;
  previous: number | null;
  current: number;
}

/**
 * Pure comparison helper for local-only personal best tracking (compare only with self).
 */
export function evaluatePersonalBest(
  existing: number | null,
  candidate: number,
  better: 'lower' | 'higher',
): boolean {
  if (!Number.isFinite(candidate)) return false;
  if (existing === null || !Number.isFinite(existing)) return true;
  return better === 'lower' ? candidate < existing : candidate > existing;
}

export function updatePersonalBest(
  summary: PersonalBestSummary,
  now = Date.now(),
): PersonalBestUpdateResult {
  const map = loadPersonalBests();
  const prevEntry = map[summary.metricKey];
  const previous = prevEntry && Number.isFinite(prevEntry.value) ? prevEntry.value : null;
  const isNewBest = evaluatePersonalBest(previous, summary.value, summary.better);

  if (isNewBest) {
    map[summary.metricKey] = {
      metricKey: summary.metricKey,
      label: summary.label,
      value: summary.value,
      unit: summary.unit,
      better: summary.better,
      updatedAt: now,
    };
    savePersonalBests(map);
  }

  return {
    isNewBest,
    previous,
    current: isNewBest ? summary.value : (previous ?? summary.value),
  };
}
