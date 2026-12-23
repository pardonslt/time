import { db, demo, abrir, aoMudar, salvar, gravar, apagar, apagarTudo, novoId, copiaSeguranca, restaurar } from './store.js';
import * as C from './calculos.js';
import { desenhar } from './cartao.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const plural = (n, um, varios) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`;
const porNome = (a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true });

const TRACOS = {
  hoje: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2.5h5"/>',
  agenda: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 2.8v4M16 2.8v4"/>',
  painel: '<path d="M5 20v-7M12 20V4M19 20v-10"/>',
  relatorio: '<rect x="4" y="3" width="16" height="18" rx="2.5"/><path d="M8 15.5l3-4 2.5 2.5L16 10"/>',
  ajustes: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/>',
  iniciar: '<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>',
  finalizar: '<rect x="6" y="6" width="12" height="12" rx="1.5" fill="currentColor"/>',
  mais: '<path d="M12 5v14M5 12h14"/>', fechar: '<path d="M6 6l12 12M18 6L6 18"/>',
  antes: '<path d="M14.5 5.5L8 12l6.5 6.5"/>', depois: '<path d="M9.5 5.5L16 12l-6.5 6.5"/>',
  sino: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 21h4"/>', feito: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
};
const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${TRACOS[n]}</svg>`;

const ABAS = { hoje: 'Hoje', agenda: 'Agenda', painel: 'Painel', relatorio: 'Relatório', ajustes: 'Ajustes' };
const S = {
  aba: 'hoje', filtro: '', diaAgenda: C.inicioDia(Date.now()),
  tipo: 'semana', ref: Date.now(), dim: 'funcao',
  relDim: 'funcao', relId: '', formato: 'story', fundo: 'escuro', foto: null,
};

const registros = () => [...db.registros.values()];
const ativos = t => [...db[t].values()].filter(x => !x.arquivado).sort(porNome);
const nomeF = id => db.funcoes.get(id)?.nome ?? 'Sem função';
const nomeP = id => db.pessoas.get(id)?.nome ?? 'Sem responsável';
const quem = x => [nomeF(x.funcaoId), x.pessoaId && nomeP(x.pessoaId)].filter(Boolean).map(esc).join(' · ');
const passaFiltro = x => !S.filtro || x.funcaoId === S.filtro;

// ---------- telas ----------
function filtroFuncao() {
  const fs = ativos('funcoes');
  if (fs.length < 2) return '';
  return `<label class="filtro"><span class="oculto">Filtrar por função</span><select id="filtro" data-muda="filtro"><option value="">Todas as funções</option>${opcoes(fs, S.filtro)}</select></label>`;
}
const opcoes = (lista, atual) => lista.map(x => `<option value="${esc(x.id)}"${x.id === atual ? ' selected' : ''}>${esc(x.nome)}</option>`).join('');

function situacao(o, regs, agora) {
  const r = regs.find(r => r.agendaId === o.a.id && r.ocorrencia === o.dia);
  if (r) return r.fim === null ? { tipo: 'rodando', txt: 'Em andamento', r } : { tipo: 'feita', txt: `Feita em ${C.tempo(C.duracao(r))}`, r };
  const falta = o.quando - agora;
  if (falta > 0) return { tipo: 'espera', txt: falta < C.HORA ? `Em ${Math.ceil(falta / C.MIN)} min` : '' };
  return falta > -10 * C.MIN ? { tipo: 'agora', txt: 'Está na hora' } : { tipo: 'atrasada', txt: `Atrasada ${C.tempoCurto(-falta)}` };
}

function linhaAgendada(o, regs, agora) {
  const s = situacao(o, regs, agora), hoje = o.dia === C.chaveDia(agora);
  return `<li class="linha ${hoje ? s.tipo : ''}">
    <time class="hora">${o.a.hora}</time>
    <div class="corpo"><b>${esc(o.a.titulo)}</b><small>${quem(o.a)}</small>${s.txt && (hoje || s.r) ? `<small class="estado">${s.tipo === 'feita' ? ic('feito') : ''}${s.txt}</small>` : ''}</div>
    ${hoje && !s.r ? `<button class="bt pequeno" data-acao="iniciarAgendada" data-id="${o.a.id}">${ic('iniciar')}Iniciar</button>` : ''}
  </li>`;
}

function telaHoje() {
  const agora = Date.now(), d = new Date(agora), ini = C.inicioDia(agora);
  const todos = registros();
  if (!db.registros.size && !db.funcoes.size) return boasVindas();
  const rodando = todos.filter(r => r.fim === null && passaFiltro(r)).sort((a, b) => a.inicio - b.inicio);
  const feitas = todos.filter(r => r.fim !== null && r.inicio >= ini && passaFiltro(r)).sort((a, b) => b.fim - a.fim);
  const hoje = C.ocorrencias([...db.agenda.values()], agora).filter(o => passaFiltro(o.a));
  const regsHoje = todos.filter(r => r.ocorrencia === C.chaveDia(agora));
  const semAviso = 'Notification' in window && Notification.permission === 'default' && db.agenda.size && !demo;
  return `<div class="cabeca"><div><h1>${C.DIAS_LONGOS[d.getDay()]}, ${d.getDate()} ${C.MESES[d.getMonth()]}</h1></div>
      <div class="acoes">${filtroFuncao()}<button class="bt forte principal" data-acao="novaTarefa">${ic('iniciar')}Iniciar tarefa</button></div></div>
    ${semAviso ? `<div class="faixa">${ic('sino')}<span>Ative os avisos para o TIME alertar no horário agendado.</span><button class="bt pequeno" data-acao="permitir">Ativar</button></div>` : ''}
    <section><h2>Em andamento${rodando.length ? ` <i>${rodando.length}</i>` : ''}</h2>
    ${rodando.length ? `<ul class="cronos">${rodando.map(r => `<li class="crono">
        <button class="abre" data-acao="editarRegistro" data-id="${r.id}"><b>${esc(r.titulo)}</b><small>${quem(r)}</small></button>
        <div class="tempo" data-desde="${r.inicio}">${C.relogio(agora - r.inicio)}</div>
        <small class="desde">desde ${C.hm(r.inicio)}</small>
        <button class="bt finalizar" data-acao="finalizar" data-id="${r.id}">${ic('finalizar')}Finalizar</button></li>`).join('')}</ul>`
      : `<p class="vazio">Nenhum cronômetro ligado. Toque em Iniciar tarefa para começar.</p>`}</section>
    <div class="duas">
    <section><h2>Agendadas para hoje${hoje.length ? ` <i>${hoje.length}</i>` : ''}</h2>
      ${hoje.length ? `<ul class="lista">${hoje.map(o => linhaAgendada(o, regsHoje, agora)).join('')}</ul>`
      : `<p class="vazio">Nada agendado para hoje. <button class="link" data-acao="novaAgenda">Agendar tarefa</button></p>`}</section>
    <section><h2>Finalizadas hoje${feitas.length ? ` <i>${feitas.length}</i>` : ''}</h2>
      ${feitas.length ? `<ul class="lista rola">${feitas.map(r => `<li><button class="linha" data-acao="editarRegistro" data-id="${r.id}">
        <time class="hora">${C.hm(r.fim)}</time><span class="corpo"><b>${esc(r.titulo)}</b><small>${quem(r)}</small></span><span class="valor">${C.tempo(C.duracao(r))}</span></button></li>`).join('')}</ul>`
      : `<p class="vazio">As tarefas finalizadas aparecem aqui, com o tempo de cada uma.</p>`}</section></div>`;
}

const boasVindas = () => `<div class="inicio"><h1>Quanto tempo leva cada função?</h1>
  <p>Cadastre a equipe, ligue o cronômetro em cada tarefa e o TIME mostra para onde vai o dia.</p>
  <button class="bt forte grande" data-acao="colarEquipe">Cadastrar equipe</button>
  <button class="bt grande" data-acao="novaTarefa">${ic('iniciar')}Iniciar uma tarefa</button>
  <a class="link" href="?demo#painel">Ver com dados de exemplo</a></div>`;

function telaAgenda() {
  const agora = Date.now(), lista = [...db.agenda.values()], seg = C.intervalo('semana', S.diaAgenda).ini, hoje = C.inicioDia(agora);
  const dias = Array.from({ length: 7 }, (_, n) => C.inicioDia(seg, n));
  const doDia = C.ocorrencias(lista, S.diaAgenda).filter(o => passaFiltro(o.a));
  const chave = C.chaveDia(S.diaAgenda), regs = registros().filter(r => r.ocorrencia === chave), d = new Date(S.diaAgenda);
  const todas = lista.filter(passaFiltro).sort((a, b) => a.hora.localeCompare(b.hora) || a.titulo.localeCompare(b.titulo, 'pt-BR'));
  return `<div class="cabeca"><h1>Agenda</h1><div class="acoes">${filtroFuncao()}<button class="bt forte principal" data-acao="novaAgenda">${ic('mais')}Agendar tarefa</button></div></div>
    <div class="semana"><button class="bt icone" data-acao="semana" data-n="-7" aria-label="Semana anterior">${ic('antes')}</button>
      <div class="dias">${dias.map(t => { const n = C.ocorrencias(lista, t).filter(o => passaFiltro(o.a)).length, x = new Date(t);
        return `<button id="dia${x.getDay()}" data-acao="dia" data-t="${t}" aria-pressed="${t === S.diaAgenda}" class="${t === hoje ? 'hoje' : ''}" aria-label="${C.DIAS_LONGOS[x.getDay()]}, ${x.getDate()}, ${plural(n, 'tarefa', 'tarefas')}"><small>${C.DIAS[x.getDay()]}</small><b>${x.getDate()}</b><span>${n || ''}</span></button>`; }).join('')}</div>
      <button class="bt icone" data-acao="semana" data-n="7" aria-label="Próxima semana">${ic('depois')}</button></div>
    <div class="duas"><section><h2>${C.DIAS_LONGOS[d.getDay()]}, ${d.getDate()} ${C.MESES[d.getMonth()]}</h2>
      ${doDia.length ? `<ul class="lista">${doDia.map(o => linhaAgendada(o, regs, agora)).join('')}</ul>` : '<p class="vazio">Nenhuma tarefa neste dia.</p>'}</section>
    <section><h2>Todas as programações${todas.length ? ` <i>${todas.length}</i>` : ''}</h2>
      ${todas.length ? `<ul class="lista">${todas.map(a => `<li class="${a.ativo ? '' : 'parada'}"><button class="linha" data-acao="editarAgenda" data-id="${a.id}">
        <time class="hora">${a.hora}</time><span class="corpo"><b>${esc(a.titulo)}</b><small>${quem(a)}</small></span>
        <span class="repete">${a.ativo ? '' : 'Pausada · '}${a.dias.length ? bolinhas(a.dias) : C.diasTexto(a)}</span></button></li>`).join('')}</ul>`
      : '<p class="vazio">Agende uma tarefa com horário e escolha os dias da semana em que ela se repete.</p>'}</section></div>`;
}
const bolinhas = dias => `<span class="oculto">${C.diasTexto({ dias })}</span><span class="bolinhas" aria-hidden="true">${[1, 2, 3, 4, 5, 6, 0].map(d => `<i class="${dias.includes(d) ? 'sim' : ''}">${C.DIAS[d][0].toUpperCase()}</i>`).join('')}</span>`;

const segmentos = (nome, itens, atual) => `<div class="segmentos" role="group">${itens.map(([v, t]) => `<button id="${nome}-${v}" data-acao="opcao" data-campo="${nome}" data-v="${v}" aria-pressed="${v === atual}">${t}</button>`).join('')}</div>`;
function controlePeriodo() {
  const i = C.intervalo(S.tipo, S.ref);
  return `<div class="periodo">${segmentos('tipo', [['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês']], S.tipo)}
    <div class="passo"><button id="per-antes" class="bt icone" data-acao="periodo" data-n="-1" aria-label="Período anterior">${ic('antes')}</button><strong>${C.rotulo(i)}</strong>
    <button id="per-depois" class="bt icone" data-acao="periodo" data-n="1" aria-label="Próximo período"${i.fim > Date.now() ? ' disabled' : ''}>${ic('depois')}</button></div></div>`;
}

const CHAVE = { funcao: r => r.funcaoId ?? '', pessoa: r => r.pessoaId ?? '', tarefa: r => C.chaveTitulo(r.titulo) };
const nomeGrupo = (dim, g) => dim === 'funcao' ? nomeF(g.chave) : dim === 'pessoa' ? nomeP(g.chave) : g.titulo;

function telaPainel() {
  const todos = registros(), i = C.intervalo(S.tipo, S.ref), regs = C.noPeriodo(todos, i), r = C.resumo(regs), agora = Date.now();
  // compara com o mesmo ponto do periodo anterior, para nao comparar semana pela metade com semana cheia
  const ant = C.intervalo(S.tipo, C.mover(S.tipo, S.ref, -1));
  if (agora < i.fim) ant.fim = Math.min(ant.fim, ant.ini + (agora - i.ini));
  const ra = C.resumo(C.noPeriodo(todos, ant));
  const dif = (a, b) => { if (!b || !Number.isFinite(a) || !Number.isFinite(b)) return ''; const p = Math.round((a / b - 1) * 100); return p === 0 ? 'igual ao período anterior' : `${p > 0 ? '+' : '−'}${Math.abs(p)}% sobre o anterior`; };
  const cab = `<div class="cabeca"><h1>Painel</h1><div class="acoes"><button class="bt" data-acao="csv"${regs.length ? '' : ' disabled'}>Baixar planilha</button></div></div>${controlePeriodo()}`;
  if (!regs.length) return `${cab}<p class="vazio alto">Nenhuma tarefa finalizada neste período. Finalize uma tarefa ou volte para um período anterior.</p>`;

  const grupos = C.agrupar(regs, CHAVE[S.dim]), top = C.agrupar(regs, CHAVE.funcao)[0], cols = C.colunas(regs, i);
  const acima = Math.round((top.ritmo / r.ritmo - 1) * 100), maior = Math.max(...cols.map(c => c.total)), pico = cols.find(c => c.total === maior);
  const cada = S.tipo === 'mes' ? 5 : S.tipo === 'dia' ? 3 : 1;
  return `${cab}
    <p class="leitura"><b>${esc(nomeF(top.chave))}</b> é a função que mais demanda tempo: ${Math.round(top.parte * 100)}% do total, ${C.tempoCurto(top.ritmo)} por tarefa${acima >= 5 ? `, ${acima}% acima da média` : acima <= -5 ? `, ${-acima}% abaixo da média. O peso vem do volume` : ''}.</p>
    <dl class="numeros">
      <div><dt>Tempo total</dt><dd>${C.tempo(r.total)}</dd><small>${dif(r.total, ra.total)}</small></div>
      <div><dt>Tarefas</dt><dd>${r.n.toLocaleString('pt-BR')}</dd><small>${dif(r.n, ra.n)}</small></div>
      <div><dt>Ritmo</dt><dd>${C.ritmo(r.ritmo)}<em>/tarefa</em></dd><small>${dif(r.ritmo, ra.ritmo)}</small></div>
      <div><dt>No horário</dt><dd>${r.pontual === null ? '–' : `${Math.round(r.pontual * 100)}%`}</dd><small>${r.pontual === null ? 'sem tarefas agendadas' : 'das agendadas, até 10 min'}</small></div></dl>
    <section><div class="titulo"><h2>Onde o tempo é gasto</h2>${segmentos('dim', [['funcao', 'Função'], ['tarefa', 'Tarefa'], ['pessoa', 'Pessoa']], S.dim)}</div>
      <ol class="ranking">${grupos.slice(0, 40).map(g => { const abre = S.dim !== 'tarefa' && g.chave;
        const dentro = `<span class="nome">${esc(nomeGrupo(S.dim, g))}</span><span class="total">${C.tempo(g.total)}</span>
          <span class="barra"><i style="width:${(g.total / grupos[0].total * 100).toFixed(1)}%"></i></span>
          <span class="meta"><span>${Math.round(g.parte * 100)}%</span><span>${C.ritmo(g.ritmo)} /tarefa</span><span>${plural(g.n, 'tarefa', 'tarefas')}</span></span>`;
        return `<li>${abre ? `<button data-acao="verRelatorio" data-id="${esc(g.chave)}">${dentro}</button>` : `<div>${dentro}</div>`}</li>`; }).join('')}</ol>
      ${S.dim !== 'tarefa' ? '<p class="nota">Toque em uma linha para abrir o relatório.</p>' : ''}</section>
    <section><h2>${S.tipo === 'dia' ? 'Tempo por hora' : 'Tempo por dia'}</h2>
      <p class="nota" id="dica" aria-live="polite">Pico: ${pico.longo}, ${C.tempo(maior)}</p>
      <div class="colunas" style="--n:${cols.length}">${cols.map((c, n) => `<button class="col${c === pico ? ' pico' : ''}" data-dica="${c.longo}: ${c.total ? C.tempo(c.total) : 'sem tarefas'}" aria-label="${c.longo}: ${C.tempo(c.total)}"><span><i style="height:${(c.total / maior * 100).toFixed(1)}%"></i></span><small>${n % cada === 0 ? c.nome : ''}</small></button>`).join('')}</div></section>`;
}

function dadosRelatorio() {
  const tabela = S.relDim === 'funcao' ? 'funcoes' : 'pessoas', i = C.intervalo(S.tipo, S.ref), todos = C.noPeriodo(registros(), i);
  const grupos = C.agrupar(todos, CHAVE[S.relDim]);
  const lista = [...db[tabela].values()].filter(x => !x.arquivado || grupos.some(g => g.chave === x.id)).sort(porNome);
  if (!lista.some(x => x.id === S.relId)) S.relId = grupos.find(g => g.chave)?.chave ?? lista[0]?.id ?? '';
  const regs = todos.filter(r => CHAVE[S.relDim](r) === S.relId), resumo = C.resumo(regs), geral = C.resumo(todos).total;
  return { lista, i, regs, resumo, parte: geral ? resumo.total / geral : 0, raias: C.raias(regs, i), tarefas: C.agrupar(regs, CHAVE.tarefa),
    nome: db[tabela].get(S.relId)?.nome ?? '', periodo: C.rotulo(i), formato: S.formato, fundo: S.fundo, foto: S.foto };
}

function telaRelatorio() {
  const d = dadosRelatorio();
  const cab = '<div class="cabeca"><h1>Relatório</h1></div>';
  if (!db.funcoes.size) return `${cab}<p class="vazio alto">Cadastre as funções da equipe para gerar os relatórios. <a class="link" href="#ajustes">Abrir ajustes</a></p>`;
  return `${cab}<div class="relatorio"><div class="opcoes">
      ${segmentos('relDim', [['funcao', 'Função'], ['pessoa', 'Pessoa']], S.relDim)}
      <label>${S.relDim === 'funcao' ? 'Função' : 'Pessoa'}<select id="relId" data-muda="relId">${opcoes(d.lista, S.relId)}</select></label>
      ${controlePeriodo()}
      <div class="par"><div><span class="rot">Formato</span>${segmentos('formato', [['story', 'Story'], ['quadrado', 'Quadrado']], S.formato)}</div>
      <div><span class="rot">Fundo</span>${segmentos('fundo', [['escuro', 'Escuro'], ['transparente', 'Sem fundo'], ['foto', 'Foto']], S.fundo)}</div></div>
      <input type="file" id="foto" accept="image/*" hidden data-muda="foto">
      ${S.fundo === 'transparente' ? '<p class="nota">Sem fundo: cole a imagem por cima de uma foto no story, como no Strava.</p>' : ''}
      ${S.fundo === 'foto' ? '<button class="link" data-acao="escolherFoto">Trocar foto</button>' : ''}
      <div class="botoes"><button class="bt forte" data-acao="compartilhar">Compartilhar</button><button class="bt" data-acao="baixar">Baixar imagem</button>${window.ClipboardItem ? '<button class="bt" data-acao="copiar">Copiar</button>' : ''}</div>
      <section class="detalhe"><h2>Tarefas no período</h2>${d.tarefas.length ? `<table><thead><tr><th>Tarefa</th><th>Vezes</th><th>Ritmo</th><th>Tempo</th></tr></thead><tbody>${d.tarefas.map(t => `<tr><td>${esc(t.titulo)}</td><td>${t.n}</td><td>${C.ritmo(t.ritmo)}</td><td>${C.tempo(t.total)}</td></tr>`).join('')}</tbody></table>` : '<p class="vazio">Nenhuma tarefa finalizada neste período.</p>'}</section>
    </div>
    <figure class="previa ${S.formato} ${S.fundo}"><canvas id="cartao" role="img" aria-label="Relatório de ${esc(d.nome)}, ${d.periodo}: ${C.tempo(d.resumo.total)} em ${plural(d.resumo.n, 'tarefa', 'tarefas')}"></canvas></figure></div>`;
}

let convite = null; // evento de instalacao do navegador
const instalado = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

function telaAjustes() {
  const fs = ativos('funcoes'), ps = ativos('pessoas');
  const perm = 'Notification' in window ? Notification.permission : 'indisponivel';
  const situ = { granted: 'Avisos ativados neste aparelho.', default: 'Os avisos ainda não foram ativados neste aparelho.', denied: 'Os avisos estão bloqueados. Libere as notificações do TIME nas configurações do navegador.', indisponivel: iOS ? 'No iPhone, instale o TIME na tela de início para poder ativar os avisos.' : 'Este navegador não mostra notificações. O alerta aparece só dentro do app.' }[perm];
  return `<div class="cabeca"><h1>Ajustes</h1></div><div class="duas">
    <div><section><div class="titulo"><h2>Funções${fs.length ? ` <i>${fs.length}</i>` : ''}</h2><button class="bt pequeno" data-acao="editarFuncao">${ic('mais')}Função</button></div>
      ${fs.length ? `<ul class="lista">${fs.map(f => `<li><button class="linha" data-acao="editarFuncao" data-id="${f.id}"><span class="corpo"><b>${esc(f.nome)}</b></span><span class="valor fraco">${plural(ps.filter(p => p.funcaoId === f.id).length, 'pessoa', 'pessoas')}</span></button></li>`).join('')}</ul>` : '<p class="vazio">Função é a área ou o cargo, como Separação ou Conferência.</p>'}</section>
    <section><div class="titulo"><h2>Equipe${ps.length ? ` <i>${ps.length}</i>` : ''}</h2><span class="grupo"><button class="bt pequeno" data-acao="colarEquipe">Colar lista</button><button class="bt pequeno" data-acao="editarPessoa">${ic('mais')}Pessoa</button></span></div>
      ${ps.length ? `<ul class="lista rola">${ps.map(p => `<li><button class="linha" data-acao="editarPessoa" data-id="${p.id}"><span class="corpo"><b>${esc(p.nome)}</b></span><span class="valor fraco">${esc(nomeF(p.funcaoId))}</span></button></li>`).join('')}</ul>` : '<p class="vazio">Cole a lista da equipe de uma vez ou cadastre uma pessoa por vez.</p>'}</section></div>
    <div><section><h2>Alertas</h2><p>${situ}</p>
      <p class="nota">O alerta toca enquanto o TIME estiver aberto, mesmo em segundo plano no computador. Com o app fechado ou o celular bloqueado, ele pode não tocar. Para esses casos, abra a tarefa na Agenda e use “Pôr no Google Agenda”.</p>
      <div class="botoes">${perm === 'default' ? '<button class="bt forte" data-acao="permitir">Ativar avisos</button>' : ''}<button class="bt" data-acao="testarAlerta">Testar alerta</button></div></section>
    <section><h2>Instalar o app</h2>${instalado() ? '<p>O TIME já está instalado neste aparelho.</p>' : convite ? '<p>Deixe o TIME com ícone próprio, abrindo em janela separada e funcionando sem internet.</p><div class="botoes"><button class="bt forte" data-acao="instalar">Instalar o TIME</button></div>'
      : iOS ? '<p>No Safari, toque em Compartilhar e depois em “Adicionar à Tela de Início”.</p>' : '<p>No celular, abra o menu ⋮ do Chrome e toque em “Instalar app”. No computador, clique no ícone de instalar no fim da barra de endereço.</p>'}</section>
    <section><h2>Dados</h2><p>Os dados ficam gravados só neste aparelho. Baixe uma cópia com frequência, principalmente antes de limpar o navegador ou trocar de celular.</p>
      <div class="botoes"><button class="bt" data-acao="backup">Baixar cópia</button><button class="bt" data-acao="abrirBackup">Juntar cópia</button><button class="bt perigo" data-acao="zerar" data-confirmar="Apagar tudo mesmo?">Apagar tudo</button></div>
      <input type="file" id="arquivo" accept=".json,application/json" hidden data-muda="arquivo"></section></div></div>`;
}

const TELAS = { hoje: telaHoje, agenda: telaAgenda, painel: telaPainel, relatorio: telaRelatorio, ajustes: telaAjustes };

function mostrar() {
  const foco = document.activeElement?.closest('main') ? document.activeElement.id : '';
  $('#nav').innerHTML = Object.entries(ABAS).map(([k, t]) => `<a href="#${k}"${k === S.aba ? ' aria-current="page"' : ''}>${ic(k)}<span>${t}</span></a>`).join('');
  const rolagens = $$('.rola').map(e => e.scrollTop);
  $('#tela').innerHTML = (demo ? '<div class="faixa demo"><span>Dados de exemplo, separados dos seus.</span><a class="bt pequeno" href="./">Sair do exemplo</a></div>' : '') + TELAS[S.aba]();
  $$('.rola').forEach((e, n) => { e.scrollTop = rolagens[n] || 0; });
  if (S.aba === 'relatorio' && $('#cartao')) desenhar($('#cartao'), dadosRelatorio());
  if (foco) document.getElementById(foco)?.focus({ preventScroll: true });
}

function rota() {
  const h = location.hash.slice(1);
  if (h === 'iniciar') { history.replaceState(null, '', '#hoje'); S.aba = 'hoje'; mostrar(); ACOES.novaTarefa(); return; }
  S.aba = ABAS[h] ? h : 'hoje';
  document.title = S.aba === 'hoje' ? 'TIME' : `${ABAS[S.aba]} · TIME`;
  mostrar(); scrollTo(0, 0);
}

// ---------- avisos curtos ----------
let fimAviso;
function avisar(txt, rot, acao) {
  const el = $('#aviso');
  el.innerHTML = `<span>${esc(txt)}</span>${rot ? `<button class="link">${rot}</button>` : ''}`;
  if (rot) $('button', el).onclick = () => { el.classList.remove('ver'); acao(); };
  el.classList.add('ver');
  clearTimeout(fimAviso); fimAviso = setTimeout(() => el.classList.remove('ver'), rot ? 7000 : 4000);
}

// ---------- formularios ----------
const dlg = $('#dlg');
let aoEnviar = null;
function formulario(titulo, campos, botao, enviar, extra = '') {
  dlg.innerHTML = `<form novalidate><header><h2 id="dlg-titulo">${titulo}</h2><button type="button" class="bt icone" data-acao="fechar" aria-label="Fechar">${ic('fechar')}</button></header>
    <div class="campos">${campos}</div><p class="erro" role="alert"></p><footer>${extra}<button class="bt forte">${botao}</button></footer></form>`;
  aoEnviar = enviar;
  dlg.showModal();
  ajustarForm();
}
const erro = m => { const e = new Error(m); e.campo = true; return e; };
const obrigatorio = (v, m) => { const t = (v ?? '').trim(); if (!t) throw erro(m); return t; };

dlg.addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target, bt = $('footer .forte', f);
  $('.erro', f).textContent = ''; bt.disabled = true;
  try { await aoEnviar(Object.fromEntries(new FormData(f)), f); dlg.close(); }
  catch (x) { $('.erro', f).textContent = x.campo ? x.message : 'Não foi possível gravar. Tente de novo.'; if (!x.campo) console.error(x); }
  finally { bt.disabled = false; }
});

const campoTitulo = v => `<label>Tarefa<input name="titulo" list="titulos" value="${esc(v)}" maxlength="80" autocomplete="off" placeholder="Ex.: Conferir carga"></label>
  <datalist id="titulos">${[...new Map([...registros(), ...db.agenda.values()].map(r => [C.chaveTitulo(r.titulo), r.titulo])).values()].slice(-200).map(t => `<option value="${esc(t)}">`).join('')}</datalist>`;

function camposQuem(x = {}) {
  const fs = [...db.funcoes.values()].filter(f => !f.arquivado || f.id === x.funcaoId).sort(porNome);
  const ps = [...db.pessoas.values()].filter(p => !p.arquivado || p.id === x.pessoaId).sort(porNome);
  const grupos = fs.map(f => [f.nome, ps.filter(p => p.funcaoId === f.id)]).concat([['Sem função', ps.filter(p => !fs.some(f => f.id === p.funcaoId))]]).filter(g => g[1].length);
  return `<label>Função<select name="funcaoId">${fs.length ? '<option value="">Escolha a função</option>' : ''}${opcoes(fs, x.funcaoId)}<option value="+">Nova função…</option></select></label>
    <label data-se="funcaoId=+">Nome da nova função<input name="novaFuncao" maxlength="40" autocomplete="off" placeholder="Ex.: Separação"></label>
    <label>Responsável<select name="pessoaId"><option value="">Sem responsável</option>${grupos.map(([n, l]) => `<optgroup label="${esc(n)}">${opcoes(l, x.pessoaId)}</optgroup>`).join('')}<option value="+">Nova pessoa…</option></select></label>
    <label data-se="pessoaId=+">Nome da nova pessoa<input name="novaPessoa" maxlength="60" autocomplete="off"></label>`;
}

// mostra so os campos que dependem da escolha feita
function ajustarForm(alvo) {
  const f = $('form', dlg); if (!f) return;
  if (alvo?.name === 'pessoaId' && db.pessoas.get(alvo.value)?.funcaoId) f.funcaoId.value = db.pessoas.get(alvo.value).funcaoId;
  $$('[data-se]', f).forEach(el => { const [n, v] = el.dataset.se.split('='); el.hidden = f.elements[n].value !== v; });
  const oc = $('.ocupada', f);
  if (oc) {
    const r = f.pessoaId.value && registros().find(r => r.fim === null && r.pessoaId === f.pessoaId.value);
    oc.hidden = !r;
    if (r) $('span', oc).textContent = `Finalizar “${r.titulo}”, que está com ${nomeP(r.pessoaId)} desde ${C.hm(r.inicio)}`;
  }
}
dlg.addEventListener('change', e => ajustarForm(e.target));

const acharOuCriar = (tabela, nome, mais, lote) => {
  const igual = [...db[tabela].values()].find(x => !x.arquivado && C.chaveTitulo(x.nome) === C.chaveTitulo(nome));
  if (igual) return igual.id;
  const novo = { id: novoId(), nome, ...mais }; (lote[tabela] ??= []).push(novo); return novo.id;
};
function lerQuem(d, lote) {
  if (!d.funcaoId) throw erro('Escolha a função.');
  const funcaoId = d.funcaoId === '+' ? acharOuCriar('funcoes', obrigatorio(d.novaFuncao, 'Escreva o nome da nova função.'), {}, lote) : d.funcaoId;
  const pessoaId = d.pessoaId === '+' ? acharOuCriar('pessoas', obrigatorio(d.novaPessoa, 'Escreva o nome da nova pessoa.'), { funcaoId }, lote) : d.pessoaId || null;
  return { funcaoId, pessoaId };
}

function formRegistro(r) {
  const andando = r.fim === null;
  formulario(andando ? 'Tarefa em andamento' : 'Corrigir tarefa', `${campoTitulo(r.titulo)}${camposQuem(r)}
    <div class="par"><label>Início<input type="datetime-local" name="inicio" value="${C.paraCampo(r.inicio)}"></label>
    ${andando ? '' : `<label>Fim<input type="datetime-local" name="fim" value="${C.paraCampo(r.fim)}"></label>`}</div>`, 'Salvar', async d => {
    const lote = {}, titulo = obrigatorio(d.titulo, 'Escreva o nome da tarefa.'), q = lerQuem(d, lote);
    // o campo nao tem segundos: so muda o horario se a pessoa mexeu nele
    const ler = (v, antigo) => { if (!v) throw erro('Preencha o horário.'); return v === C.paraCampo(antigo) ? antigo : new Date(v).getTime(); };
    const inicio = ler(d.inicio, r.inicio), fim = andando ? null : ler(d.fim, r.fim);
    if (inicio > Date.now()) throw erro('O início não pode ficar no futuro.');
    if (fim !== null && fim <= inicio) throw erro('O fim precisa ser depois do início.');
    if (fim !== null && fim > Date.now()) throw erro('O fim não pode ficar no futuro.');
    lote.registros = [{ ...r, titulo, ...q, inicio, fim, atualizadoEm: Date.now() }];
    await gravar(lote); avisar('Tarefa atualizada.');
  }, `<button type="button" class="bt perigo" data-acao="excluir" data-tabela="registros" data-id="${r.id}" data-confirmar="Excluir mesmo?">Excluir</button>`);
}

function formAgenda(a) {
  const novo = !a;
  const prox = new Date(Date.now() + C.HORA); prox.setMinutes(0);
  a ??= { titulo: '', hora: C.hm(prox), dias: [], data: C.chaveDia(prox), antes: 0, ativo: true };
  const repete = a.dias.length ? 'semana' : 'uma';
  formulario(novo ? 'Agendar tarefa' : 'Editar programação', `${campoTitulo(a.titulo)}${camposQuem(a)}
    <div class="par"><label>Horário<input type="time" name="hora" value="${a.hora}"></label>
    <label>Avisar<select name="antes">${[[0, 'Na hora'], [5, '5 min antes'], [10, '10 min antes'], [15, '15 min antes'], [30, '30 min antes']].map(([v, t]) => `<option value="${v}"${v === a.antes ? ' selected' : ''}>${t}</option>`).join('')}</select></label></div>
    <fieldset class="escolha"><legend>Repetição</legend>
      <label><input type="radio" name="repete" value="uma"${repete === 'uma' ? ' checked' : ''}><span>Uma vez</span></label>
      <label><input type="radio" name="repete" value="semana"${repete === 'semana' ? ' checked' : ''}><span>Toda semana</span></label></fieldset>
    <label data-se="repete=uma">Data<input type="date" name="data" value="${a.data ?? C.chaveDia(Date.now())}"></label>
    <fieldset class="diasem" data-se="repete=semana"><legend>Dias fixos</legend>
      ${[1, 2, 3, 4, 5, 6, 0].map(d => `<label><input type="checkbox" name="d${d}"${a.dias.includes(d) ? ' checked' : ''}><span>${C.DIAS[d]}</span></label>`).join('')}
      <button type="button" class="link" data-acao="diasUteis">Segunda a sexta</button></fieldset>
    ${novo ? '' : `<label class="marcar"><input type="checkbox" name="ativo"${a.ativo ? ' checked' : ''}><span>Programação ativa</span></label>
      <p><a class="link" href="${esc(C.linkGoogleAgenda(a))}" target="_blank" rel="noopener">Pôr no Google Agenda</a><small class="nota">O celular avisa mesmo com o TIME fechado. Mudanças feitas aqui não passam para lá.</small></p>`}`,
  novo ? 'Agendar' : 'Salvar', async d => {
    const lote = {}, titulo = obrigatorio(d.titulo, 'Escreva o nome da tarefa.'), q = lerQuem(d, lote);
    if (!d.hora) throw erro('Escolha o horário.');
    const dias = d.repete === 'semana' ? [0, 1, 2, 3, 4, 5, 6].filter(n => d[`d${n}`]) : [];
    if (d.repete === 'semana' && !dias.length) throw erro('Marque pelo menos um dia da semana.');
    if (d.repete === 'uma' && !d.data) throw erro('Escolha a data.');
    const agora = Date.now(), data = dias.length ? null : d.data;
    if (data && C.horario(new Date(`${data}T12:00`), d.hora) < agora - C.MIN && (novo || data !== a.data || d.hora !== a.hora)) throw erro('Esse horário já passou. Escolha outro.');
    const mudou = novo || d.hora !== a.hora || String(dias) !== String(a.dias) || data !== a.data;
    lote.agenda = [{ ...a, id: a.id ?? novoId(), titulo, ...q, hora: d.hora, dias, data, antes: +d.antes, ativo: novo || !!d.ativo,
      desde: mudou ? agora - C.MIN : a.desde, atualizadoEm: agora }];
    await gravar(lote);
    avisar(`${novo ? 'Agendada' : 'Atualizada'}: ${C.diasTexto(lote.agenda[0])}, ${d.hora}.`);
    if ('Notification' in window && Notification.permission === 'default' && !demo) ACOES.permitir();
  }, novo ? '' : `<button type="button" class="bt perigo" data-acao="excluir" data-tabela="agenda" data-id="${a.id}" data-confirmar="Excluir mesmo?">Excluir</button>`);
}

function formCadastro(tabela, x) {
  const f = tabela === 'funcoes', novo = !x;
  formulario(novo ? (f ? 'Nova função' : 'Nova pessoa') : 'Editar', `<label>Nome<input name="nome" value="${esc(x?.nome)}" maxlength="60" autocomplete="off"></label>
    ${f ? '' : `<label>Função<select name="funcaoId"><option value="">Sem função</option>${opcoes(ativos('funcoes'), x?.funcaoId)}</select></label>`}`, 'Salvar', async d => {
    const nome = obrigatorio(d.nome, 'Escreva o nome.');
    if (ativos(tabela).some(o => o.id !== x?.id && C.chaveTitulo(o.nome) === C.chaveTitulo(nome))) throw erro('Já existe um cadastro com esse nome.');
    await salvar(tabela, { id: novoId(), ...x, nome, ...(f ? {} : { funcaoId: d.funcaoId || null }) });
  }, novo ? '' : `<button type="button" class="bt perigo" data-acao="excluir" data-tabela="${tabela}" data-id="${x.id}" data-confirmar="Excluir mesmo?">Excluir</button>`);
}

async function criarRegistro(dados, lote = {}) {
  const r = { id: novoId(), agendaId: null, ocorrencia: null, previsto: null, ...dados, inicio: Date.now(), fim: null };
  (lote.registros ??= []).push(r);
  await gravar(lote);
  navigator.vibrate?.(40);
  avisar(`Cronômetro ligado: ${r.titulo}.`);
}
async function iniciarAgendada(id) {
  const a = db.agenda.get(id), dia = C.chaveDia(Date.now());
  if (!a || registros().some(r => r.agendaId === id && r.ocorrencia === dia)) return;
  await criarRegistro({ titulo: a.titulo, funcaoId: a.funcaoId, pessoaId: a.pessoaId, agendaId: id, ocorrencia: dia, previsto: C.horario(Date.now(), a.hora) });
}

// ---------- imagem e arquivos ----------
const paraBlob = () => new Promise((ok, no) => $('#cartao').toBlob(b => b ? ok(b) : no(new Error('imagem')), 'image/png'));
const limpar = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase();
const nomeImagem = () => { const d = dadosRelatorio(); return `time-${limpar(d.nome)}-${C.chaveDia(d.i.ini)}.png`; };
function baixar(blob, nome) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

function planilha() {
  const i = C.intervalo(S.tipo, S.ref), dois = n => String(n).padStart(2, '0');
  // apostrofo evita que um texto comecado por = vire formula na planilha
  const cel = v => { let t = String(v ?? ''); if (/^[=+\-@\t]/.test(t)) t = `'${t}`; return `"${t.replace(/"/g, '""')}"`; };
  const data = t => { const d = new Date(t); return `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()}`; };
  const linhas = C.noPeriodo(registros(), i).sort((a, b) => a.inicio - b.inicio).map(r => [data(r.inicio), C.hm(r.inicio), C.hm(r.fim),
    (C.duracao(r) / C.MIN).toFixed(1).replace('.', ','), r.titulo, nomeF(r.funcaoId), r.pessoaId ? nomeP(r.pessoaId) : '', r.previsto ? C.hm(r.previsto) : ''].map(cel).join(';'));
  baixar(new Blob(['\ufeff' + ['Data;Início;Fim;Minutos;Tarefa;Função;Responsável;Agendada para', ...linhas].join('\r\n')], { type: 'text/csv' }), `time-${S.tipo}-${C.chaveDia(i.ini)}.csv`);
}

