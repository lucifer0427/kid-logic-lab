import { ALL_GAME_IDS, AgeTier, GameId, SessionRecord, ThemeSkin } from '../engine/types';
import { getAllSessions, saveSession } from './db';
import { EngagementState, loadEngagement, saveEngagement } from './engagement';
import { PersonalBestEntry, PersonalBestMap, loadPersonalBests, savePersonalBests } from './personalBest';
import { UserPrefs, createDefaultPrefs, loadPrefs, savePrefs } from './prefs';

export interface LearningBackupV1 {
  schema: 'kid-logic-lab-backup-v1';
  exportedAt: number;
  sessions: SessionRecord[];
  engagement?: EngagementState;
  prefs?: UserPrefs;
  personalBests?: PersonalBestMap;
}

const VALID_GAME_ID_SET = new Set<string>(ALL_GAME_IDS);
const VALID_AGE_TIERS = new Set<AgeTier>(['junior', 'middle', 'senior']);
const VALID_THEME_SKINS = new Set<ThemeSkin>(['geometry', 'space', 'forest']);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function isValidSessionRecord(raw: unknown): raw is SessionRecord {
  if (!raw || typeof raw !== 'object') return false;
  const s = raw as Partial<SessionRecord>;
  if (typeof s.id !== 'string' || s.id.length === 0) return false;
  if (!isFiniteNumber(s.timestamp)) return false;
  if (typeof s.gameId !== 'string' || !VALID_GAME_ID_SET.has(s.gameId)) return false;
  if (typeof s.ageTier !== 'string' || !VALID_AGE_TIERS.has(s.ageTier as AgeTier)) return false;
  if (!isFiniteNumber(s.seed) || !isFiniteNumber(s.level) || s.level < 1) return false;
  if (!s.metrics || typeof s.metrics !== 'object') return false;
  if (
    !isFiniteNumber(s.metrics.asi) ||
    !isFiniteNumber(s.metrics.accuracy) ||
    !isFiniteNumber(s.metrics.cvRt) ||
    !isFiniteNumber(s.metrics.meanRtMs)
  ) {
    return false;
  }
  return Boolean(s.axisScores && typeof s.axisScores === 'object' && !Array.isArray(s.axisScores));
}

export function sanitizePrefs(raw: unknown): UserPrefs | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const p = raw as Partial<UserPrefs>;
  const defaults = createDefaultPrefs();
  const levels = { ...defaults.levels };

  if (p.levels && typeof p.levels === 'object' && !Array.isArray(p.levels)) {
    for (const [key, val] of Object.entries(p.levels)) {
      if (VALID_GAME_ID_SET.has(key) && isFiniteNumber(val)) {
        levels[key as GameId] = Math.max(1, Math.min(10, Math.floor(val)));
      }
    }
  }

  return {
    muted: Boolean(p.muted),
    reducedMotion: Boolean(p.reducedMotion),
    ageTier:
      typeof p.ageTier === 'string' && VALID_AGE_TIERS.has(p.ageTier as AgeTier)
        ? (p.ageTier as AgeTier)
        : defaults.ageTier,
    themeSkin:
      typeof p.themeSkin === 'string' && VALID_THEME_SKINS.has(p.themeSkin as ThemeSkin)
        ? (p.themeSkin as ThemeSkin)
        : defaults.themeSkin,
    nickname: typeof p.nickname === 'string' ? p.nickname.trim().slice(0, 16) : '',
    levels,
  };
}

export function sanitizeEngagement(raw: unknown): EngagementState | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const e = raw as Partial<EngagementState>;
  if (!Array.isArray(e.unlockedBadges)) return null;

  const unlockedBadges = e.unlockedBadges.filter((b): b is string => typeof b === 'string' && b.length > 0);
  const dailyCompleted: Record<string, GameId[]> = {};
  if (e.dailyCompleted && typeof e.dailyCompleted === 'object' && !Array.isArray(e.dailyCompleted)) {
    for (const [dateKey, list] of Object.entries(e.dailyCompleted)) {
      if (/^\d{8}$/.test(dateKey) && Array.isArray(list)) {
        dailyCompleted[dateKey] = list.filter(
          (gid): gid is GameId => typeof gid === 'string' && VALID_GAME_ID_SET.has(gid),
        );
      }
    }
  }

  return {
    unlockedBadges: Array.from(new Set(unlockedBadges)),
    dailyCompleted,
    totalSessions: isFiniteNumber(e.totalSessions) && e.totalSessions >= 0 ? Math.floor(e.totalSessions) : 0,
  };
}

export function sanitizePersonalBests(raw: unknown): PersonalBestMap | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out: PersonalBestMap = {};
  for (const [key, val] of Object.entries(raw)) {
    if (!key || !val || typeof val !== 'object' || Array.isArray(val)) continue;
    const entry = val as Partial<PersonalBestEntry>;
    if (
      typeof entry.metricKey === 'string' &&
      entry.metricKey.length > 0 &&
      typeof entry.label === 'string' &&
      typeof entry.unit === 'string' &&
      (entry.better === 'lower' || entry.better === 'higher') &&
      isFiniteNumber(entry.value) &&
      isFiniteNumber(entry.updatedAt)
    ) {
      out[key] = {
        metricKey: entry.metricKey,
        label: entry.label.slice(0, 64),
        value: entry.value,
        unit: entry.unit.slice(0, 16),
        better: entry.better,
        updatedAt: entry.updatedAt,
      };
    }
  }
  return out;
}

export async function exportSessionsJson(): Promise<string> {
  const sessions = await getAllSessions();
  const payload: LearningBackupV1 = {
    schema: 'kid-logic-lab-backup-v1',
    exportedAt: Date.now(),
    sessions,
    engagement: loadEngagement(),
    prefs: loadPrefs(),
    personalBests: loadPersonalBests(),
  };
  return JSON.stringify(payload, null, 2);
}

export async function importSessionsJson(jsonText: string): Promise<number> {
  const parsed = JSON.parse(jsonText) as Partial<LearningBackupV1>;
  if (parsed.schema !== 'kid-logic-lab-backup-v1' || !Array.isArray(parsed.sessions)) {
    throw new Error('無效的學習紀錄備份檔格式');
  }
  let imported = 0;
  for (const s of parsed.sessions) {
    if (isValidSessionRecord(s)) {
      await saveSession(s);
      imported += 1;
    }
  }
  const engagement = sanitizeEngagement(parsed.engagement);
  if (engagement) {
    saveEngagement(engagement);
  }
  const prefs = sanitizePrefs(parsed.prefs);
  if (prefs) {
    savePrefs(prefs);
  }
  const personalBests = sanitizePersonalBests(parsed.personalBests);
  if (personalBests) {
    savePersonalBests(personalBests);
  }
  return imported;
}
