const test = require('node:test');
const assert = require('node:assert/strict');
const { PureUtils } = require('../src/utils/pureUtils.js');
const { LeadsDomain } = require('../src/core/leadsDomain.js');

test('validateDistributionInput valida inteiro positivo, vendedores e teto de lote', () => {
  const ok = LeadsDomain.validateDistributionInput('2', ['Ana', 'Bruno', 'Ana'], ['Ana', 'Bruno'], 10);
  assert.equal(ok.valid, true);
  assert.equal(ok.qty, 2);

  assert.equal(LeadsDomain.validateDistributionInput(0, ['Ana'], ['Ana'], 10).valid, false);
  assert.equal(LeadsDomain.validateDistributionInput(1.5, ['Ana'], ['Ana'], 10).valid, false);
  assert.equal(LeadsDomain.validateDistributionInput(2, ['Carlos'], ['Ana'], 10).valid, false);
  assert.equal(LeadsDomain.validateDistributionInput(6, ['Ana', 'Bruno'], ['Ana', 'Bruno'], 10).valid, false);
});

test('planRoundRobinDistribution atribui de forma equilibrada apenas em leads vazios', () => {
  const rows = [
    ['1', 'A', '', '', ''],
    ['2', 'B', '', '', 'Existente'],
    ['3', 'C', '', '', ''],
    ['4', 'D', '', '', '']
  ];
  const plan = LeadsDomain.planRoundRobinDistribution(rows, ['Ana', 'Bruno'], 2, 4, 2);
  assert.equal(plan.updatesByRow.get(2), 'Ana');
  assert.equal(plan.updatesByRow.has(3), false);
  assert.equal(plan.updatesByRow.get(4), 'Bruno');
  assert.equal(plan.updatesByRow.get(5), 'Ana');
  assert.deepEqual(plan.stats.porVendedor, { Ana: 2, Bruno: 1 });
  assert.equal(plan.stats.totalDisponivel, 3);
  assert.equal(plan.stats.totalDistribuido, 3);
});

test('resolveStatusColumnIndex detecta Status na col F (nova) ou col I (legada)', () => {
  const newHeaders = ['ID', 'Nome', 'Tel', 'Cidade', 'Vendedor', 'Status', 'Data1', 'Retorno', 'Obs'];
  assert.equal(LeadsDomain.resolveStatusColumnIndex(newHeaders, 5), 5);
  const legacyHeaders = ['ID', 'Nome', 'Tel', 'Cidade', 'Vendedor', 'Data1', 'Retorno', 'Obs', 'Status'];
  assert.equal(LeadsDomain.resolveStatusColumnIndex(legacyHeaders, 5), 8);
});

test('runFullAudit detecta duplicados, divergências de status e inconsistências de dono', () => {
  const baseRows = [
    ['100', 'Lead 1', '', '', 'Ana', 'Novo', '2026-12-01'],
    ['100', 'Lead 1 dup', '', '', 'Ana', '', ''],
    ['200', 'Lead 2', '', '', 'Bruno', 'Fechado', '']
  ];
  const vendorData = [
    {
      vendor: 'Ana',
      statusColIndex: 5,
      rows: [
        ['100', 'Lead 1', '', '', 'Ana', 'Em Contato'],
        ['200', 'Lead 2', '', '', 'Ana', 'Fechado']
      ]
    }
  ];
  const res = LeadsDomain.runFullAudit(
    baseRows,
    vendorData,
    { id: 0, owner: 4, status: 5, firstContact: 6 },
    2
  );
  assert.equal(res.duplicados.length, 1);
  assert.equal(res.divergencias.length, 1);
  assert.equal(res.semStatus.length, 1);
  assert.equal(res.semPrimeiroContato.length, 1);
  assert.equal(res.inconsistenciasDistribuicao.length, 1);
});

test('diffProtectionEditors preserva dono e aplica diff mínimo', () => {
  const diff = LeadsDomain.diffProtectionEditors(
    ['owner@org.com', 'old@org.com', 'admin@org.com'],
    ['new@org.com', 'admin@org.com'],
    new Set(['owner@org.com'])
  );
  assert.deepEqual(diff.toRemove, ['old@org.com']);
  assert.deepEqual(diff.toAdd, ['new@org.com']);
});

test('sanitizeSheetName bloqueia caracteres inválidos e vazios', () => {
  assert.equal(PureUtils.sanitizeSheetName('  Vendedor A  '), 'Vendedor A');
  assert.throws(() => PureUtils.sanitizeSheetName(''));
  assert.throws(() => PureUtils.sanitizeSheetName('A/B'));
});
