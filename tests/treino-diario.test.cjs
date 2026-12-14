const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');

function fixture() {
  const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
    .find(([, code]) => code.includes('window.gerar='));
  assert.ok(script, 'Test the real packing-list script');
  const boxes = Array.from({ length: 10 }, () => ({ checked: false }));
  const nodes = {
    t: { value: 'treino' }, d: { value: '2h' }, out: { style: {} },
    'treino-diario': { hidden: true }, 'campeonato-carteirinha': { hidden: true },
    'trip-checklist': { hidden: true }, lista: { innerHTML: '' }, pct: { textContent: '' }, xp: {},
  };
  const storage = new Map();
  const window = {};
  vm.runInNewContext(script[1], {
    window,
    document: { getElementById: id => nodes[id], querySelectorAll: () => boxes },
    localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
  });
  return { nodes, window, boxes, storage };
}

test('training result has one canonical diary link outside the packing checkboxes', () => {
  assert.match(html, /<div id="lista"><\/div><p>Progresso:.*\n<p id="treino-diario" hidden>[^<]*<a href="https:\/\/diario\.asf\.surf\/" target="_blank" rel="noopener">[^<]*abre em nova aba\)<\/a>/);
  const { nodes, window } = fixture();
  assert.equal(nodes['treino-diario'].hidden, true);
  window.gerar();
  assert.equal(nodes['treino-diario'].hidden, false);
  assert.match(nodes.lista.innerHTML, / Caderno de treino<\/label>/);
  assert.equal((nodes.lista.innerHTML.match(/type="checkbox"/g) || []).length, 10);
  assert.doesNotMatch(nodes.lista.innerHTML, /<a\b/);
});

test('switching packing lists hides the diary link without changing XP or progress logic', () => {
  const { nodes, window, boxes, storage } = fixture();
  window.gerar();
  assert.equal(storage.get('asf_xp'), 10);
  boxes[0].checked = true;
  window.ck();
  assert.equal(nodes.pct.textContent, '10%');
  boxes.forEach(box => { box.checked = true; });
  window.ck();
  assert.equal(nodes.pct.textContent, '100%');
  assert.equal(storage.get('asf_xp'), 25);
  for (const [mode, total] of [['free', 10], ['campeonato', 12], ['trip', 12]]) {
    nodes.t.value = mode;
    window.gerar();
    assert.equal(nodes['treino-diario'].hidden, true);
    assert.equal((nodes.lista.innerHTML.match(/type="checkbox"/g) || []).length, total);
  }
  assert.equal(storage.get('asf_xp'), 55);
  nodes.t.value = 'treino';
  window.gerar();
  assert.equal(nodes['treino-diario'].hidden, false);
});

test('championship and surf trip offer distinct official next steps outside the checkboxes', () => {
  assert.match(html, /<p id="campeonato-carteirinha" hidden>Se precisar emitir a carteirinha ASF, <a href="https:\/\/asf\.surf\/emitir\.html" target="_blank" rel="noopener">[^<]*abre em nova aba\)<\/a>\. A carteirinha não substitui os documentos nem a inscrição da prova/);
  assert.match(html, /<p id="trip-checklist" hidden><a href="https:\/\/asf\.surf\/surf-trip\/#checklist" target="_blank" rel="noopener">[^<]*abre em nova aba\)<\/a>/);
  const { nodes, window, storage } = fixture();
  const ids = ['treino-diario', 'campeonato-carteirinha', 'trip-checklist'];
  const visible = () => ids.filter(id => !nodes[id].hidden);
  assert.deepEqual(visible(), []);
  for (const [mode, id, total, last] of [
    ['campeonato', 'campeonato-carteirinha', 12, 'Carteirinha ASF, se for levar'],
    ['trip', 'trip-checklist', 12, 'Lista de viagem conferida'],
    ['free', null, 10, 'Dinheiro pro acarajé 😋'],
    ['treino', 'treino-diario', 10, 'Caderno de treino'],
    ['trip', 'trip-checklist', 12, 'Lista de viagem conferida'],
  ]) {
    nodes.t.value = mode;
    window.gerar();
    assert.deepEqual(visible(), id ? [id] : []);
    assert.equal((nodes.lista.innerHTML.match(/type="checkbox"/g) || []).length, total);
    assert.ok(nodes.lista.innerHTML.endsWith(last + '</label>'));
    assert.doesNotMatch(nodes.lista.innerHTML, /<a\b/);
  }
  assert.equal(storage.get('asf_xp'), 50);
});
