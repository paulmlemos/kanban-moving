import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { iniciar, encerrar, abrir, ir, dia } from './apoio.mjs';

before(() => iniciar()); after(encerrar);

const video = d => ({ titulo: 'V', etapa: 'ideia', canalId: 'c1', ofertaId: '', responsavel: '', data: '', prioridade: 'Normal', hook: '', linkRef: '', linkArquivo: '', linkPublicado: '', views: null, vendas: null, resultado: '', obs: '', roteiro: { desenvolvimento: '', cta: '' }, cenas: [], legenda: '', checklist: [], createdAt: 1, ...d });
const base = (vs = {}, vs2) => ({
  dark__canais: { itens: { c1: { nome: 'Canal Um', plataformas: ['TikTok'], createdAt: 1 }, c2: { nome: 'Canal Dois', plataformas: [], createdAt: 2 } } },
  dark__ofertas: { itens: { o1: { nome: 'Oferta Um', cta: 'Link na bio', createdAt: 1 } } },
  dark__videos__202611: { itens: vs }, ...(vs2 ? { dark__videos__202612: { itens: vs2 } } : {}),
});
const itens = p => p.evaluate(() => Object.entries(window.__banco).filter(([k]) => k.startsWith('dark__videos__')).flatMap(([, d]) => Object.entries(d.itens).map(([id, v]) => ({ id, ...v }))));
const naEtapa = (p, e) => p.locator(`#main-dark-producao [data-etapa="${e}"] .pb-card-title`).allTextContents();
const grava = p => p.click('#dkModal button.pri:has-text("Salvar")');

test('fluxo completo: canal, oferta, ideia, arrastar até Publicado, calendário, resultados e somas', async () => {
  const { p, erros, ctx } = await abrir({ aba: 'dark-canais' });
  await p.click('text=+ Novo canal');
  await p.fill('#dkModal .proj-modal-title-input', 'Meu Canal'); await p.check('[data-plat="TikTok"]'); await grava(p);
  await p.waitForSelector('[data-canal]');
  await ir(p, 'dark-ofertas'); await p.click('text=+ Nova oferta');
  await p.fill('#dkModal .proj-modal-title-input', 'Curso X'); await p.fill('[data-k="preco"]', '97.90'); await p.fill('[data-k="cta"]', 'Clique no link'); await grava(p);
  await p.waitForSelector('[data-oferta]');
  await ir(p, 'dark-producao');
  await p.fill('[name="titulo"]', 'Minha ideia'); await p.selectOption('[data-form="ideia"] [name="canal"]', { label: 'Meu Canal' }); await p.press('[name="titulo"]', 'Enter');
  await p.waitForSelector('.pb-card');
  assert.deepEqual(await naEtapa(p, 'ideia'), ['Minha ideia']);
  await p.click('.pb-card-title');
  assert.equal(await p.locator('[data-cena-txt]').count(), 2); assert.equal(await p.locator('[data-chk]').count(), 5);
  await p.selectOption('[data-k="ofertaId"]', { label: 'Curso X' });
  assert.equal(await p.inputValue('[data-k="roteiro.cta"]'), 'Clique no link');
  await p.click('text=+ Adicionar cena'); await p.fill('[data-cena-txt="2"]', 'prompt da cena 3'); await p.check('[data-chk="0"]');
  await p.fill('[data-k="linkPublicado"]', 'instagram.com/p/abc'); await grava(p);
  for (const e of ['roteiro', 'cenas', 'edicao', 'revisao', 'agendado', 'publicado']) {
    await p.dragAndDrop('.pb-card', `[data-etapa="${e}"] .pb-col-head`);
    await p.waitForSelector(`[data-etapa="${e}"] .pb-card`);
  }
  const [v] = await itens(p);
  assert.equal(v.etapa, 'publicado'); assert.equal(v.data, dia(0)); assert.equal(v.cenas[2].texto, 'prompt da cena 3'); assert.equal(v.checklist[0].done, true); assert.equal(v.linkPublicado, 'https://instagram.com/p/abc');
  await ir(p, 'dark-calendario');
  assert.match(await p.textContent(`[data-dia="${dia(0)}"]`), /Minha ideia/);
  await ir(p, 'dark-resultados');
  await p.fill('[data-campo="views"]', '1500'); await p.press('[data-campo="views"]', 'Tab');
  await p.fill('[data-campo="vendas"]', '4'); await p.press('[data-campo="vendas"]', 'Tab');
  await p.selectOption('[data-campo="resultado"]', 'Escalar');
  await ir(p, 'dark-canais');
  assert.equal(await p.textContent('[data-soma="views"]'), '1.500'); assert.equal(await p.textContent('[data-soma="vendas"]'), '4');
  assert.deepEqual(erros, []); await ctx.close();
});

