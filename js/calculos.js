// Contas de tempo, periodos e agenda. Sem tela e sem gravacao.
export const MIN = 60000, HORA = 3600000;
export const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export const DIAS_LONGOS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MESES_LONGOS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const TOLERANCIA = 10 * MIN; // atraso ainda contado como "no horário"

const p2 = n => String(n).padStart(2, '0');
export const chaveDia = t => { const d = new Date(t); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
export const inicioDia = (t, mais = 0) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + mais).getTime(); };
export const hm = t => { const d = new Date(t); return `${p2(d.getHours())}:${p2(d.getMinutes())}`; };
export const paraCampo = t => `${chaveDia(t)}T${hm(t)}`;

export function relogio(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${p2(Math.floor(s / 3600))}:${p2(Math.floor(s / 60) % 60)}:${p2(s % 60)}`;
}
export function tempo(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${p2(s % 60)}s`;
  const m = Math.round(s / 60);
  return `${Math.floor(m / 60).toLocaleString('pt-BR')}h ${p2(m % 60)}m`;
}
export const tempoCurto = ms => ms < HORA - 30000 ? `${Math.max(1, Math.round(ms / MIN))} min` : tempo(ms);
// ritmo = tempo medio por tarefa, como o pace: "18:24"
export function ritmo(ms) {
  if (!Number.isFinite(ms)) return '–';
  const s = Math.round(ms / 1000);
  return s < 3600 ? `${Math.floor(s / 60)}:${p2(s % 60)}` : tempo(ms);
}

// ---------- periodos ----------
export function intervalo(tipo, ref) {
  const d = new Date(inicioDia(ref));
  if (tipo === 'dia') return { tipo, ini: d.getTime(), fim: inicioDia(d, 1) };
  if (tipo === 'semana') { const s = inicioDia(d, -((d.getDay() + 6) % 7)); return { tipo, ini: s, fim: inicioDia(s, 7) }; }
  return { tipo, ini: new Date(d.getFullYear(), d.getMonth(), 1).getTime(), fim: new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime() };
}
export function mover(tipo, ref, n) {
  const i = intervalo(tipo, ref);
  if (tipo === 'mes') { const d = new Date(i.ini); return new Date(d.getFullYear(), d.getMonth() + n, 1).getTime(); }
  return inicioDia(i.ini, tipo === 'dia' ? n : n * 7);
}
export function rotulo({ tipo, ini, fim }) {
  const a = new Date(ini), b = new Date(fim - 1);
  if (tipo === 'dia') return `${DIAS[a.getDay()]}, ${a.getDate()} ${MESES[a.getMonth()]} ${a.getFullYear()}`;
  if (tipo === 'mes') return `${MESES_LONGOS[a.getMonth()]} ${a.getFullYear()}`;
  const mesA = a.getMonth() === b.getMonth() ? '' : ` ${MESES[a.getMonth()]}`;
  return `${a.getDate()}${mesA} a ${b.getDate()} ${MESES[b.getMonth()]} ${b.getFullYear()}`;
}

// ---------- registros ----------
// Uma tarefa conta inteira no dia em que comecou. Em andamento nao entra nas somas.
export const noPeriodo = (regs, { ini, fim }) => regs.filter(r => r.fim !== null && r.inicio >= ini && r.inicio < fim);
export const duracao = r => r.fim - r.inicio;

export function resumo(regs) {
  const total = regs.reduce((s, r) => s + duracao(r), 0);
  const marcadas = regs.filter(r => r.previsto);
  const pontuais = marcadas.filter(r => r.inicio <= r.previsto + TOLERANCIA).length;
  return { total, n: regs.length, ritmo: total / regs.length, pontual: marcadas.length ? pontuais / marcadas.length : null };
}

export function agrupar(regs, chaveDe) {
  const total = regs.reduce((s, r) => s + duracao(r), 0);
  const grupos = new Map();
  for (const r of regs) {
    const k = chaveDe(r);
    const g = grupos.get(k) || { chave: k, titulo: r.titulo, total: 0, n: 0 };
    g.total += duracao(r); g.n++;
    grupos.set(k, g);
  }
  return [...grupos.values()]
    .map(g => ({ ...g, ritmo: g.total / g.n, parte: total ? g.total / total : 0 }))
    .sort((a, b) => b.total - a.total);
}
export const chaveTitulo = t => t.trim().toLocaleLowerCase('pt-BR');

