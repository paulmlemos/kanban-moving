// Dados FICTÍCIOS para avaliar o módulo em http://localhost:8790/?exemplo. Nunca vão para a produção.
const H = 36e5, D = 24 * H;
export function exemplo(agora = Date.now()) {
  const iso = n => { const d = new Date(agora + n * D); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };
  const S = ['Domingo em 60s', 'Teste da quinta', 'Erro de congelamento'], ordem = ['ideia', 'roteiro', 'cenas', 'edicao', 'revisao', 'agendado', 'publicado'], gasto = [30, 14, 20, 52, 9, 16];
  // [título, série, dia da publicação, etapa, views, salvos + compartilhamentos, resultado]
  const L = [
    ['5 marmitas em 1 domingo', 0, -13, 'publicado', 4200, 160, 'Repetir'], ['Congelei na segunda, abri na quinta', 1, -12, 'publicado', 9800, 610, 'Escalar'], ['3 erros que deixam a marmita aguada', 2, -11, 'publicado', 2100, 95, 'Repetir'],
    ['Domingo de panela única', 0, -10, 'publicado', 3100, 110, 'Repetir'], ['Frango de quinta: ressecou?', 1, -9, 'publicado', 3900, 230, 'Repetir'], ['Não congele isso', 2, -8, 'publicado', 1500, 52, ''], ['Lista de compras do domingo', 0, -7, 'publicado', 2600, 118, ''],
    ['Feijão de quinta-feira', 1, -4, 'publicado', null, null, ''], ['Pote errado estraga tudo', 2, -2, 'publicado', null, null, ''], ['Cortes da semana em 60s', 0, -1, 'edicao', null, null, ''],
    ['Arroz de quinta sem ressecar', 1, 0, 'agendado', null, null, ''], ['O erro da tampa', 2, 1, 'revisao', null, null, ''], ['Segunda resolvida em 60s', 0, 2, 'cenas', null, null, ''], ['Purê de quinta', 1, 3, 'roteiro', null, null, ''], ['Molho que congela bem', 2, null, 'ideia', null, null, '']];
  const videos = {};
  L.forEach(([titulo, sr, dia, etapa, views, engaj, resultado], i) => {
    const n = ordem.indexOf(etapa), hist = {}; let t = etapa === 'publicado' ? agora + dia * D + (i === 4 ? 26 * H : 0) : agora - 6 * H;
    for (let k = n; k >= 0; k--) { hist[Math.round(t)] = ordem[k]; if (k) t -= (gasto[k - 1] + (i % 3) * 4) * H; }
    videos['ex' + i] = { titulo, etapa, serie: S[sr], canalId: 'pratica', ofertaId: 'cozinha', responsavel: etapa === 'ideia' ? '' : i % 2 ? 'priscila' : 'paul', data: dia === null ? '' : iso(dia), prioridade: i === 9 ? 'Alta' : 'Normal', hook: '', linkRef: '', linkArquivo: '', linkPublicado: '', views, vendas: null, engaj, resultado, obs: '', roteiro: { desenvolvimento: '', cta: '' }, cenas: [], legenda: '', checklist: [], hist, createdAt: Math.round(t) };
  });
  return {
    dark__canais: { itens: { pratica: { nome: 'Prática de Família', plataformas: ['Instagram', 'TikTok'], status: '', nicho: '', meta: 7, responsavel: '', estilo: '', linkPerfil: '', linkDrive: '', createdAt: 1 }, casa: { nome: 'Nossa Casa de Três', plataformas: ['Instagram', 'TikTok', 'Pinterest'], status: '', nicho: '', meta: null, responsavel: '', estilo: '', linkPerfil: '', linkDrive: '', createdAt: 2 } } },
    dark__ofertas: { itens: { cozinha: { nome: 'Cozinha de Domingo', status: 'Testando', tipo: '', plataforma: '', preco: 19.9, comissao: null, cta: 'Comenta CARDÁPIO', link: '', createdAt: 1 } } },
    dark__sprints: { itens: { s1: { nome: 'Sprint 1 (exemplo)', inicio: iso(-13), fim: iso(0), canalId: 'pratica', meta: 14, pergunta: 'Qual das três séries atrai mais?', cliques: 184, vendas: 5, comissao: 74.5, manter: 'Teste da quinta: maior mediana das três.', parar: '', testar: 'Três variações do gancho de "Congelei na segunda, abri na quinta".', createdAt: 1 } } },
    dark__videos__exemplo: { itens: videos },
  };
}
