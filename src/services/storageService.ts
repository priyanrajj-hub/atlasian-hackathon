import { kvs, WhereConditions } from '@forge/kvs';
import { DEMO_DECISIONS, DEMO_PROJECT_KEY } from '../data/demoWorkspace.js';
import type { AppSettings, DecisionRecord } from '../types/domain.js';

const DECISION_PREFIX = 'decision:';
const SETTINGS_KEY = 'settings:app';
const AUDIT_PREFIX = 'audit:';
const SEEDED_FLAG_KEY = 'meta:demo-seeded';

export const DEFAULT_SETTINGS: AppSettings = {
  defaultProjectKey: DEMO_PROJECT_KEY,
  staleDocThresholdDays: 90,
  enableDemoFallback: true,
  allowRovoWriteActions: false,
  authorizedWriteProjects: [],
};

export interface AuditEntry {
  id: string;
  timestamp: string;
  action: string;
  actor: string;
  target: string;
  status: 'success' | 'denied' | 'error';
  detail: string;
}

const memoryStore = new Map<string, unknown>();

function isForgeKvsAvailable(): boolean {
  return Boolean(process.env.FORGE_APP_ID || process.env.KVS_ENDPOINT || process.env.FORGE_ENV);
}

async function kvGet<T>(key: string): Promise<T | undefined> {
  if (!isForgeKvsAvailable()) {
    return memoryStore.get(key) as T | undefined;
  }
  try {
    return (await kvs.get<T>(key)) ?? undefined;
  } catch {
    return memoryStore.get(key) as T | undefined;
  }
}

async function kvSet<T>(key: string, value: T): Promise<void> {
  memoryStore.set(key, value);
  if (!isForgeKvsAvailable()) {
    return;
  }
  try {
    await kvs.set(key, value);
  } catch {
    // Fallback already persisted in memoryStore for non-Forge test/dev contexts
  }
}

async function kvQueryPrefix<T>(prefix: string): Promise<Array<{ key: string; value: T }>> {
  if (!isForgeKvsAvailable()) {
    const items: Array<{ key: string; value: T }> = [];
    for (const [k, v] of memoryStore.entries()) {
      if (k.startsWith(prefix)) {
        items.push({ key: k, value: v as T });
      }
    }
    return items;
  }

  try {
    const all: Array<{ key: string; value: T }> = [];
    let cursor: string | undefined;
    do {
      const builder = kvs
        .query()
        .where('key', WhereConditions.beginsWith(prefix))
        .limit(20);
      if (cursor) {
        builder.cursor(cursor);
      }
      const page = await builder.getMany();
      for (const item of page.results) {
        all.push({ key: item.key, value: item.value as T });
      }
      cursor = page.nextCursor;
    } while (cursor);
    return all;
  } catch {
    const items: Array<{ key: string; value: T }> = [];
    for (const [k, v] of memoryStore.entries()) {
      if (k.startsWith(prefix)) {
        items.push({ key: k, value: v as T });
      }
    }
    return items;
  }
}

export async function getSettings(): Promise<AppSettings> {
  const stored = await kvGet<AppSettings>(SETTINGS_KEY);
  return { ...DEFAULT_SETTINGS, ...(stored ?? {}) };
}

export async function saveSettings(partial: Partial<AppSettings>): Promise<AppSettings> {
  const current = await getSettings();
  const next: AppSettings = {
    defaultProjectKey:
      typeof partial.defaultProjectKey === 'string' && partial.defaultProjectKey.trim()
        ? partial.defaultProjectKey.trim().toUpperCase()
        : current.defaultProjectKey,
    staleDocThresholdDays:
      typeof partial.staleDocThresholdDays === 'number' &&
      partial.staleDocThresholdDays >= 7 &&
      partial.staleDocThresholdDays <= 730
        ? Math.round(partial.staleDocThresholdDays)
        : current.staleDocThresholdDays,
    enableDemoFallback:
      typeof partial.enableDemoFallback === 'boolean'
        ? partial.enableDemoFallback
        : current.enableDemoFallback,
    allowRovoWriteActions:
      typeof partial.allowRovoWriteActions === 'boolean'
        ? partial.allowRovoWriteActions
        : current.allowRovoWriteActions,
    authorizedWriteProjects: Array.isArray(partial.authorizedWriteProjects)
      ? partial.authorizedWriteProjects
          .map((p) => String(p).trim().toUpperCase())
          .filter(Boolean)
      : current.authorizedWriteProjects,
  };
  await kvSet(SETTINGS_KEY, next);
  return next;
}

export async function ensureDemoDecisionsSeeded(): Promise<void> {
  const alreadySeeded = await kvGet<boolean>(SEEDED_FLAG_KEY);
  if (alreadySeeded) return;

  const existing = await kvQueryPrefix<DecisionRecord>(DECISION_PREFIX);
  if (existing.length === 0) {
    for (const decision of DEMO_DECISIONS) {
      await kvSet(`${DECISION_PREFIX}${decision.id}`, decision);
    }
  }
  await kvSet(SEEDED_FLAG_KEY, true);
}

export async function seedDemoWorkspaceDecisions(overwrite = false): Promise<number> {
  let count = 0;
  for (const decision of DEMO_DECISIONS) {
    const key = `${DECISION_PREFIX}${decision.id}`;
    const existing = await kvGet<DecisionRecord>(key);
    if (!existing || overwrite) {
      await kvSet(key, decision);
      count++;
    }
  }
  await kvSet(SEEDED_FLAG_KEY, true);
  return count;
}

export async function listDecisions(): Promise<DecisionRecord[]> {
  await ensureDemoDecisionsSeeded();
  const entries = await kvQueryPrefix<DecisionRecord>(DECISION_PREFIX);
  return entries
    .map((e) => e.value)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

export async function getDecisionById(id: string): Promise<DecisionRecord | undefined> {
  await ensureDemoDecisionsSeeded();
  return kvGet<DecisionRecord>(`${DECISION_PREFIX}${id}`);
}

export async function saveDecision(record: DecisionRecord): Promise<DecisionRecord> {
  await kvSet(`${DECISION_PREFIX}${record.id}`, record);
  return record;
}

export async function recordAuditEntry(entry: Omit<AuditEntry, 'id' | 'timestamp'>): Promise<AuditEntry> {
  const timestamp = new Date().toISOString();
  const id = `AUD-${Date.now().toString(36).toUpperCase()}`;
  const full: AuditEntry = {
    id,
    timestamp,
    ...entry,
  };
  await kvSet(`${AUDIT_PREFIX}${timestamp}:${id}`, full);
  return full;
}

export async function listAuditEntries(limit = 30): Promise<AuditEntry[]> {
  const entries = await kvQueryPrefix<AuditEntry>(AUDIT_PREFIX);
  return entries
    .map((e) => e.value)
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, limit);
}

export function clearMemoryStoreForTests(): void {
  memoryStore.clear();
}