// ---------- acoes dos botoes ----------
const ACOES = {
  fechar: () => dlg.close(),
  novaTarefa: () => formulario('Iniciar tarefa', `${campoTitulo('')}${camposQuem({ funcaoId: S.filtro })}
    <label class="marcar ocupada" hidden><input type="checkbox" name="encerrar" checked><span></span></label>`, `${ic('iniciar')}Iniciar agora`, async d => {
    const lote = {}, titulo = obrigatorio(d.titulo, 'Escreva o nome da tarefa.'), q = lerQuem(d, lote);
    const outra = d.encerrar && q.pessoaId && registros().find(r => r.fim === null && r.pessoaId === q.pessoaId);
    if (outra) lote.registros = [{ ...outra, fim: Date.now(), atualizadoEm: Date.now() }];
    await criarRegistro({ titulo, ...q }, lote);
    if (S.aba !== 'hoje') location.hash = 'hoje';
  }),
  novaAgenda: () => formAgenda(),
  editarAgenda: d => formAgenda(db.agenda.get(d.id)),
  editarRegistro: d => formRegistro(db.registros.get(d.id)),
  editarFuncao: d => formCadastro('funcoes', db.funcoes.get(d.id)),
  editarPessoa: d => formCadastro('pessoas', db.pessoas.get(d.id)),
  iniciarAgendada: d => iniciarAgendada(d.id),
  async finalizar(d) {
    const r = db.registros.get(d.id);
    if (!r || r.fim !== null) return;
    const fim = Date.now();
    await salvar('registros', { ...r, fim });
    navigator.vibrate?.([40, 60, 40]);
    avisar(`${r.titulo}: ${C.tempo(fim - r.inicio)}.`, 'Desfazer', () => salvar('registros', r));
  },
  async excluir(d) {
    const { tabela, id } = d, x = db[tabela].get(id);
    const usado = tabela === 'funcoes' ? [...registros(), ...db.agenda.values(), ...db.pessoas.values()].some(r => r.funcaoId === id)
      : tabela === 'pessoas' && [...registros(), ...db.agenda.values()].some(r => r.pessoaId === id);
    // cadastro com historico sai das listas, mas o nome continua nos relatorios antigos
    await (usado ? salvar(tabela, { ...x, arquivado: true }) : apagar(tabela, id));
    dlg.close();
    avisar('Excluído.', 'Desfazer', () => salvar(tabela, x));
  },
  diasUteis: () => [1, 2, 3, 4, 5, 6, 0].forEach(n => { $(`[name=d${n}]`, dlg).checked = n > 0 && n < 6; }),
  colarEquipe: () => formulario('Colar lista da equipe', `<label>Uma pessoa por linha: nome; função<textarea name="lista" rows="9" placeholder="Ana; Separação&#10;Bruno; Conferência"></textarea></label>
    <p class="nota">Também funciona colando duas colunas de uma planilha. Funções novas são criadas sozinhas.</p>`, 'Adicionar', async d => {
    const lote = {}, vistos = new Map(); let n = 0;
    for (const linha of obrigatorio(d.lista, 'Cole a lista da equipe.').split(/\r?\n/)) {
      const [nome, funcao] = linha.split(/[;\t]/).map(t => t.trim().slice(0, 60));
      if (!nome) continue;
      let funcaoId = null;
      if (funcao) { const k = C.chaveTitulo(funcao); funcaoId = vistos.get(k) ?? acharOuCriar('funcoes', funcao, {}, lote); vistos.set(k, funcaoId); }
      const repetida = [...ativos('pessoas'), ...(lote.pessoas ?? [])].some(p => C.chaveTitulo(p.nome) === C.chaveTitulo(nome));
      if (!repetida) { (lote.pessoas ??= []).push({ id: novoId(), nome, funcaoId }); n++; }
    }
    if (!n) throw erro('Todas essas pessoas já estão cadastradas.');
    await gravar(lote); avisar(`${plural(n, 'pessoa adicionada', 'pessoas adicionadas')}.`);
    if (S.aba !== 'ajustes') location.hash = 'ajustes';
  }),
  dia: d => { S.diaAgenda = +d.t; mostrar(); },
  semana: d => { S.diaAgenda = C.inicioDia(S.diaAgenda, +d.n); mostrar(); },
  opcao(d) {
    if (d.campo === 'fundo' && d.v === 'foto' && !S.foto) return $('#foto').click();
    S[d.campo] = d.v;
    if (d.campo === 'relDim') S.relId = '';
    if (d.campo === 'tipo') S.ref = Math.min(S.ref, Date.now());
    mostrar();
  },
  periodo: d => { S.ref = C.mover(S.tipo, S.ref, +d.n); mostrar(); },
  verRelatorio: d => { S.relDim = S.dim; S.relId = d.id; location.hash = 'relatorio'; },
  escolherFoto: () => $('#foto').click(),
  csv: planilha,
  async compartilhar() {
    const blob = await paraBlob(), arq = new File([blob], nomeImagem(), { type: 'image/png' });
    if (!navigator.canShare?.({ files: [arq] })) { baixar(blob, arq.name); return avisar('Imagem baixada. Este navegador não compartilha direto.'); }
    try { await navigator.share({ files: [arq] }); }
    catch (x) { if (x.name !== 'AbortError') { baixar(blob, arq.name); avisar('Imagem baixada para você enviar.'); } }
  },
  async baixar() { baixar(await paraBlob(), nomeImagem()); avisar('Imagem baixada.'); },
  async copiar() {
    try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': paraBlob() })]); avisar('Imagem copiada. Cole na conversa.'); }
    catch { avisar('Não foi possível copiar. Use Baixar imagem.'); }
  },
  async permitir() {
    if (!('Notification' in window)) return avisar(iOS ? 'Instale o TIME na tela de início para ativar os avisos.' : 'Este navegador não mostra notificações.');
    const r = await Notification.requestPermission();
    avisar(r === 'granted' ? 'Avisos ativados.' : 'Avisos não ativados. O alerta aparece só dentro do app.');
    mostrar();
  },
  testarAlerta: () => alertar([{ teste: true, a: { titulo: 'Teste de alerta', hora: C.hm(Date.now()) } }]),
  async instalar() { const c = convite; convite = null; await c.prompt(); mostrar(); },
  backup: () => { baixar(new Blob([copiaSeguranca()], { type: 'application/json' }), `time-copia-${C.chaveDia(Date.now())}.json`); avisar('Cópia baixada.'); },
  abrirBackup: () => $('#arquivo').click(),
  async zerar() { await apagarTudo(); avisar('Tudo apagado.'); },
  alertaIniciar: async d => { await iniciarAgendada(d.id); tirarAlerta(d.id); location.hash = 'hoje'; },
  alertaAdiar: () => { fila.forEach(o => !o.teste && adiados.set(chaveAlerta(o), Date.now() + 10 * C.MIN)); fecharAlerta(); avisar('Novo alerta em 10 minutos.'); },
  alertaOk: () => fecharAlerta(),
};

