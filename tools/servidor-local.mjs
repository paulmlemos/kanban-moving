// Servidor local ISOLADO DA PRODUÇÃO.
//   node tools/servidor-local.mjs [porta]      (padrão: 8790)
// http://localhost:8790/?exemplo abre com dados fictícios, separados dos dados locais.
//
// O kanban-semanal.html conecta sempre no Firestore real, mesmo em localhost. Este servidor
// manda um cabeçalho CSP que faz o próprio navegador recusar qualquer conexão externa
// (Firestore, Storage e API do Hub), então nada feito aqui chega à produção.
// Também liga window.MM_LOCAL, que faz o módulo Canais Dark guardar os dados só neste navegador.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { exemplo } from './dados-exemplo.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CSP = [
  "default-src 'self' data: blob:",
  "script-src 'self' 'unsafe-inline' https://www.gstatic.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob:",
  "connect-src 'self'",
  "frame-src 'none'",
].join('; ');

export function criarServidor({ local = true } = {}) {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x'), nome = decodeURIComponent(url.pathname).slice(1);
    try {
      if (nome === '' || nome === 'index.html') {
        let html = await readFile(path.join(RAIZ, 'kanban-semanal.html'), 'utf8');
        if (local) html = html.replace('<head>', `<head><script>window.MM_LOCAL = true;${url.searchParams.has('exemplo') ? `window.MM_EXEMPLO = ${JSON.stringify(exemplo())};` : ''}</script>`);
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP, 'Cache-Control': 'no-store' });
        return res.end(html);
      }
      if (/^[\w-]+\.png$/.test(nome)) {
        const img = await readFile(path.join(RAIZ, nome));
        res.writeHead(200, { 'Content-Type': 'image/png' });
        return res.end(img);
      }
    } catch { /* cai no 404 */ }
    res.writeHead(404).end();
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const porta = Number(process.argv[2]) || 8790;
  criarServidor().listen(porta, '127.0.0.1', () => console.log(`Kanban local (sem conexão com a produção): http://localhost:${porta}`));
}
