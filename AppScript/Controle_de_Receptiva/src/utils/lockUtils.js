/**
 * LockService wrapper com timeout e release garantido.
 */

const LockUtils = Object.freeze({
  withScriptLock(operation, timeoutMs, busyMessage) {
    const lock = LockService.getScriptLock();
    const waitMs = timeoutMs || CONFIG.LOCK.TIMEOUT_MS;
    if (!lock.tryLock(waitMs)) {
      throw new Error(busyMessage || MENSAGENS.ERRO_LOCK);
    }
    try {
      return operation();
    } finally {
      lock.releaseLock();
    }
  }
});
