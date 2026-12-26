import { getTodayKey } from './engagement';

export const EYE_REST_KEY = 'kid_logic_lab_eye_rest_v1';
export const STRETCH_HINT_SECONDS = 15 * 60; // 15 minutes
export const REST_LOCK_SECONDS = 30 * 60; // 30 minutes
export const REST_DURATION_MS = 10 * 60 * 1000; // 10 minutes break

export interface EyeRestState {
  dateKey: string;
  activeSeconds: number;
  hintDismissed: boolean;
  lockedUntilMs: number | null;
}

export interface EyeRestStatus {
  activeSeconds: number;
  needsStretchHint: boolean;
  isLocked: boolean;
  remainingRestMs: number;
}

export function createInitialEyeRestState(dateKey = getTodayKey()): EyeRestState {
  return {
    dateKey,
    activeSeconds: 0,
    hintDismissed: false,
    lockedUntilMs: null,
  };
}

/**
 * Pure state machine advance function for Taiwan HPA 3010 eye-care rhythm.
 * Resets automatically when dateKey changes or once a completed break passes.
 */
export function advanceEyeRest(
  state: EyeRestState,
  deltaSeconds: number,
  nowMs: number,
  dateKey: string,
): EyeRestState {
  if (state.dateKey !== dateKey) {
    return createInitialEyeRestState(dateKey);
  }

  // If currently in a rest break, check if the 10-minute rest has elapsed
  if (state.lockedUntilMs !== null) {
    if (nowMs >= state.lockedUntilMs) {
      return createInitialEyeRestState(dateKey);
    }
    return state;
  }

  const safeDelta = Math.max(0, Math.floor(deltaSeconds));
  const nextSeconds = state.activeSeconds + safeDelta;
  const shouldLock = nextSeconds >= REST_LOCK_SECONDS;

  return {
    dateKey,
    activeSeconds: nextSeconds,
    hintDismissed: state.hintDismissed,
    lockedUntilMs: shouldLock ? nowMs + REST_DURATION_MS : null,
  };
}

export function getEyeRestStatus(state: EyeRestState, nowMs: number): EyeRestStatus {
  const isLocked = state.lockedUntilMs !== null && nowMs < state.lockedUntilMs;
  const remainingRestMs = isLocked && state.lockedUntilMs !== null ? Math.max(0, state.lockedUntilMs - nowMs) : 0;
  const needsStretchHint =
    !isLocked && !state.hintDismissed && state.activeSeconds >= STRETCH_HINT_SECONDS;

  return {
    activeSeconds: state.activeSeconds,
    needsStretchHint,
    isLocked,
    remainingRestMs,
  };
}

export function resetEyeRestAfterBreak(dateKey = getTodayKey()): EyeRestState {
  return createInitialEyeRestState(dateKey);
}

export function loadEyeRestState(dateKey = getTodayKey()): EyeRestState {
  try {
    const raw = localStorage.getItem(EYE_REST_KEY);
    if (!raw) return createInitialEyeRestState(dateKey);
    const parsed = JSON.parse(raw) as Partial<EyeRestState>;
    if (parsed.dateKey !== dateKey) {
      return createInitialEyeRestState(dateKey);
    }
    return {
      dateKey,
      activeSeconds: typeof parsed.activeSeconds === 'number' && parsed.activeSeconds >= 0 ? parsed.activeSeconds : 0,
      hintDismissed: Boolean(parsed.hintDismissed),
      lockedUntilMs: typeof parsed.lockedUntilMs === 'number' ? parsed.lockedUntilMs : null,
    };
  } catch {
    return createInitialEyeRestState(dateKey);
  }
}

export function saveEyeRestState(state: EyeRestState): void {
  try {
    localStorage.setItem(EYE_REST_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}
