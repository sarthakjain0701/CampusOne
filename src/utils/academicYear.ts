/* ==========================================================================
   CAMPUSONE — CENTRALIZED ACADEMIC SESSION RESOLVER (L02)
   - Reads the authoritative institutional session from PAMS_CONFIG.ACADEMIC_YEAR.
   - Never guesses a rollover month (January/July/etc.) when unconfigured.
   - Always preserves historical record-specific academic years.
   - Preserves original display format (e.g. "2025–26") while normalizing dashes
     for reliable cross-module comparisons.
   ========================================================================== */

export const AcademicYear = {
  /**
   * Returns the configured institutional academic year string as-is, or null
   * when PAMS_CONFIG.ACADEMIC_YEAR is unavailable or empty.
   */
  getConfigured(): string | null {
    const raw = (typeof window !== 'undefined' && window.PAMS_CONFIG)
      ? window.PAMS_CONFIG.ACADEMIC_YEAR
      : null;
    if (typeof raw !== 'string') return null;
    const trimmed = raw.trim();
    return trimmed.length > 0 ? trimmed : null;
  },

  /**
   * Resolves a record's academic year without overwriting historical values.
   * Priority: explicit record value -> configured institutional value -> caller fallback -> empty string.
   */
  resolve(recordYear?: string | null, fallback?: string | null): string {
    if (typeof recordYear === 'string' && recordYear.trim().length > 0) {
      return recordYear.trim();
    }
    const configured = this.getConfigured();
    if (configured) return configured;
    if (typeof fallback === 'string' && fallback.trim().length > 0) {
      return fallback.trim();
    }
    return '';
  },

  /**
   * Normalizes en-dash / em-dash / hyphen separators solely for equality checks.
   * Does not mutate stored or displayed values.
   */
  normalize(year?: string | null): string {
    if (typeof year !== 'string') return '';
    return year.trim().replace(/[–—]/g, '-');
  },

  /**
   * Safely compares two academic year labels regardless of dash character (e.g. "2025–26" === "2025-26").
   */
  matches(a?: string | null, b?: string | null): boolean {
    const na = this.normalize(a);
    const nb = this.normalize(b);
    return na.length > 0 && na === nb;
  }
};
