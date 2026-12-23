/**
 * Logger estruturado JSON para Cloud Logging (Stackdriver) com redação de PII.
 */

const AppLogger = Object.freeze({
  log(level, event, context) {
    const payload = {
      timestamp: new Date().toISOString(),
      service: CONFIG.APP_NAME,
      level,
      event,
      context: sanitizeLogContext_(context)
    };
    const serialized = JSON.stringify(payload);
    if (level === 'ERROR') console.error(serialized);
    else if (level === 'WARN') console.warn(serialized);
    else console.log(serialized);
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

function sanitizeLogContext_(context) {
  if (!context || typeof context !== 'object') return {};
  const out = {};
  Object.keys(context).forEach((key) => {
    const value = context[key];
    if (value instanceof Error) {
      out[key] = { name: value.name, message: PureUtils.redactPii(value.message || '') };
    } else if (typeof value === 'string') {
      out[key] = PureUtils.redactPii(value);
    } else {
      out[key] = value;
    }
  });
  return out;
}