test('somas atravessam meses, por canal, e contam vídeos sem número como zero', async () => {
  const { p, ctx } = await abrir({ aba: 'dark-canais', banco: base({ a: video({ views: 100, vendas: 1 }), b: video({ views: null }), x: video({ canalId: 'c2', views: 7, vendas: 7 }) }, { c: video({ views: 50, vendas: 2 }) }) });
  const s = async c => [await p.textContent(`[data-canal="${c}"] [data-soma="views"]`), await p.textContent(`[data-canal="${c}"] [data-soma="vendas"]`)];
  assert.deepEqual(await s('c1'), ['150', '3']); assert.deepEqual(await s('c2'), ['7', '7']); await ctx.close();
});

test('produção: ordem por data, filtros por canal e responsável, e seletor Mover', async () => {
  const { p, ctx } = await abrir({ banco: base({ a: video({ titulo: 'sem data' }), b: video({ titulo: 'depois', data: dia(5), responsavel: 'paul' }), c: video({ titulo: 'antes', data: dia(1), canalId: 'c2', prioridade: 'Alta' }) }) });
  assert.deepEqual(await naEtapa(p, 'ideia'), ['antes', 'depois', 'sem data']);
  assert.match(await p.textContent('[data-video="c"]'), /Alta[\s\S]*Canal Dois/);
  await p.selectOption('[data-filtro="canal"]', 'c1'); assert.deepEqual(await naEtapa(p, 'ideia'), ['depois', 'sem data']);
  await p.selectOption('[data-filtro="resp"]', 'paul'); assert.deepEqual(await naEtapa(p, 'ideia'), ['depois']);
  await p.selectOption('[data-mover="b"]', 'edicao'); await p.waitForSelector('[data-etapa="edicao"] .pb-card');
  assert.equal((await itens(p)).find(v => v.id === 'b').data, dia(5)); await ctx.close();
});

test('botão Novo vídeo da coluna cria o vídeo naquela etapa', async () => {
  const { p, ctx } = await abrir({ banco: base() });
  await p.click('[data-etapa="edicao"] .dk-novo'); assert.equal(await p.inputValue('[data-k="etapa"]'), 'edicao');
  await p.fill('#dkModal .proj-modal-title-input', 'Direto na edição'); await grava(p); await p.waitForSelector('[data-etapa="edicao"] .pb-card');
  assert.deepEqual(await naEtapa(p, 'edicao'), ['Direto na edição']); await ctx.close();
});

test('resultados: só publicados, maior view primeiro, e destaque a partir de 7 dias', async () => {
  const pub = d => video({ etapa: 'publicado', ...d });
  const { p, ctx } = await abrir({ aba: 'dark-resultados', banco: base({ a: pub({ titulo: 'sete', data: dia(-7), views: 10 }), b: pub({ titulo: 'seis', data: dia(-6), views: 900 }), c: pub({ titulo: 'anotado', data: dia(-20), views: 50, resultado: 'Repetir' }), d: video({ titulo: 'não publicado', data: dia(-30), views: 9999 }) }) });
  assert.deepEqual(await p.locator('#main-dark-resultados [data-linha] .dk-link').allTextContents(), ['seis', 'anotado', 'sete']);
  assert.deepEqual(await p.locator('tr.pend .dk-link').allTextContents(), ['sete']); assert.match(await p.textContent('[data-pendentes]'), /^1 vídeo/);
  await p.selectOption('[data-linha="a"] [data-campo="resultado"]', 'Descartar'); await p.waitForSelector('[data-pendentes]', { state: 'detached' });
  await ctx.close();
});

