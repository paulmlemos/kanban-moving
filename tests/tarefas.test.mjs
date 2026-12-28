import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { iniciar, encerrar, abrir, ir, dia } from './apoio.mjs';

before(() => iniciar()); after(encerrar);

const v = d => ({ titulo: 'V', etapa: 'roteiro', canalId: 'c1', responsavel: 'paul', data: '', prioridade: 'Normal', resultado: '', cenas: [], checklist: [], createdAt: 1, ...d });
const banco = () => ({ dark__canais: { itens: { c1: { nome: 'Canal Um', plataformas: [], createdAt: 1 } } }, dark__videos__202612: { itens: {
  hoje: v({ titulo: 'Vence hoje', data: dia(0) }), atraso: v({ titulo: 'Atrasado', data: dia(-2), responsavel: 'priscila', prioridade: 'Alta' }),
  semdono: v({ titulo: 'Ideia solta', responsavel: '', data: dia(0) }), anotar: v({ titulo: 'Velho', etapa: 'publicado', data: dia(-9) }), pronto: v({ titulo: 'Pronto', etapa: 'publicado', data: dia(-9), resultado: 'Repetir' }) } } });
const etapa = (p, id) => p.evaluate(i => window.__banco.dark__videos__202612.itens[i].etapa, id);

test('Início: cada pessoa vê os seus vídeos no card Hoje, e o clique abre o vídeo', async () => {
  const { p, erros, ctx } = await abrir({ aba: 'inicio', banco: banco() });
  const card = u => p.locator(`#sec-hoje .hoje-hero[data-user="${u}"]`);
  await card('paul').locator('text=Vence hoje').waitFor();
  const paul = await card('paul').locator('[data-hoje="strip"]').innerText(), pri = await card('priscila').locator('[data-hoje="strip"]').innerText();
  assert.match(paul, /Vídeo: Vence hoje \(Roteiro\)/); assert.match(paul, /Anotar resultado: Velho/); assert.doesNotMatch(paul, /Atrasado|Ideia solta|Pronto/);
  assert.match(pri, /Atrasado/); assert.doesNotMatch(pri, /Vence hoje/);
  await card('paul').locator('.hoje-chip', { hasText: 'Vence hoje' }).locator('.hoje-chip-text').click();
  assert.equal(await p.inputValue('#dkModal .proj-modal-title-input'), 'Vence hoje'); assert.deepEqual(erros, []); await ctx.close();
});

test('Gestão de Tarefas: vídeos ao lado das tarefas comuns, com filtro por pessoa, e sem cópia em mmtasks__', async () => {
  const { p, erros, ctx } = await abrir({ aba: 'tarefas', banco: banco() });
  await p.evaluate(() => addTask('lios', 'Tarefa comum', '', '', ['paul'], '', ''));
  const lista = p.locator('#tvPanelLista'); await lista.locator('text=Vence hoje').waitFor();
  const t = await lista.innerText(); assert.match(t, /Tarefa comum/); assert.match(t, /Canais Dark · Canal Um/i); assert.doesNotMatch(t, /Ideia solta|Pronto/);
  await p.click('#tvUserFilters [data-uid="priscila"]'); const pri = await lista.innerText(); assert.match(pri, /Atrasado/); assert.doesNotMatch(pri, /Vence hoje|Tarefa comum/);
  for (const w of ['calendario', 'board', 'lista']) await p.click(`#tvViewSwitch [data-view="${w}"]`);
  assert.equal(await p.evaluate(() => Object.entries(localStorage).some(([k, x]) => k.startsWith('mmtasks__') && /Vence hoje|Atrasado/.test(x))), false);
  assert.deepEqual(erros, []); await ctx.close();
});

test('concluir pede confirmação e publica; cancelar não muda nada; tarefa comum continua concluindo', async () => {
  const { p, ctx } = await abrir({ aba: 'tarefas', banco: banco() });
  let aceitar = false; p.on('dialog', d => aceitar ? d.accept() : d.dismiss());
  const cb = p.locator('#tvPanelLista [data-action="tv-toggle"][data-id="hoje"]'); await cb.click(); assert.equal(await etapa(p, 'hoje'), 'roteiro');
  aceitar = true; await cb.click(); await cb.waitFor({ state: 'detached' }); assert.equal(await etapa(p, 'hoje'), 'publicado');
  await p.evaluate(() => addTask('lios', 'Comum', '', '', ['paul'], '', ''));
  await p.locator('#tvPanelLista .tw-pending-item', { hasText: 'Comum' }).locator('.tw-cb').click();
  assert.equal(await p.evaluate(() => loadTasks('lios').find(t => t.text === 'Comum').done), true);
  await p.locator('#tvPanelLista [data-action="tv-toggle"][data-id="anotar"]').click(); await p.selectOption('#dkModal [data-k="resultado"]', 'Escalar'); await p.click('#dkModal button.pri:has-text("Salvar")');
  await p.locator('#tvPanelLista [data-id="anotar"]').first().waitFor({ state: 'detached' }); await ctx.close();
});

test('contadores do Início incluem os vídeos mesmo carregados com outra tela aberta', async () => {
  const { p, ctx } = await abrir({ aba: 'dark-producao', banco: banco() }); await ir(p, 'inicio');
  assert.match(await p.locator('#dashGrid').innerText(), /TAREFAS A FAZER\s+3\s/i); await ctx.close();
});

test('Agenda do Dia mostra os vídeos e atualiza quando a outra pessoa muda a data', async () => {
  const { p, erros, ctx } = await abrir({ aba: 'agenda', banco: banco() });
  const h = p.locator(`.agenda-day-card[data-agenda-date="${dia(0)}"] [data-agenda="tasks"]`); await h.locator('text=Vence hoje').waitFor();
  const t = await h.innerText(); assert.match(t, /Atrasado/); assert.doesNotMatch(t, /Ideia solta/);
  await p.evaluate(d => window.__remoto('dark__videos__202612', { itens: { hoje: { data: d } } }), dia(20)); await h.locator('text=Vence hoje').waitFor({ state: 'detached' });
  await ir(p, 'dark-producao'); assert.deepEqual(erros, []); await ctx.close();
});
