const test = require('node:test');
const assert = require('node:assert/strict');
const { CONFIG, CABECALHOS, MENSAGENS } = require('../src/config.js');
const { ReceptiveDomain } = require('../src/core/receptiveDomain.js');

test('parseStrictInt e validateMonthYear validam entradas corretamente', () => {
  assert.equal(ReceptiveDomain.parseStrictInt('12'), 12);
  assert.equal(ReceptiveDomain.parseStrictInt('12abc'), null);
  assert.equal(ReceptiveDomain.parseStrictInt('3.5'), null);
  assert.equal(ReceptiveDomain.validateMonthYear(12, 2026, CONFIG, MENSAGENS).valido, true);
  assert.equal(ReceptiveDomain.validateMonthYear(13, 2026, CONFIG, MENSAGENS).valido, false);
});

test('parseVendorSelection deduplica, detecta adição e rejeita inválido', () => {
  const vendors = ['ANA', 'BRUNO'];
  assert.deepEqual(ReceptiveDomain.parseVendorSelection('1,2,1', vendors), {
    action: 'selected',
    vendors: ['ANA', 'BRUNO']
  });
  assert.deepEqual(ReceptiveDomain.parseVendorSelection('3', vendors), {
    action: 'add',
    vendors: []
  });
  assert.deepEqual(ReceptiveDomain.parseVendorSelection('99,abc', vendors), {
    action: 'invalid',
    vendors: []
  });
});

test('extractHolidayIsoDates processa datas fixas e variáveis sem drift de timezone', () => {
  const payload = [
    { date: '01/01/2026' },
    { variableDates: { '2026': '03/04/2026' } },
    { date: '31/02/2026' }
  ];
  assert.deepEqual(ReceptiveDomain.extractHolidayIsoDates(payload, 2026), [
    '2026-01-01',
    '2026-04-03'
  ]);
});

test('calculateBusinessDays exclui domingos e feriados ISO', () => {
  // Dezembro 2026: dia 25 é sexta (feriado teste), dia 6 é domingo
  const days = ReceptiveDomain.calculateBusinessDays(12, 2026, new Set(['2026-12-25']));
  const isoList = days.map((d) => d.isoDate);
  assert.equal(isoList.includes('2026-12-06'), false);
  assert.equal(isoList.includes('2026-12-25'), false);
  assert.equal(isoList.includes('2026-12-01'), true);
});

test('buildTableGrid calcula largura dinâmica quando menos de 5 dias úteis', () => {
  const grid = ReceptiveDomain.buildTableGrid(
    [{ dataFormatada: '01/12/2026' }, { dataFormatada: '02/12/2026' }],
    ['ANA'],
    CONFIG,
    CABECALHOS
  );
  assert.equal(grid.totalCols, 7); // 2 tabelas * 3 cols + 1 espacamento
  assert.equal(grid.totalRows, 4); // (1 vendedora + 2 cabecalho + 1 espaco)
  assert.equal(grid.values[0][0], '01/12/2026');
  assert.equal(grid.values[1][4], 'VENDEDORA');
  assert.equal(grid.values[1][5], 'QUANTIDADE');
});

test('isValidHttpsUrl exige HTTPS estrito', () => {
  assert.equal(ReceptiveDomain.isValidHttpsUrl('https://rodriguesfas.github.io/holidays/national.json'), true);
  assert.equal(ReceptiveDomain.isValidHttpsUrl('http://inseguro.exemplo.com'), false);
});