test('gravação envia só o campo alterado e não apaga a edição simultânea da outra pessoa', async () => {
  const { p, ctx } = await abrir({ banco: base({ a: video({ titulo: 'Original' }) }) });
  await p.click('.pb-card-title'); await p.fill('[data-k="legenda"]', 'minha legenda'); await p.fill('[data-k="roteiro.cta"]', 'meu cta');
  await p.evaluate(() => window.__remoto('dark__videos__202611', { itens: { a: { hook: 'hook da Priscila', roteiro: { desenvolvimento: 'dela' } } } }));
  await p.waitForTimeout(100); await grava(p); await p.waitForTimeout(100);
  const g = (await p.evaluate(() => window.__gravacoes)).filter(x => x.id.startsWith('dark__'));
  assert.deepEqual(g, [{ id: 'dark__videos__202611', dados: { itens: { a: { legenda: 'minha legenda', roteiro: { cta: 'meu cta' } } } } }]);
  const [v] = await itens(p); assert.equal(v.hook, 'hook da Priscila'); assert.deepEqual(v.roteiro, { desenvolvimento: 'dela', cta: 'meu cta' }); await ctx.close();
});

test('dado remoto não apaga o que está sendo digitado, e rascunho volta após recarregar', async () => {
  const { p, ctx } = await abrir({ banco: base({ a: video({ titulo: 'Original' }) }) });
  await p.fill('[name="titulo"]', 'digitando');
  await p.evaluate(() => window.__remoto('dark__videos__202611', { itens: { a: { titulo: 'Mudou' } } })); await p.waitForTimeout(100);
  assert.equal(await p.inputValue('[name="titulo"]'), 'digitando');
  await p.locator('[name="titulo"]').blur(); await p.waitForSelector('.pb-card-title:has-text("Mudou")'); assert.equal(await p.inputValue('[name="titulo"]'), 'digitando');
  await p.click('.pb-card-title'); await p.fill('[data-k="legenda"]', 'texto longo'); await p.reload();
  await p.waitForSelector('#dkModal.open'); assert.equal(await p.inputValue('[data-k="legenda"]'), 'texto longo'); await ctx.close();
});

test('importação: valida, ignora repetidos, cria em Ideia e escapa HTML', async () => {
  const { p, ctx } = await abrir({ banco: base({ a: video({ linkRef: 'https://www.instagram.com/reel/AAA/?igsh=1' }) }) });
  const r = (titulo, canal, link) => ({ titulo, canal, link_referencia: link, hook: 'h', observacao: 'o' });
  await p.click('text=Importar referências');
  await p.fill('#dkRefs', 'não é json'); await p.click('text=Conferir'); assert.match(await p.textContent('.dk-err'), /JSON válido/);
  await p.fill('#dkRefs', '```json\n' + JSON.stringify([r('<img src=x onerror="window.__xss=1">', 'canal um', 'https://tiktok.com/@x/video/1'), r('rep', 'Canal Um', 'https://instagram.com/reel/AAA'), r('rep2', 'Canal Um', 'https://www.tiktok.com/@x/video/1?utm_source=z'), r('js', 'Canal Um', 'javascript:alert(1)'), r('sem canal', 'Outro', 'https://a.com/1'), r('', 'Canal Um', 'https://a.com/2')]) + '\n```');
  await p.click('text=Conferir');
  assert.deepEqual((await p.locator('#dkPrev td:first-child').allTextContents()), ['Pronta', 'Ignorada: link repetido', 'Ignorada: link repetido', 'Ignorada: link inválido', 'Ignorada: canal não cadastrado', 'Ignorada: sem título']);
  await p.click('[data-m="importar"]'); await p.waitForSelector('.pb-card >> nth=1');
  const v = (await itens(p)).find(x => x.obs === 'o');
  assert.equal(v.etapa, 'ideia'); assert.equal(v.canalId, 'c1'); assert.equal(v.hook, 'h'); assert.equal(v.checklist.length, 5);
  assert.equal(await p.evaluate(() => window.__xss), undefined); await ctx.close();
});

