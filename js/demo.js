// Dados inventados para a pagina ?demo. Ficam em um banco separado dos dados reais.
import { MIN, HORA, inicioDia, chaveDia, horario } from './calculos.js';

const TRABALHO = {
  'Separação': [['Separar pedidos', 36], ['Repor prateleiras', 28], ['Montar paletes', 46]],
  'Conferência': [['Conferir carga', 41], ['Conferir nota fiscal', 17], ['Contagem de estoque', 56]],
  'Recebimento': [['Descarregar caminhão', 62], ['Etiquetar mercadoria', 24]],
  'Expedição': [['Carregar caminhão', 52], ['Emitir romaneio', 12]],
  'Limpeza': [['Higienizar área fria', 48], ['Limpar salão', 27]],
  'Administrativo': [['Lançar notas', 23], ['Fechar caixa', 34], ['Responder e-mails', 14]],
};
const EQUIPE = [8, 5, 5, 5, 4, 3];

export function gerar(agora = Date.now()) {
  let s = 20261223;
  const sorte = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const nomes = Object.keys(TRABALHO);
  const funcoes = nomes.map((nome, i) => ({ id: `f${i}`, nome }));
  const pessoas = [], registros = [];
  nomes.forEach((_, f) => { for (let k = 0; k < EQUIPE[f]; k++) pessoas.push({ id: `p${pessoas.length}`, nome: `Colaborador ${String(pessoas.length + 1).padStart(2, '0')}`, funcaoId: `f${f}` }); });

  for (let d = -40; d <= 0; d++) {
    const dia = inicioDia(agora, d), sem = new Date(dia).getDay();
    if (sem === 0) continue;
    for (const p of pessoas) {
      if (sem === 6 && sorte() < .6) continue;
      let t = dia + (7 + sorte()) * HORA;
      for (let k = 0; k < 4; k++) {
        const lista = TRABALHO[nomes[+p.funcaoId.slice(1)]];
        const [titulo, media] = lista[Math.floor(sorte() * lista.length)];
        const dur = Math.round(media * (.65 + sorte() * .8) * 60) * 1000;
        if (t + dur > agora) break;
        registros.push({ id: `r${registros.length}`, titulo, funcaoId: p.funcaoId, pessoaId: p.id, agendaId: null, ocorrencia: null, previsto: k === 0 ? dia + 7.5 * HORA : null, inicio: t, fim: t + dur });
        t += dur + (15 + sorte() * 70) * MIN;
      }
    }
  }
  [['Separar pedidos', 'f0', 'p1', 23], ['Conferir carga', 'f1', 'p9', 8], ['Descarregar caminhão', 'f2', 'p14', 51]].forEach(([titulo, funcaoId, pessoaId, m], i) =>
    registros.push({ id: `a${i}`, titulo, funcaoId, pessoaId, agendaId: null, ocorrencia: null, previsto: null, inicio: agora - m * MIN - 17000, fim: null }));

  const desde = inicioDia(agora, -40);
  const agenda = [
    ['Contagem de estoque', 'f1', 'p10', '07:30', [1, 2, 3, 4, 5]],
    ['Higienizar área fria', 'f4', 'p23', '10:00', [1, 3, 5]],
    ['Emitir romaneio', 'f3', 'p18', '14:00', [1, 2, 3, 4, 5, 6]],
    ['Fechar caixa', 'f5', 'p27', '17:30', [0, 1, 2, 3, 4, 5, 6]],
    ['Limpar salão', 'f4', null, '18:15', [2, 4, 6]],
  ].map(([titulo, funcaoId, pessoaId, hora, dias], i) => ({ id: `g${i}`, titulo, funcaoId, pessoaId, hora, dias, data: null, antes: 0, ativo: true, desde }));

  // a primeira agendada de hoje ja aparece feita
  const hoje = inicioDia(agora), prev = horario(hoje, '07:30');
  if (agenda[0].dias.includes(new Date(hoje).getDay()) && prev + 50 * MIN < agora) {
    registros.push({ id: 'h0', titulo: 'Contagem de estoque', funcaoId: 'f1', pessoaId: 'p10', agendaId: 'g0', ocorrencia: chaveDia(hoje), previsto: prev, inicio: prev + 3 * MIN, fim: prev + 50 * MIN });
  }
  return { funcoes, pessoas, agenda, registros };
}
