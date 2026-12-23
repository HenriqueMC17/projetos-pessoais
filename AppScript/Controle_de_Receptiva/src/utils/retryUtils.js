/**
 * Retry com Exponential Backoff + Full Jitter para UrlFetchApp.
 */

const RetryUtils = Object.freeze({
  fetchWithRetry(url, options) {
    const maxAttempts = CONFIG.RETRY.MAX_ATTEMPTS;
    const baseDelayMs = CONFIG.RETRY.BASE_DELAY_MS;
    const maxDelayMs = CONFIG.RETRY.MAX_DELAY_MS;

    let lastError;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const response = UrlFetchApp.fetch(url, options);
        const code = response.getResponseCode();
        if (code >= 200 && code < 300) {
          return response;
        }
        const retryableStatus = code === 429 || code >= 500;
        if (!retryableStatus || attempt >= maxAttempts) {
          throw new Error(`HTTP ${code} ao consultar serviço de feriados.`);
        }
        const retryAfterMs = parseRetryAfterMs_(response.getAllHeaders());
        const backoffMs = computeFullJitterMs_(baseDelayMs, maxDelayMs, attempt);
        const sleepMs = Math.max(retryAfterMs, backoffMs);
        AppLogger.warn('http_retry_scheduled', { attempt, maxAttempts, code, sleepMs });
        Utilities.sleep(sleepMs);
      } catch (error) {
        lastError = error;
        if (attempt >= maxAttempts || !isTransientFetchError_(error)) {
          throw error;
        }
        const sleepMs = computeFullJitterMs_(baseDelayMs, maxDelayMs, attempt);
        AppLogger.warn('http_exception_retry', { attempt, maxAttempts, sleepMs, error });
        Utilities.sleep(sleepMs);
      }
    }
    throw lastError;
  }
});

function computeFullJitterMs_(baseDelayMs, maxDelayMs, attempt) {
  const cap = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, attempt - 1));
  return Math.max(50, Math.floor(Math.random() * cap));
}

function parseRetryAfterMs_(headers) {
  if (!headers || typeof headers !== 'object') return 0;
  const key = Object.keys(headers).find((k) => k.toLowerCase() === 'retry-after');
  if (!key) return 0;
  const seconds = Number(headers[key]);
  if (isNaN(seconds) || seconds <= 0) return 0;
  return Math.min(CONFIG.RETRY.MAX_DELAY_MS, seconds * 1000);
}

function isTransientFetchError_(error) {
  const message = String(error && error.message ? error.message : '');
  return /(timeout|dns|address unavailable|socket|connection|429|5\d\d|service error)/i.test(message);
}
