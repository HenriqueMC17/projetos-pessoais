/**
 * Retry com Exponential Backoff + Full Jitter para chamadas externas/APIs Google.
 */

const RetryUtils = Object.freeze({
  /**
   * Executa função com retry em falhas transitórias (429, 5xx, rate limit).
   * @template T
   * @param {function(): T} fn
   * @param {Object} [options]
   * @param {number} [options.maxAttempts]
   * @param {number} [options.baseDelayMs]
   * @param {number} [options.maxDelayMs]
   * @param {function(Error): boolean} [options.isRetryable]
   * @returns {T}
   */
  withRetry(fn, options) {
    const cfg = options || {};
    const maxAttempts = cfg.maxAttempts || CONFIG.RETRY.MAX_ATTEMPTS;
    const baseDelayMs = cfg.baseDelayMs || CONFIG.RETRY.BASE_DELAY_MS;
    const maxDelayMs = cfg.maxDelayMs || CONFIG.RETRY.MAX_DELAY_MS;
    const isRetryable = cfg.isRetryable || defaultIsRetryableError_;

    let lastError;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return fn();
      } catch (error) {
        lastError = error;
        if (attempt >= maxAttempts || !isRetryable(error)) {
          throw error;
        }
        const cap = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, attempt - 1));
        const delayMs = Math.floor(Math.random() * cap);
        AppLogger.warn('retry_scheduled', { attempt, maxAttempts, delayMs, error });
        Utilities.sleep(Math.max(50, delayMs));
      }
    }
    throw lastError;
  }
});

/**
 * Identifica erros transitórios em serviços Google Calendar / APIs REST.
 * @param {Error} error
 * @returns {boolean}
 */
function defaultIsRetryableError_(error) {
  const message = String(error && error.message ? error.message : '');
  return /(429|500|502|503|504|rate ?limit|quota|backendError|timeout|Service invoked too many times|temporarily unavailable)/i.test(message);
}
