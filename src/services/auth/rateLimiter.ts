import { supabase, isSupabaseConfigured } from '../../lib/supabase';

const STORAGE_KEY = 'dukaanvaani_login_rate_limits';
export const MAX_FAILED_ATTEMPTS = 5;

export interface LockoutRecord {
  failedAttempts: number;
  lockedUntilMs: number | null;
}

export interface LockoutStatus {
  isLocked: boolean;
  retryAfterSeconds: number;
  failedAttempts: number;
  attemptsRemaining: number;
}

function normalizeIdentifier(identifier: string): string {
  return identifier.trim().toLowerCase() || 'anonymous';
}

function readStore(): Record<string, LockoutRecord> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, LockoutRecord>) : {};
  } catch {
    return {};
  }
}

function writeStore(data: Record<string, LockoutRecord>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage errors
  }
}

function computeLockDurationSeconds(failedAttempts: number): number {
  if (failedAttempts >= 10) return 300; // 5 minutes
  if (failedAttempts >= 8) return 180; // 3 minutes
  if (failedAttempts >= MAX_FAILED_ATTEMPTS) return 60; // 1 minute
  return 0;
}

export function getLocalLockoutStatus(
  identifier: string,
  nowMs = Date.now()
): LockoutStatus {
  const key = normalizeIdentifier(identifier);
  const store = readStore();
  const record = store[key];

  if (!record) {
    return {
      isLocked: false,
      retryAfterSeconds: 0,
      failedAttempts: 0,
      attemptsRemaining: MAX_FAILED_ATTEMPTS,
    };
  }

  if (record.lockedUntilMs && record.lockedUntilMs > nowMs) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((record.lockedUntilMs - nowMs) / 1000)
    );
    return {
      isLocked: true,
      retryAfterSeconds,
      failedAttempts: record.failedAttempts,
      attemptsRemaining: 0,
    };
  }

  // Lock window elapsed; keep attempt count for progressive escalation until success
  return {
    isLocked: false,
    retryAfterSeconds: 0,
    failedAttempts: record.failedAttempts,
    attemptsRemaining: Math.max(1, MAX_FAILED_ATTEMPTS - (record.failedAttempts % MAX_FAILED_ATTEMPTS)),
  };
}

export function recordLocalLoginAttempt(
  identifier: string,
  success: boolean,
  nowMs = Date.now()
): LockoutStatus {
  const key = normalizeIdentifier(identifier);
  const store = readStore();

  if (success) {
    delete store[key];
    writeStore(store);
    return {
      isLocked: false,
      retryAfterSeconds: 0,
      failedAttempts: 0,
      attemptsRemaining: MAX_FAILED_ATTEMPTS,
    };
  }

  const prev = store[key]?.failedAttempts ?? 0;
  const failedAttempts = prev + 1;
  const lockSeconds = computeLockDurationSeconds(failedAttempts);
  const lockedUntilMs = lockSeconds > 0 ? nowMs + lockSeconds * 1000 : null;

  store[key] = { failedAttempts, lockedUntilMs };
  writeStore(store);

  return {
    isLocked: lockSeconds > 0,
    retryAfterSeconds: lockSeconds,
    failedAttempts,
    attemptsRemaining: Math.max(0, MAX_FAILED_ATTEMPTS - failedAttempts),
  };
}

export async function checkLoginLockout(identifier: string): Promise<LockoutStatus> {
  const local = getLocalLockoutStatus(identifier);
  if (local.isLocked) return local;

  if (isSupabaseConfigured() && supabase) {
    try {
      const { data, error } = await supabase.rpc('check_login_lockout', {
        p_identifier: normalizeIdentifier(identifier),
      });
      if (!error && Array.isArray(data) && data[0]) {
        const row = data[0] as {
          is_locked: boolean;
          retry_after_seconds: number;
          failed_attempts: number;
        };
        if (row.is_locked) {
          return {
            isLocked: true,
            retryAfterSeconds: row.retry_after_seconds,
            failedAttempts: row.failed_attempts,
            attemptsRemaining: 0,
          };
        }
      }
    } catch {
      // Fall back to local lockout status if RPC unavailable
    }
  }

  return local;
}

export async function recordLoginAttempt(
  identifier: string,
  success: boolean
): Promise<LockoutStatus> {
  const local = recordLocalLoginAttempt(identifier, success);

  if (isSupabaseConfigured() && supabase) {
    try {
      const { data, error } = await supabase.rpc('record_login_attempt', {
        p_identifier: normalizeIdentifier(identifier),
        p_success: success,
      });
      if (!error && Array.isArray(data) && data[0]) {
        const row = data[0] as {
          is_locked: boolean;
          retry_after_seconds: number;
          failed_attempts: number;
        };
        if (row.is_locked) {
          return {
            isLocked: true,
            retryAfterSeconds: row.retry_after_seconds,
            failedAttempts: row.failed_attempts,
            attemptsRemaining: 0,
          };
        }
      }
    } catch {
      // Ignore RPC failures and use local status
    }
  }

  return local;
}