document.addEventListener('click', async e => {
  const el = e.target.closest('[data-acao]');
  if (!el) return;
  if (el.dataset.confirmar) { // primeiro toque pede confirmacao
    const antes = el.textContent; el.textContent = el.dataset.confirmar; delete el.dataset.confirmar;
    setTimeout(() => { if (el.isConnected) { el.dataset.confirmar = el.textContent; el.textContent = antes; } }, 4000);
    return;
  }
  try { await ACOES[el.dataset.acao](el.dataset); }
  catch (x) { console.error(x); avisar('Algo deu errado. Tente de novo.'); }
});

document.addEventListener('change', async e => {
  const el = e.target, muda = el.dataset?.muda;
  if (muda === 'filtro' || muda === 'relId') { S[muda] = el.value; mostrar(); }
  if (muda === 'foto' && el.files[0]) {
    try { S.foto = await createImageBitmap(el.files[0]); S.fundo = 'foto'; mostrar(); }
    catch { avisar('Não foi possível abrir essa foto. Use JPG ou PNG.'); }
  }
  if (muda === 'arquivo' && el.files[0]) {
    try { const n = await restaurar(await el.files[0].text()); avisar(n ? `${plural(n, 'item juntado', 'itens juntados')}.` : 'Nada novo nessa cópia.'); }
    catch (x) { avisar(x.message); }
    el.value = '';
  }
});

