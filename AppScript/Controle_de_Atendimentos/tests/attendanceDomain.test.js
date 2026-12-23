const test = require('node:test');
const assert = require('node:assert/strict');
const { CONFIG } = require('../src/config.js');
const { AttendanceDomain } = require('../src/core/attendanceDomain.js');
const { PureUtils } = require('../src/utils/pureUtils.js');

test('validateFormPayload aceita dados completos e rejeita faltantes', () => {
  const ok = AttendanceDomain.validateFormPayload(
    ['Ana', 'Obs', 'Consulta', 'x', 'y', 'z', '09:00', '', '', ''],
    [new Date('2026-12-22'), '11999990000', 'Cliente Teste'],
    CONFIG
  );
  assert.equal(ok.valid, true);

  const missingBasic = AttendanceDomain.validateFormPayload(
    ['Ana', 'Obs', 'Consulta', 'x', 'y', 'z', '09:00'],
    ['', '11999990000', 'Cliente Teste'],
    CONFIG
  );
  assert.equal(missingBasic.valid, false);
});

test('computeNextId encontra maior inteiro ignorando vazios e textos', () => {
  assert.equal(AttendanceDomain.computeNextId([]), 1);
  assert.equal(AttendanceDomain.computeNextId([[1], [5], [''], [3], ['invalido']]), 6);
});

test('buildDashboardCounters ordena tipos e evita colisão de protótipo', () => {
  const rows = [
    ['d', 't', 'n', 1, 'a', 'toString', 'Em Espera'],
    ['d', 't', 'n', 2, 'a', 'Matrícula', 'Finalizado'],
    ['d', 't', 'n', 3, 'a', 'Matrícula', 'constructor']
  ];
  const result = AttendanceDomain.buildDashboardCounters(rows, CONFIG.STATUS, 5, 6);
  assert.deepEqual(result.statusRows, [[1], [0], [1]]);
  assert.deepEqual(result.tipoRows, [['Matrícula', 2], ['toString', 1]]);
  assert.equal(result.totalRegistros, 3);
});

test('parseSectorEmailsMap valida JSON e rejeita e-mails inválidos', () => {
  const map = AttendanceDomain.parseSectorEmailsMap(
    JSON.stringify({ Comercial: ['USER@EXEMPLO.ORG', 'user@exemplo.org'] })
  );
  assert.deepEqual(map.Comercial, ['user@exemplo.org']);
  assert.throws(() => AttendanceDomain.parseSectorEmailsMap(''));
  assert.throws(() => AttendanceDomain.parseSectorEmailsMap('{"TI":["invalido"]}'));
});

test('buildEventDateRange soma duração sem shift UTC', () => {
  const range = AttendanceDomain.buildEventDateRange('2026-12-22', '23:45:00', 30);
  assert.equal(range.startDateTime, '2026-12-22T23:45:00');
  assert.equal(range.endDateTime, '2026-12-23T00:15:00');
  assert.throws(() => AttendanceDomain.buildEventDateRange('2026-02-31', '10:00:00', 30));
});

test('PureUtils.redactPii mascara e-mail e telefone', () => {
  const masked = PureUtils.redactPii('Contato: teste@exemplo.org ou (11) 98765-4321');
  assert.equal(masked.includes('teste@exemplo.org'), false);
  assert.equal(masked.includes('98765-4321'), false);
});
