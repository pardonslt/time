// Dados do TIME: ficam no IndexedDB deste aparelho, com uma copia em memoria para leitura rapida.
const TABELAS = ['funcoes', 'pessoas', 'agenda', 'registros'];
export const demo = new URLSearchParams(location.search).has('demo');
const NOME = demo ? 'time-demo' : 'time';

export const db = Object.fromEntries(TABELAS.map(t => [t, new Map()]));
export const novoId = () => crypto.randomUUID();

let con;
const ouvintes = new Set();
const canal = 'BroadcastChannel' in window ? new BroadcastChannel(NOME) : null;

export const aoMudar = f => ouvintes.add(f);
const avisar = () => ouvintes.forEach(f => f());

function transacao(modo, tabelas, acao) {
  return new Promise((ok, erro) => {
    const t = con.transaction(tabelas, modo);
    const r = acao(t);
    t.oncomplete = () => ok(r);
    t.onerror = t.onabort = () => erro(t.error || new Error('Falha ao gravar'));
  });
}

async function carregar() {
  const pedidos = await transacao('readonly', TABELAS, t => TABELAS.map(n => t.objectStore(n).getAll()));
  TABELAS.forEach((n, i) => { db[n] = new Map(pedidos[i].result.map(x => [x.id, x])); });
}

export async function abrir() {
  con = await new Promise((ok, erro) => {
    const p = indexedDB.open(NOME, 1);
    p.onupgradeneeded = () => TABELAS.forEach(t => p.result.createObjectStore(t, { keyPath: 'id' }));
    p.onsuccess = () => ok(p.result);
    p.onerror = () => erro(p.error);
  });
  await carregar();
  if (demo && !db.funcoes.size) await gravar((await import('./demo.js')).gerar());
  // outra janela do app gravou algo: recarrega
  if (canal) canal.onmessage = async () => { await carregar(); avisar(); };
  if (!demo) navigator.storage?.persist?.().catch(() => {});
}

// lote: { tabela: [objetos] }
export async function gravar(lote) {
  const tabelas = Object.keys(lote).filter(t => lote[t].length);
  if (!tabelas.length) return;
  const agora = Date.now();
  for (const t of tabelas) lote[t].forEach(o => { o.atualizadoEm ??= agora; });
  await transacao('readwrite', tabelas, tx => tabelas.forEach(t => lote[t].forEach(o => tx.objectStore(t).put(o))));
  tabelas.forEach(t => lote[t].forEach(o => db[t].set(o.id, o)));
  canal?.postMessage(1);
  avisar();
}

export const salvar = (tabela, obj) => gravar({ [tabela]: [{ ...obj, atualizadoEm: Date.now() }] });

export async function apagar(tabela, id) {
  await transacao('readwrite', [tabela], tx => { tx.objectStore(tabela).delete(id); });
  db[tabela].delete(id);
  canal?.postMessage(1);
  avisar();
}

export async function apagarTudo() {
  await transacao('readwrite', TABELAS, tx => { TABELAS.forEach(t => tx.objectStore(t).clear()); });
  TABELAS.forEach(t => db[t].clear());
  canal?.postMessage(1);
  avisar();
}

export const copiaSeguranca = () => JSON.stringify({
  app: 'TIME', versao: 1, geradoEm: new Date().toISOString(),
  ...Object.fromEntries(TABELAS.map(t => [t, [...db[t].values()]])),
});

const texto = v => typeof v === 'string' && v.length > 0;
const VALIDO = {
  funcoes: o => texto(o.nome),
  pessoas: o => texto(o.nome),
  agenda: o => texto(o.titulo) && /^\d\d:\d\d$/.test(o.hora) && Array.isArray(o.dias),
  registros: o => texto(o.titulo) && Number.isFinite(o.inicio) && (o.fim === null || Number.isFinite(o.fim)),
};

// Junta a copia com o que ja existe: vale a versao mais recente de cada item.
export async function restaurar(json) {
  let dados;
  try { dados = JSON.parse(json); } catch { throw new Error('O arquivo não é uma cópia do TIME.'); }
  if (dados?.app !== 'TIME') throw new Error('O arquivo não é uma cópia do TIME.');
  const lote = {};
  let total = 0;
  for (const t of TABELAS) {
    lote[t] = (Array.isArray(dados[t]) ? dados[t] : []).filter(o =>
      o && texto(o.id) && VALIDO[t](o) && (o.atualizadoEm || 0) > (db[t].get(o.id)?.atualizadoEm || 0));
    total += lote[t].length;
  }
  await gravar(lote);
  return total;
}