const dica = e => { const c = e.target.closest?.('[data-dica]'); if (c && $('#dica')) $('#dica').textContent = c.dataset.dica; };
['pointerover', 'focusin', 'click'].forEach(t => document.addEventListener(t, dica));

// ---------- alertas ----------
const caixa = $('#alerta');
let fila = [], somando, audio;
const adiados = new Map();
const MEMORIA = `time-alertas${demo ? '-demo' : ''}`;
let vistos = {}; try { vistos = JSON.parse(localStorage.getItem(MEMORIA)) || {}; } catch { /* sem memoria anterior */ }
const chaveAlerta = o => `${o.a.id}|${o.dia}|${o.a.hora}`;

document.addEventListener('pointerdown', () => { audio ??= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); });
function tocar() {
  navigator.vibrate?.([250, 120, 250]);
  if (audio?.state !== 'running') return;
  [880, 1175, 1568].forEach((hz, i) => {
    const t = audio.currentTime + i * .16, o = audio.createOscillator(), g = audio.createGain();
    o.type = 'triangle'; o.frequency.value = hz;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.35, t + .015); g.gain.exponentialRampToValueAtTime(.001, t + .32);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .34);
  });
}

function pintarAlerta() {
  const teste = fila[0]?.teste;
  caixa.innerHTML = `<div class="sinal">${ic('sino')}</div><h2 id="alerta-titulo">${teste ? 'O alerta funciona assim' : fila.length > 1 ? `${fila.length} tarefas na hora` : 'Está na hora'}</h2>
    <ul>${fila.map(o => `<li><span class="corpo"><b>${esc(o.a.titulo)}</b><small>${o.a.hora}${o.teste ? '' : ` · ${quem(o.a)}`}</small></span>${o.teste ? '' : `<button class="bt forte pequeno" data-acao="alertaIniciar" data-id="${o.a.id}">${ic('iniciar')}Iniciar</button>`}</li>`).join('')}</ul>
    <footer>${teste ? '' : '<button class="bt" data-acao="alertaAdiar">Adiar 10 min</button>'}<button class="bt" data-acao="alertaOk">${teste ? 'Fechar' : 'Agora não'}</button></footer>`;
}
async function alertar(novos) {
  fila = [...fila.filter(o => !o.teste), ...novos];
  pintarAlerta();
  if (!caixa.open) caixa.showModal();
  tocar(); clearInterval(somando);
  let vezes = 0; somando = setInterval(() => { if (++vezes > 14) clearInterval(somando); else tocar(); }, 4000);
  if ('Notification' in window && Notification.permission === 'granted') {
    const reg = await navigator.serviceWorker?.getRegistration();
    for (const o of novos) reg?.showNotification(o.a.titulo, { body: o.teste ? 'O aviso do TIME aparece assim.' : `${o.a.hora} · ${[nomeF(o.a.funcaoId), o.a.pessoaId && nomeP(o.a.pessoaId)].filter(Boolean).join(' · ')}`,
      icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: o.teste ? 'teste' : chaveAlerta(o), renotify: true, requireInteraction: true, vibrate: [250, 120, 250] });
  }
}
function fecharAlerta() { clearInterval(somando); fila = []; if (caixa.open) caixa.close(); }
function tirarAlerta(id) { fila = fila.filter(o => o.a.id !== id); if (fila.length) pintarAlerta(); else fecharAlerta(); }
caixa.addEventListener('cancel', () => fecharAlerta());

