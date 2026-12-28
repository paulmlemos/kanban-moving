import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { iniciar, encerrar, abrir, ir, dia } from './apoio.mjs';

before(() => iniciar()); after(encerrar);

const v = d => ({ titulo: 'V', etapa: 'publicado', canalId: 'c1', responsavel: 'paul', data: '', prioridade: 'Normal', resultado: '', views: null, engaj: null, serie: '', cenas: [], checklist: [], createdAt: 1, ...d });
const canal = { dark__canais: { itens: { c1: { nome: 'Canal Um', plataformas: [], createdAt: 1 }, c2: { nome: 'Canal Dois', plataformas: [], createdAt: 2 } } } };

test('cálculos da sprint conferidos à mão', async () => {
  const { p, ctx } = await abrir();
  const r = await p.evaluate(() => {
    const t = (d, h = 12) => new Date(`2026-12-${String(d).padStart(2, '0')}T${String(h).padStart(2, '0')}:00:00`).getTime(), base = { canalId: 'c1', etapa: 'publicado', views: null, engaj: null, serie: '' };
    const s = { inicio: '2026-12-10', fim: '2026-12-23', canalId: 'c1', meta: 6 };
    const vs = [
      // semana anterior: completa 7 dias em 12/12, conta em conteúdo e não em produção
      { ...base, data: '2026-12-05', views: 100, engaj: 10, serie: 'A' },
      // no prazo; roteiro 9 -> edição 10 -> publicado 11 = 2 dias
      { ...base, data: '2026-12-11', views: 200, engaj: 10, serie: 'A', hist: { [t(9)]: 'roteiro', [t(10)]: 'edicao', [t(11)]: 'publicado' } },
      // 1 dia atrasado; roteiro 9 -> edição 10 -> publicado 13 = 4 dias
      { ...base, data: '2026-12-12', views: 1000, engaj: 30, serie: 'B', hist: { [t(9)]: 'roteiro', [t(10)]: 'edicao', [t(13)]: 'publicado' } },
      { ...base, data: '2026-12-13', views: 300, serie: 'B' }, { ...base, data: '2026-12-14', views: 250, serie: '' },
      // publicado há menos de 7 dias: views não entram
      { ...base, data: '2026-12-20', views: 99999 },
      // atrasado e fora de escopo
      { ...base, etapa: 'edicao', data: '2026-12-19' }, { ...base, canalId: 'c2', data: '2026-12-11', views: 5000 },
    ];
    return CanaisDark.resumoSprint(s, vs, '2026-12-22');
  });
  assert.equal(r.planejados, 6); assert.equal(r.publicados, 5); assert.equal(r.atrasados, 1);
  assert.equal(r.prazo, 1 / 3); assert.equal(r.ciclo, 3); assert.deepEqual(r.lenta, { etapa: 'edicao', dias: 2 });
  assert.equal(r.medidos, 5); assert.equal(r.mediana, 250); assert.equal(r.taxa, 50 / 1300); assert.equal(r.destaques, 1);
  assert.deepEqual(r.series.map(x => [x.serie, x.n, x.mediana]), [['B', 2, 650], ['', 1, 250], ['A', 2, 150]]);
  await ctx.close();
});

test('cada mudança de etapa grava a data, no quadro e no formulário', async () => {
  const { p, ctx } = await abrir({ banco: { ...canal, dark__videos__202612: { itens: { a: v({ etapa: 'roteiro', titulo: 'Antigo' }) } } } });
  await p.selectOption('[data-mover="a"]', 'edicao'); await p.waitForSelector('[data-etapa="edicao"] .pb-card');
  await p.click('.pb-card-title'); await p.selectOption('[data-k="etapa"]', 'revisao'); await p.fill('[data-k="serie"]', 'Série X'); await p.click('#dkModal button.pri:has-text("Salvar")'); await p.waitForSelector('[data-etapa="revisao"] .pb-card');
  const a = await p.evaluate(() => window.__banco.dark__videos__202612.itens.a); assert.deepEqual(Object.values(a.hist), ['edicao', 'revisao']); assert.equal(a.serie, 'Série X');
  await p.fill('[name="titulo"]', 'Nova'); await p.press('[name="titulo"]', 'Enter'); await p.waitForSelector('[data-etapa="ideia"] .pb-card');
  assert.deepEqual(await p.evaluate(() => Object.values(window.__banco).flatMap(d => Object.values(d.itens || {})).filter(x => x.titulo === 'Nova').map(x => Object.values(x.hist))), [['ideia']]);
  await ctx.close();
});

