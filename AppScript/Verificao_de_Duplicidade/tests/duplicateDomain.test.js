const test = require('node:test');
const assert = require('node:assert/strict');
const { CONFIG } = require('../src/config.js');
const { PureUtils } = require('../src/utils/pureUtils.js');
const { DuplicateDomain } = require('../src/core/duplicateDomain.js');

test('normalizeText trata acentos, espaços extras e preserva número 0', () => {
  assert.equal(PureUtils.normalizeText('  João   Silva '), 'joao silva');
  assert.equal(PureUtils.normalizeText(0), '0');
  assert.equal(PureUtils.normalizeText(null), '');
  assert.equal(PureUtils.normalizeText('   '), '');
});

test('analyzeAndPlanNotes identifica duplicados e preserva notas manuais', () => {
  const result = DuplicateDomain.analyzeAndPlanNotes({
    values: ['Cliente A', 'cliente a', 'Cliente B', ''],
    owners: ['Ana', 'Bruno', 'Carla', ''],
    existingNotes: ['Nota manual', 'Duplicado de linha 9.', 'Observação', 'Duplicado de linha 3.'],
    startRow: 2,
    noteTemplate: CONFIG.MENSAGENS.NOTA_DUPLICADO,
    notePrefix: CONFIG.NOTE_PREFIX,
    defaultOwnerLabel: CONFIG.MENSAGENS.RESPONSAVEL_NAO_INFORMADO,
    normalizer: PureUtils.normalizeText
  });

  assert.equal(result.duplicates.length, 1);
  assert.equal(result.duplicates[0].linha, 3);
  assert.equal(result.duplicates[0].linhaOriginal, 2);
  assert.deepEqual(result.updatedNotes, [['Nota manual'], ['Duplicado de linha 2.'], ['Observação'], ['']]);
  assert.equal(result.notesChanged, true);
  assert.equal(result.totalProcessed, 3);
  assert.equal(result.totalEmpty, 1);
});

test('evaluateEditedRows suporta colagem múltipla e limpa notas obsoletas', () => {
  const evaluation = DuplicateDomain.evaluateEditedRows({
    allValues: ['Alpha', 'Beta', 'alpha', 'Gamma'],
    allOwners: ['A', 'B', 'C', 'D'],
    existingNotes: ['', 'Duplicado de linha 9.', '', ''],
    startRow: 2,
    editedStartRow: 3,
    editedEndRow: 4,
    noteTemplate: CONFIG.MENSAGENS.NOTA_DUPLICADO,
    notePrefix: CONFIG.NOTE_PREFIX,
    defaultOwnerLabel: CONFIG.MENSAGENS.RESPONSAVEL_NAO_INFORMADO,
    normalizer: PureUtils.normalizeText
  });

  assert.equal(evaluation.matches.length, 1);
  assert.equal(evaluation.matches[0].linhaEditada, 4);
  assert.equal(evaluation.matches[0].linhaOriginal, 2);
  assert.deepEqual(evaluation.noteUpdates, [
    { row: 3, note: '' },
    { row: 4, note: 'Duplicado de linha 2.' }
  ]);
});

test('formatManualSummary limita quantidade de itens no alerta', () => {
  const duplicates = Array.from({ length: 40 }, (_, i) => ({
    linha: i + 3,
    valor: `V${i}`,
    linhaOriginal: 2,
    responsavelOriginal: 'Ana'
  }));
  const text = DuplicateDomain.formatManualSummary(
    { duplicates, totalProcessed: 41, totalUnique: 1, totalEmpty: 0 },
    30,
    CONFIG.MENSAGENS
  );
  assert.match(text, /mais 10 duplicado/);
});
