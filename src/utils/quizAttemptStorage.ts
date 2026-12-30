// Phase 3C (F09): Client-side quiz attempt persistence and authoritative countdown math.
// Grading remains strictly server-side; closed-browser/offline finalization requires backend support.

export interface PersistedQuizAttempt {
  quizId: string
  uid: string
  quizVersion: number
  startedAtEpochMs: number
  durationMinutes: number
  deadlineEpochMs: number
  answers: Record<string, number>
  pendingRetry: boolean
  lastError: string | null
  updatedAtEpochMs: number
}

export interface RemainingTimeInfo {
  effectiveEndEpochMs: number
  remainingMs: number
  expired: boolean
  expiredReason: 'DURATION' | 'DEADLINE' | null
}

const KEY_PREFIX = 'campusone_quiz_attempt_'

export function getAttemptStorageKey(uid: string, quizId: string): string {
  const safeUid = String(uid || '').trim().toLowerCase()
  const safeQuiz = String(quizId || '').trim()
  return `${KEY_PREFIX}${safeUid}_${safeQuiz}`
}

export function loadAttemptState(uid: string, quizId: string): PersistedQuizAttempt | null {
  if (!uid || !quizId || typeof localStorage === 'undefined') return null
  try {
    const raw = localStorage.getItem(getAttemptStorageKey(uid, quizId))
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<PersistedQuizAttempt>
    if (
      !parsed ||
      parsed.quizId !== quizId ||
      typeof parsed.startedAtEpochMs !== 'number' ||
      !Number.isFinite(parsed.startedAtEpochMs) ||
      typeof parsed.deadlineEpochMs !== 'number' ||
      !Number.isFinite(parsed.deadlineEpochMs)
    ) {
      return null
    }
    const cleanAnswers: Record<string, number> = {}
    if (parsed.answers && typeof parsed.answers === 'object' && !Array.isArray(parsed.answers)) {
      for (const [k, v] of Object.entries(parsed.answers)) {
        const n = Number(v)
        if (Number.isInteger(n) && n >= 0) cleanAnswers[k] = n
      }
    }
    return {
      quizId,
      uid: String(parsed.uid || uid),
      quizVersion: Number(parsed.quizVersion) || 1,
      startedAtEpochMs: parsed.startedAtEpochMs,
      durationMinutes: Math.max(1, Number(parsed.durationMinutes) || 30),
      deadlineEpochMs: parsed.deadlineEpochMs,
      answers: cleanAnswers,
      pendingRetry: Boolean(parsed.pendingRetry),
      lastError: typeof parsed.lastError === 'string' ? parsed.lastError : null,
      updatedAtEpochMs: Number(parsed.updatedAtEpochMs) || parsed.startedAtEpochMs
    }
  } catch {
    return null
  }
}

export function saveAttemptState(state: PersistedQuizAttempt): void {
  if (!state.uid || !state.quizId || typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(getAttemptStorageKey(state.uid, state.quizId), JSON.stringify({
      ...state,
      updatedAtEpochMs: Date.now()
    }))
  } catch {
    // Storage full/blocked: in-memory attempt continues safely.
  }
}

export function clearAttemptState(uid: string, quizId: string): void {
  if (!uid || !quizId || typeof localStorage === 'undefined') return
  try {
    localStorage.removeItem(getAttemptStorageKey(uid, quizId))
  } catch {
    // Ignore storage removal errors.
  }
}

export function clearUserAttemptStates(uid: string): void {
  if (!uid || typeof localStorage === 'undefined') return
  const prefix = `${KEY_PREFIX}${String(uid).trim().toLowerCase()}_`
  try {
    const keys: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k && k.startsWith(prefix)) keys.push(k)
    }
    keys.forEach(k => localStorage.removeItem(k))
  } catch {
    // Ignore storage cleanup errors.
  }
}

export function computeRemainingTime(params: {
  startedAtEpochMs: number
  durationMinutes: number
  deadlineEpochMs: number
  nowEpochMs: number
}): RemainingTimeInfo {
  const durationEnd = params.startedAtEpochMs + Math.max(1, Number(params.durationMinutes) || 30) * 60_000
  const deadlineEnd = Number(params.deadlineEpochMs)
  const effectiveEndEpochMs = Number.isFinite(deadlineEnd) ? Math.min(durationEnd, deadlineEnd) : durationEnd
  const remainingMs = Math.max(0, effectiveEndEpochMs - params.nowEpochMs)
  const expired = remainingMs <= 0
  let expiredReason: 'DURATION' | 'DEADLINE' | null = null
  if (expired) {
    expiredReason = Number.isFinite(deadlineEnd) && deadlineEnd <= durationEnd ? 'DEADLINE' : 'DURATION'
  }
  return { effectiveEndEpochMs, remainingMs, expired, expiredReason }
}

export function formatCountdown(remainingMs: number): string {
  const totalSec = Math.max(0, Math.ceil(remainingMs / 1000))
  const hours = Math.floor(totalSec / 3600)
  const minutes = Math.floor((totalSec % 3600) / 60)
  const seconds = totalSec % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return hours > 0 ? `${pad(hours)}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`
}
