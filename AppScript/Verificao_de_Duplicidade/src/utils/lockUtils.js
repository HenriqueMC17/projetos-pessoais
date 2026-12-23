/**
 * Controle de concorrência via LockService com liberação garantida.
 */

const LockUtils = Object.freeze({
  withScriptLock(operation, timeoutMs, busyMessage) {
    const lock = LockService.getScriptLock();
    const waitMs = timeoutMs || CONFIG.LOCK.TIMEOUT_MS;
    if (!lock.tryLock(waitMs)) {
      throw new Error(busyMessage || CONFIG.MENSAGENS.ERRO_LOCK);
    }
    try {
      return operation();
    } finally {
      lock.releaseLock();
    }
  },

  tryWithScriptLock(operation, timeoutMs) {
    const lock = LockService.getScriptLock();
    const waitMs = timeoutMs || CONFIG.LOCK.EDIT_TIMEOUT_MS;
    if (!lock.tryLock(waitMs)) {
      AppLogger.warn('lock_skipped_busy', { waitMs });
      return false;
    }
    try {
      operation();
      return true;
    } finally {
      lock.releaseLock();
    }
  }
});