test('criar, fechar e ver a sprint em Resultados e no Início', async () => {
  const { p, erros, ctx } = await abrir({ aba: 'dark-resultados', banco: { ...canal, dark__videos__202612: { itens: { a: v({ titulo: 'Pub', data: dia(0) }), b: v({ titulo: 'Tarde', etapa: 'edicao', data: dia(-3) }), c: v({ titulo: 'Velho', data: dia(-9), views: 10 }) } } } });
  await p.click('text=+ Nova sprint'); await p.fill('[data-k="inicio"]', dia(0)); await p.fill('[data-k="fim"]', dia(-1)); await p.click('#dkModal button.pri:has-text("Salvar")');
  assert.match(await p.textContent('.dk-err'), /fim não pode/);
  await p.fill('[data-k="inicio"]', dia(-5)); await p.fill('[data-k="fim"]', dia(8)); await p.selectOption('[data-k="canalId"]', 'c1'); await p.fill('[data-k="pergunta"]', 'Qual série?'); await p.click('#dkModal button.pri:has-text("Salvar")');
  const bl = p.locator('.dk-sprint'); await bl.waitFor(); let t = await bl.innerText();
  assert.match(t, /Sprint 1/); assert.match(t, /Dia 6 de 14/); assert.match(t, /Publicados\s+1 de 14/); assert.match(t, /Atrasados agora\s+1/); assert.match(t, /mínimo de 5 vídeos/);
  await p.click('[data-act="sprint"]'); await p.fill('[data-k="cliques"]', '200'); await p.fill('[data-k="vendas"]', '5'); await p.fill('[data-k="comissao"]', '74.5'); await p.fill('[data-k="manter"]', 'Série A'); await p.click('#dkModal button.pri:has-text("Salvar")');
  await bl.locator('.dk-fecho').waitFor(); t = await bl.innerText(); assert.match(t, /R\$\s74,50/); assert.match(t, /2,5%/); assert.match(t, /Série A/);
  await ir(p, 'inicio'); assert.match(await p.innerText('#dkHome'), /Sprint 1: 1 de 14 publicados\s+1 atrasado\s+1 sem resultado/);
  await p.click('#dkHome button'); await p.waitForSelector('#main-dark-resultados.active .dk-sprint'); assert.deepEqual(erros, []); await ctx.close();
});

test('Resultados: salvos + compartilhamentos e múltiplo da mediana a partir de 5 vídeos medidos', async () => {
  const it = {}; [100, 100, 100, 100, 350].forEach((n, i) => { it['v' + i] = v({ titulo: 'T' + i, data: dia(-10 - i), views: n }); });
  const { p, ctx } = await abrir({ aba: 'dark-resultados', banco: { ...canal, dark__videos__202612: { itens: it } } });
  assert.match(await p.innerText('[data-linha="v4"]'), /3,5× a mediana/); assert.equal(await p.locator('.dk-mult.top').count(), 1);
  await p.fill('[data-linha="v4"] [data-campo="engaj"]', '20'); await p.press('[data-linha="v4"] [data-campo="engaj"]', 'Tab');
  assert.equal(await p.evaluate(() => window.__banco.dark__videos__202612.itens.v4.engaj), 20); await ctx.close();
});
