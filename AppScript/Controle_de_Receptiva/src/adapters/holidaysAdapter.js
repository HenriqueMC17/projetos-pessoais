/**
 * Adaptador de feriados nacionais com CacheService + Retry/Backoff/Jitter.
 */

const HolidaysAdapter = Object.freeze({
  /**
   * Retorna Set de datas ISO 'YYYY-MM-DD' dos feriados para o ano.
   * @param {number} year
   * @returns {Set<string>}
   */
  getHolidayIsoSet(year) {
    if (!Number.isInteger(year) || year < CONFIG.MIN_YEAR || year > CONFIG.MAX_YEAR) {
      AppLogger.warn('invalid_year_for_holidays', { year });
      return new Set();
    }

    const cacheKey = CONFIG.CACHE.HOLIDAY_PREFIX + year;
    const cache = CacheService.getScriptCache();

    try {
      const cached = cache.get(cacheKey);
      if (cached) {
        const list = JSON.parse(cached);
        if (Array.isArray(list)) {
          AppLogger.info('holidays_cache_hit', { year, count: list.length });
          return new Set(list);
        }
      }
    } catch (cacheError) {
      AppLogger.warn('holidays_cache_read_failed', { year, error: cacheError });
    }

    const url = PropertiesAdapter.getHolidaysApiUrl();
    try {
      const response = RetryUtils.fetchWithRetry(url, {
        method: 'get',
        muteHttpExceptions: true,
        followRedirects: true
      });
      const body = response.getContentText();
      if (!body || body.trim() === '') {
        throw new Error('Resposta vazia da API de feriados.');
      }

      const payload = JSON.parse(body);
      const isoList = ReceptiveDomain.extractHolidayIsoDates(payload, year);
      const serialized = JSON.stringify(isoList);

      if (serialized.length <= CONFIG.CACHE.MAX_VALUE_BYTES) {
        try {
          cache.put(cacheKey, serialized, CONFIG.CACHE.HOLIDAY_TTL_SECONDS);
        } catch (putError) {
          AppLogger.warn('holidays_cache_write_failed', { year, error: putError });
        }
      }

      AppLogger.info('holidays_fetched', { year, count: isoList.length });
      return new Set(isoList);
    } catch (error) {
      AppLogger.warn('holidays_fetch_fallback_empty', { year, error });
      return new Set();
    }
  }
});
