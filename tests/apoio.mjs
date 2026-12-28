// Apoio dos testes: sobe o servidor isolado e troca o SDK do Firebase por um banco em memória.
// Nenhum teste conversa com a produção: além do banco falso, toda requisição externa é abortada.
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
import { criarServidor } from '../tools/servidor-local.mjs';

const html = readFileSync(new URL('../kanban-semanal.html', import.meta.url), 'utf8');
const hashPaul = html.match(/"paul":\{[^}]*"hash":"([0-9a-f]+)"/)[1];

// Firestore falso: guarda em window.__banco e anota cada gravação em window.__gravacoes.
function firebaseFalso() {
  const DEL = { __del: true }, ID = { __id: true }, ouvintes = [];
  const banco = window.__banco = JSON.parse(sessionStorage.getItem('__banco') || '{}');
  window.__gravacoes = [];
  const clone = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
  const mapa = v => v && typeof v === 'object' && !Array.isArray(v) && !v.__del;
  const merge = (a, b) => { for (const [k, v] of Object.entries(b)) { if (v && v.__del) delete a[k]; else if (mapa(v)) a[k] = merge(mapa(a[k]) ? a[k] : {}, v); else a[k] = clone(v); } return a; };
  const snapDoc = id => ({ id, exists: id in banco, data: () => clone(banco[id]) });
  const dentro = (id, f) => f.every(([op, v]) => op === '>=' ? id >= v : id < v);
  const snap = (f, mudancas) => { const docs = Object.keys(banco).filter(i => dentro(i, f)).map(snapDoc); return { docs, forEach: c => docs.forEach(c), metadata: { fromCache: false }, docChanges: () => mudancas.filter(i => dentro(i, f)).map(i => ({ type: i in banco ? 'modified' : 'removed', doc: snapDoc(i) })) }; };
  const avisa = id => { sessionStorage.setItem('__banco', JSON.stringify(banco)); ouvintes.forEach(o => { if (o.doc ? o.doc === id : dentro(id, o.f)) setTimeout(() => o.cb(o.doc ? snapDoc(id) : snap(o.f, [id])), 0); }); };
  const grava = (id, dados, opt) => { if (window.__falhar) { const e = new Error('negado'); e.code = window.__falhar; throw e; } window.__gravacoes.push({ id, dados: clone(dados) }); banco[id] = merge(opt && opt.merge ? banco[id] || {} : {}, dados); avisa(id); };
  window.__remoto = (id, dados) => { banco[id] = merge(banco[id] || {}, dados); avisa(id); };
  const doc = id => ({ id, set: async (d, o) => grava(id, d, o), get: async () => snapDoc(id), onSnapshot: (a, b) => { const cb = typeof a === 'function' ? a : b; ouvintes.push({ doc: id, cb }); setTimeout(() => cb(snapDoc(id)), 0); return () => {}; } });
  const consulta = f => ({ where: (_, op, v) => consulta([...f, [op, v]]), get: async () => snap(f, []), onSnapshot: cb => { ouvintes.push({ f, cb }); setTimeout(() => cb(snap(f, Object.keys(banco))), 0); return () => {}; } });
  const fs = { collection: () => ({ doc, ...consulta([]) }), batch: () => { const ops = []; return { update: (r, ...args) => ops.push(() => { const d = {}; for (let i = 0; i < args.length; i += 2) { const c = args[i].partes || [args[i]]; let o = d; c.slice(0, -1).forEach(p => { o = o[p] = o[p] || {}; }); o[c.at(-1)] = args[i + 1]; } grava(r.id, d, { merge: true }); }), set: (r, d) => ops.push(() => grava(r.id, d)), commit: async () => ops.forEach(f => f()) }; } };
  const firestore = () => fs;
  firestore.FieldPath = class { constructor(...p) { this.partes = p; } static documentId() { return ID; } };
  firestore.FieldValue = { delete: () => DEL, arrayUnion: (...v) => v };
  window.firebase = { initializeApp() {}, firestore, storage: () => ({ ref: () => ({}) }) };
}

let navegador, servidor, origem;
export async function iniciar({ local = false } = {}) {
  servidor = criarServidor({ local });
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  origem = `http://localhost:${servidor.address().port}`;
  navegador = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : { channel: 'chrome' });
}
export async function encerrar() { 
  // O Chrome às vezes demora a fechar: os testes já terminaram, então não esperamos mais que 5 s.
  await Promise.race([navegador?.close(), new Promise(r => setTimeout(r, 5000))]);
  servidor.closeAllConnections(); await new Promise(r => servidor.close(r));
 }

export async function abrir({ banco = {}, aba = 'dark-producao', viewport = { width: 1440, height: 900 }, falso = true, celular = false, busca = '' } = {}) {
  const ctx = await navegador.newContext({ viewport, acceptDownloads: true, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR', hasTouch: celular, isMobile: celular });
  const erros = [], externas = [];
  await ctx.route(u => u.origin !== origem, r => {
    const u = r.request().url();
    if (falso && u.includes('firebase-app-compat')) return r.fulfill({ contentType: 'text/javascript', body: `(${firebaseFalso})()` });
    if (falso && u.includes('gstatic.com/firebasejs')) return r.fulfill({ contentType: 'text/javascript', body: '' });
    externas.push(u); return falso ? r.abort() : r.continue();
  });
  await ctx.addInitScript(([h, b, a]) => {
    if (sessionStorage.getItem('__ok')) return;
    sessionStorage.setItem('__ok', '1'); sessionStorage.setItem('__banco', b);
    localStorage.setItem('mmui_auth', 'paul:' + h); localStorage.setItem('mmuiActiveTab', a);
  }, [hashPaul, JSON.stringify(banco), aba]);
  ctx.setDefaultTimeout(6000);
  const p = await ctx.newPage();
  p.on('pageerror', e => erros.push(e.message));
  await p.goto(origem + '/' + busca);
  if (aba.startsWith('dark-')) await p.waitForSelector(`#main-${aba} .proj-hdr`);
  return { p, erros, externas, ctx };
}
export const ir = async (p, aba) => { await p.evaluate(a => switchMainTab(a), aba); await p.waitForSelector(`#main-${aba}.active`); };
export const dia = n => { const d = new Date(Date.now() + n * 864e5); return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(d); };
