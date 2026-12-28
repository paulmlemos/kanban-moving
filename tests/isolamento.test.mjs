import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { iniciar, encerrar, abrir } from './apoio.mjs';

before(() => iniciar({ local: true })); after(encerrar);

test('servidor local: SDK real do Firebase não alcança a produção e os dados ficam no navegador', async () => {
  const { p, externas, ctx } = await abrir({ falso: false, aba: 'dark-canais' });
  await p.click('[data-act="iniciais"]'); await p.waitForSelector('[data-canal="nossa-casa-de-tres"]');
  await p.evaluate(() => { mmSet('mm_isolamento', '1'); }); await p.waitForTimeout(4000);
  assert.deepEqual(externas.filter(u => /googleapis\.com\/(google\.firestore|v1)|firestore|firebaseio|firebasestorage/.test(u) && !u.includes('gstatic')), []);
  await p.reload(); await p.waitForSelector('[data-canal="nossa-casa-de-tres"]'); await ctx.close();
});

test('modo exemplo: abre preenchido, não mistura com os dados locais e atualiza o Início', async () => {
  const { p, ctx } = await abrir({ aba: 'dark-resultados', busca: '?exemplo' });
  assert.match(await p.innerText('.dk-sprint'), /9 de 14/);
  await p.evaluate(() => switchMainTab('inicio')); assert.match(await p.innerText('#dkHome'), /9 de 14 publicados/);
  assert.equal(await p.evaluate(() => localStorage.getItem('mmui_darklocal')), null); await ctx.close();
});
