import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { iniciar, encerrar, abrir, ir } from './apoio.mjs';

before(() => iniciar()); after(encerrar);

test('todas as telas atuais abrem sem erro de JavaScript', async () => {
  const { p, erros, ctx } = await abrir({ aba: 'inicio' });
  const abas = await p.$$eval('[data-main-tab]', l => [...new Set(l.map(b => b.dataset.mainTab))]);
  assert.equal(abas.length, 16);
  for (const a of abas) { await ir(p, a); assert.equal(await p.locator('.main-tab.active').count(), 1, a); }
  assert.deepEqual(erros, []); await ctx.close();
});

test('quadro de posts atual continua criando e movendo cards', async () => {
  const { p, erros, ctx } = await abrir({ aba: 'clientes' });
  await p.evaluate(() => { selectClient('lios'); document.querySelector('#sec-cli-lios [data-tab="conteudos"]')?.click(); });
  const q = p.locator('#pb-lios'); await q.waitFor();
  await q.locator('.pb-add').first().click(); await q.locator('[data-f="title"]').fill('Post de teste'); await q.locator('.pb-save').click();
  const card = q.locator('.pb-card', { hasText: 'Post de teste' }); await card.waitFor();
  const de = await card.evaluate(c => c.closest('.pb-col').dataset.col), para = await card.locator('.pb-move option').nth(1).getAttribute('value');
  await card.locator('.pb-move').selectOption(para); await q.locator(`.pb-col[data-col="${para}"] .pb-card`, { hasText: 'Post de teste' }).waitFor();
  assert.notEqual(de, para); assert.deepEqual(erros, []); await ctx.close();
});

test('sync atual ignora os documentos dark__ e não grava neles', async () => {
  const banco = { _global: { data: { mm_teste: 'x' } }, dark__canais: { itens: { c1: { nome: 'C', plataformas: [], createdAt: 1 } } } };
  const { p, ctx } = await abrir({ aba: 'inicio', banco });
  await p.waitForFunction(() => localStorage.getItem('mm_teste') === 'x'); await p.waitForTimeout(500);
  assert.equal(await p.evaluate(() => Object.keys(localStorage).some(k => k.includes('dark__') || k === 'itens')), false);
  await p.evaluate(() => _pushToCloud());
  const g = await p.evaluate(() => window.__gravacoes); assert.ok(g.length); assert.ok(g.every(x => !x.id.startsWith('dark__') && !JSON.stringify(x.dados).includes('mmui')));
  await ctx.close();
});

test('nenhuma senha dos canais no código', () => {
  const s = readFileSync(new URL('../kanban-semanal.html', import.meta.url), 'utf8'), bloco = s.slice(s.indexOf('// ── CANAIS DARK ───'));
  assert.ok(bloco.length > 1000); assert.doesNotMatch(bloco, /(senha|password)\s*[:=]\s*['"][^'"]+/i);
});
