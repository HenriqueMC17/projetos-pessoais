/**
 * Logger estruturado em JSON para Cloud Logging (Stackdriver) com redação de PII.
 */

const AppLogger = Object.freeze({
  /**
   * Emite entrada estruturada no log correspondente à severidade.
   * @param {'INFO'|'WARN'|'ERROR'} level
   * @param {string} event
   * @param {Object} [context]
   * @returns {void}
   */
  log(level, event, context) {
    const safeContext = sanitizeLogContext_(context);
    const payload = {
      timestamp: new Date().toISOString(),
      service: CONFIG.APP_NAME,
      level,
      event,
      context: safeContext
    };
    const serialized = JSON.stringify(payload);
    if (level === 'ERROR') {
      console.error(serialized);
    } else if (level === 'WARN') {
      console.warn(serialized);
    } else {
      console.log(serialized);
    }
  },

  info(event, context) {
    this.log('INFO', event, context);
  },

  warn(event, context) {
    this.log('WARN', event, context);
  },

  error(event, context) {
    this.log('ERROR', event, context);
  }
});

/**
 * Sanitiza valores de contexto para evitar vazamento de PII ou falhas de serialização.
 * @param {Object} [context]
 * @returns {Object}
 */
function sanitizeLogContext_(context) {
  if (!context || typeof context !== 'object') {
    return {};
  }
  const result = {};
  Object.keys(context).forEach((key) => {
    const value = context[key];
    if (value instanceof Error) {
      result[key] = {
        name: value.name,
        message: PureUtils.redactPii(value.message || '')
      };
      return;
    }
    if (typeof value === 'string') {
      result[key] = PureUtils.redactPii(value);
      return;
    }
    result[key] = value;
  });
  return result;
}