// Barras do painel: horas do dia, dias da semana ou dias do mes.
export function colunas(regs, i) {
  const saida = [];
  if (i.tipo === 'dia') {
    for (let h = 0; h < 24; h++) {
      const a = i.ini + h * HORA, b = a + HORA;
      saida.push({ nome: `${h}h`, longo: `${h}h às ${h + 1}h`, total: regs.reduce((s, r) => s + Math.max(0, Math.min(r.fim, b) - Math.max(r.inicio, a)), 0) });
    }
    const com = saida.map((c, n) => c.total ? n : -1).filter(n => n >= 0);
    return com.length ? saida.slice(Math.min(6, com[0]), Math.max(18, com.at(-1) + 1)) : saida.slice(6, 18);
  }
  for (let a = i.ini; a < i.fim; a = inicioDia(a, 1)) {
    const d = new Date(a), b = inicioDia(a, 1);
    saida.push({
      nome: i.tipo === 'semana' ? DIAS[d.getDay()] : String(d.getDate()),
      longo: `${DIAS_LONGOS[d.getDay()]}, ${d.getDate()} ${MESES[d.getMonth()]}`,
      total: regs.reduce((s, r) => s + (r.inicio >= a && r.inicio < b ? duracao(r) : 0), 0),
    });
  }
  return saida;
}

// Raias da pista no relatorio: turnos do dia, dias da semana ou semanas do mes.
export function raias(regs, i) {
  const soma = (a, b) => regs.reduce((s, r) => s + (r.inicio >= a && r.inicio < b ? duracao(r) : 0), 0);
  if (i.tipo === 'dia') {
    return ['Madrugada', 'Manhã', 'Tarde', 'Noite'].map((nome, n) => ({ nome, total: soma(i.ini + n * 6 * HORA, i.ini + (n + 1) * 6 * HORA) }));
  }
  if (i.tipo === 'semana') return colunas(regs, i).map(c => ({ nome: c.nome, total: c.total }));
  const saida = [];
  for (let a = intervalo('semana', i.ini).ini; a < i.fim; a = inicioDia(a, 7)) {
    const de = Math.max(a, i.ini), ate = Math.min(inicioDia(a, 7), i.fim);
    saida.push({ nome: `${new Date(de).getDate()}–${new Date(ate - 1).getDate()}`, total: soma(de, ate) });
  }
  return saida;
}

// ---------- agenda ----------
export const horario = (dia, hora) => { const [h, m] = hora.split(':').map(Number); const d = new Date(dia); return new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m).getTime(); };

export function ocorrencias(agenda, dia) {
  const chave = chaveDia(dia), semana = new Date(dia).getDay();
  return agenda
    .filter(a => a.ativo && (a.dias.length ? a.dias.includes(semana) : a.data === chave))
    .map(a => ({ a, dia: chave, quando: horario(dia, a.hora) }))
    .filter(o => o.quando >= o.a.desde)
    .sort((x, y) => x.quando - y.quando || x.a.titulo.localeCompare(y.a.titulo, 'pt-BR'));
}

export function diasTexto(a) {
  if (!a.dias.length) { const [y, m, d] = a.data.split('-').map(Number); return `${d} ${MESES[m - 1]} ${y}`; }
  if (a.dias.length === 7) return 'Todos os dias';
  const ordem = [1, 2, 3, 4, 5, 6, 0].filter(d => a.dias.includes(d));
  if (ordem.join() === '1,2,3,4,5') return 'Segunda a sexta';
  if (ordem.join() === '1,2,3,4,5,6') return 'Segunda a sábado';
  return ordem.map(d => DIAS[d]).join(', ');
}

export function linkGoogleAgenda(a, agora = Date.now()) {
  // primeira ocorrencia a partir de agora
  let ini = null;
  for (let n = 0; n < 8 && ini === null; n++) {
    const dia = inicioDia(agora, n);
    if (a.dias.includes(new Date(dia).getDay()) && horario(dia, a.hora) > agora) ini = horario(dia, a.hora);
  }
  if (ini === null) ini = horario(new Date(`${a.data}T12:00`), a.hora);
  const f = t => { const d = new Date(t); return `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}T${p2(d.getHours())}${p2(d.getMinutes())}00`; };
  const q = new URLSearchParams({ action: 'TEMPLATE', text: a.titulo, dates: `${f(ini)}/${f(ini + 30 * MIN)}`, ctz: Intl.DateTimeFormat().resolvedOptions().timeZone });
  if (a.dias.length) q.set('recur', `RRULE:FREQ=WEEKLY;BYDAY=${a.dias.map(d => ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'][d]).join()}`);
  return `https://calendar.google.com/calendar/render?${q}`;
}