function verificarAlertas() {
  const agora = Date.now(), hoje = C.chaveDia(agora);
  const feitos = new Set(registros().filter(r => r.ocorrencia === hoje).map(r => r.agendaId));
  const tocam = C.ocorrencias([...db.agenda.values()], agora).filter(o => {
    const k = chaveAlerta(o);
    if (feitos.has(o.a.id) || fila.some(f => !f.teste && chaveAlerta(f) === k)) return false;
    if (adiados.has(k)) return agora >= adiados.get(k);
    const hora = o.quando - o.a.antes * C.MIN;
    return !vistos[k] && agora >= hora && agora - o.quando < 30 * C.MIN; // mais antigas aparecem como atrasadas, sem tocar
  });
  if (!tocam.length) return;
  tocam.forEach(o => { adiados.delete(chaveAlerta(o)); vistos[chaveAlerta(o)] = 1; });
  vistos = Object.fromEntries(Object.entries(vistos).filter(([k]) => k.split('|')[1] >= hoje));
  localStorage.setItem(MEMORIA, JSON.stringify(vistos));
  alertar(tocam);
}

let minuto = -1;
function passo() {
  const agora = Date.now();
  $$('[data-desde]').forEach(e => { e.textContent = C.relogio(agora - e.dataset.desde); });
  verificarAlertas();
  const m = Math.floor(agora / C.MIN);
  if (m !== minuto) { if (minuto > 0 && S.aba === 'hoje' && document.activeElement?.tagName !== 'SELECT') mostrar(); minuto = m; }
}

// ---------- partida ----------
addEventListener('beforeinstallprompt', e => { e.preventDefault(); convite = e; if (S.aba === 'ajustes') mostrar(); });
addEventListener('appinstalled', () => { convite = null; avisar('TIME instalado.'); if (S.aba === 'ajustes') mostrar(); });
addEventListener('hashchange', rota);
document.addEventListener('visibilitychange', () => { if (!document.hidden) passo(); });

try {
  await abrir();
  aoMudar(mostrar);
  rota();
  passo();
  setInterval(passo, 1000);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(x => console.error('service worker', x));
} catch (x) {
  console.error(x);
  $('#tela').innerHTML = '<div class="inicio"><h1>Não foi possível abrir os dados</h1><p>O navegador bloqueou a gravação neste aparelho. Saia da janela anônima ou libere os dados do site e abra de novo.</p></div>';
}
