/**
 * Adaptador Google Calendar API v3 (Advanced Service) com escopo mínimo calendar.events e retry.
 */

const CalendarAdapter = Object.freeze({
  /**
   * Cria evento de atendimento no calendário configurado com envio de convites.
   * @param {Object} params
   * @param {Date|string} params.data
   * @param {Date|string} params.horaChegada
   * @param {string} params.setor
   * @param {string} params.nomeCliente
   * @param {string} params.telefone
   * @param {string} params.atendente
   * @param {string} params.tipo
   * @param {Array<string>} params.emails
   * @param {string} params.timeZone
   * @returns {string} ID do evento criado.
   */
  createAttendanceEvent(params) {
    if (!Array.isArray(params.emails) || params.emails.length === 0) {
      throw new Error(`Nenhum e-mail válido configurado para o setor "${params.setor}".`);
    }

    const timeZone = params.timeZone || Session.getScriptTimeZone();
    const dateYmd = normalizeDatePart_(params.data, timeZone);
    const timeHms = normalizeTimePart_(params.horaChegada, timeZone);
    const { startDateTime, endDateTime } = AttendanceDomain.buildEventDateRange(
      dateYmd,
      timeHms,
      CONFIG.CALENDAR.DURACAO_MINUTOS
    );

    const resource = {
      summary: `Atendimento - ${params.setor} - ${params.nomeCliente}`,
      description: AttendanceDomain.formatEventDescription(params),
      start: { dateTime: startDateTime, timeZone },
      end: { dateTime: endDateTime, timeZone },
      attendees: params.emails.map((email) => ({ email }))
    };

    const calendarId = ConfigAdapter.getCalendarId();
    const created = RetryUtils.withRetry(() =>
      Calendar.Events.insert(resource, calendarId, { sendUpdates: 'all' })
    );

    AppLogger.info('calendar_event_created', {
      setor: params.setor,
      eventId: created && created.id ? created.id : ''
    });
    return created && created.id ? created.id : '';
  }
});

function normalizeDatePart_(value, timeZone) {
  if (value instanceof Date && !isNaN(value.getTime())) {
    return Utilities.formatDate(value, timeZone, CONFIG.CALENDAR.FORMATO_DATA);
  }
  const text = String(value || '').trim();
  const brMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  if (brMatch) {
    return `${brMatch[3]}-${brMatch[2]}-${brMatch[1]}`;
  }
  return text;
}

function normalizeTimePart_(value, timeZone) {
  if (value instanceof Date && !isNaN(value.getTime())) {
    return Utilities.formatDate(value, timeZone, CONFIG.CALENDAR.FORMATO_HORA);
  }
  const text = String(value || '').trim();
  if (/^\d{2}:\d{2}$/.test(text)) {
    return `${text}:00`;
  }
  return text;
}