test('exclusão: protege canal e oferta em uso, e apaga vídeo após confirmar', async () => {
  const { p, ctx } = await abrir({ aba: 'dark-canais', banco: base({ a: video({ titulo: 'Apagar', ofertaId: 'o1' }) }) });
  p.on('dialog', d => d.accept());
  await p.click('[data-canal="c1"] .dk-link'); await p.click('[data-m="excluir"]'); assert.match(await p.textContent('.dk-err'), /Pausado/); await p.click('#dkModal >> text=Cancelar');
  await ir(p, 'dark-ofertas'); await p.click('[data-oferta="o1"] .dk-link'); await p.click('[data-m="excluir"]'); assert.match(await p.textContent('.dk-err'), /Descartada/); await p.click('#dkModal >> text=Cancelar');
  await ir(p, 'dark-producao'); await p.click('.pb-card-title'); await p.click('[data-m="excluir"]'); await p.waitForSelector('.pb-card', { state: 'detached' });
  assert.deepEqual(await itens(p), []); await ctx.close();
});

test('validação de campos e aviso quando o banco recusa a gravação', async () => {
  const { p, ctx } = await abrir({ banco: base() });
  await p.click('text=+ Novo vídeo'); await grava(p); assert.match(await p.textContent('.dk-err'), /título/);
  await p.fill('#dkModal .proj-modal-title-input', 'T'); await p.fill('[data-k="views"]', '-5'); await grava(p); assert.match(await p.textContent('.dk-err'), /Views/);
  await p.fill('[data-k="views"]', ''); await p.fill('[data-k="linkRef"]', 'javascript:alert(1)'); await grava(p); assert.match(await p.textContent('.dk-err'), /Link inválido/);
  await p.fill('[data-k="linkRef"]', ''); await p.evaluate(() => { window.__falhar = 'permission-denied'; }); await grava(p);
  await p.waitForSelector('.dk-aviso.erro:has-text("não foi salva")'); await ctx.close();
});

test('cadastros iniciais entram sem nicho, meta, responsável e status', async () => {
  const { p, ctx } = await abrir({ aba: 'dark-canais' });
  await p.click('[data-act="iniciais"]'); await p.waitForSelector('[data-canal="pratica-de-familia"]');
  const c = await p.evaluate(() => window.__banco.dark__canais.itens);
  assert.deepEqual(Object.values(c).map(x => [x.nome, x.plataformas.join(), x.linkPerfil, x.nicho, x.meta, x.responsavel, x.status]), [['Nossa Casa de Três', 'Instagram,TikTok,Pinterest', 'https://www.instagram.com/nossacasadetres', '', null, '', ''], ['Prática de Família', 'Instagram,TikTok', 'https://www.instagram.com/praticadefamilia', '', null, '', '']]);
  await ctx.close();
});

test('celular: sem rolagem lateral da página e move pelo seletor', async () => {
  const { p, ctx } = await abrir({ celular: true, viewport: { width: 375, height: 812 }, banco: base({ a: video({ etapa: 'publicado', data: dia(-8), titulo: 'Um título bem comprido para testar a quebra no celular' }) }) });
  for (const a of ['producao', 'calendario', 'resultados', 'canais', 'ofertas']) { await ir(p, 'dark-' + a); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), a); }
  await ir(p, 'dark-producao'); await p.selectOption('[data-mover="a"]', 'revisao'); await p.waitForSelector('[data-etapa="revisao"] .pb-card'); await ctx.close();
});
