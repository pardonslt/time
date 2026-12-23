// Imagem do relatorio (canvas): pista com uma raia por dia, tres numeros e a marca.
import { tempo, ritmo } from './calculos.js';

const FONTE = `"Segoe UI Variable Display","Segoe UI",Roboto,-apple-system,"Helvetica Neue",Arial,sans-serif`;
const COR = '#ff4d2e';
const LETRAS = 'M277 290H497V338H411V480H363V338H277ZM633 290H681V480H633ZM277 734V544H338L387 668L436 544H497V734H451V622L407 734H367L323 622V734ZM567 544H747V592H615V616H735V662H615V686H747V734H567Z';
const NOME = 'M0 0H200V48H124V190H76V48H0ZM250 0H298V190H250ZM348 190V0H409L458 124L507 0H568V190H522V78L478 190H438L394 78V190ZM618 0H798V48H666V72H786V118H666V142H798V190H618Z';

export const TAMANHO = { story: [1080, 1920], quadrado: [1080, 1080] };

function escrever(c, txt, x, y, { px, peso = 700, cor = '#fff', alinhar = 'center', max = 1e4 }) {
  let t = px;
  do { c.font = `${peso} ${t}px ${FONTE}`; t -= 2; } while (c.measureText(txt).width > max && t > px * .55);
  if (c.measureText(txt).width > max) { while (txt.length > 1 && c.measureText(txt + '…').width > max) txt = txt.slice(0, -1).trimEnd(); txt += '…'; }
  c.textAlign = alinhar; c.fillStyle = cor; c.fillText(txt, x, y);
}

function marca(c, cx, y, lado) {
  const largura = 798 * lado / 330, x = cx - (lado + lado * .3 + largura) / 2;
  c.save(); c.translate(x, y); c.scale(lado / 1024, lado / 1024);
  c.fillStyle = COR; c.beginPath(); c.arc(512, 512, 504, 0, 7); c.fill();
  c.translate(512, 512); c.scale(1.18, 1.18); c.translate(-512, -512);
  c.lineWidth = 24; c.lineCap = 'round'; c.strokeStyle = '#fff'; c.beginPath(); c.arc(512, 512, 386, -Math.PI / 2, Math.PI); c.stroke();
  c.fillStyle = '#fff'; c.fill(new Path2D(LETRAS)); c.restore();
  c.save(); c.translate(x + lado * 1.3, y + lado / 2 - 95 * lado / 330); c.scale(lado / 330, lado / 330);
  c.fillStyle = '#fff'; c.fill(new Path2D(NOME)); c.restore();
}

function pista(c, cx, cy, w, h, raias) {
  const maior = Math.max(1, ...raias.map(r => r.total));
  const passo = Math.min(h / 2 * .68 / raias.length, 46), grossura = passo - 5, reta = (w - h) / 2;
  raias.forEach((raia, i) => {
    const r = h / 2 - passo * (raias.length - i - .5); // primeiro dia por dentro: le-se de cima para baixo
    const volta = 4 * reta + 2 * Math.PI * r;
    const caminho = () => {
      c.beginPath(); c.moveTo(cx - reta, cy + r); c.lineTo(cx + reta, cy + r);
      c.arc(cx + reta, cy, r, Math.PI / 2, -Math.PI / 2, true);
      c.lineTo(cx - reta, cy - r); c.arc(cx - reta, cy, r, -Math.PI / 2, Math.PI / 2, true);
    };
    c.save(); c.lineWidth = grossura; c.lineCap = 'butt';
    c.strokeStyle = 'rgba(255,255,255,.13)'; caminho(); c.stroke();
    if (raia.total) {
      c.lineCap = 'round'; c.strokeStyle = COR;
      c.setLineDash([volta * .95 * raia.total / maior, volta * 2]); caminho(); c.stroke();
    }
    c.restore();
    const px = Math.min(26, grossura * .74);
    c.textBaseline = 'middle';
    escrever(c, raia.nome.toUpperCase() + (raia.total ? `  ${tempo(raia.total)}` : ''), cx - reta + 4, cy + r + 1,
      { px, peso: 700, alinhar: 'left', cor: raia.total ? '#fff' : 'rgba(255,255,255,.6)' });
    c.textBaseline = 'alphabetic';
  });
  return h - 2 * passo * raias.length; // altura livre no meio
}

export function desenhar(tela, d) {
  const [W, H] = TAMANHO[d.formato];
  tela.width = W; tela.height = H;
  const c = tela.getContext('2d'), story = d.formato === 'story', cx = W / 2;
  const claro = 'rgba(255,255,255,.72)';

  if (d.fundo === 'foto' && d.foto) {
    const k = Math.max(W / d.foto.width, H / d.foto.height), w = d.foto.width * k, h = d.foto.height * k;
    c.drawImage(d.foto, (W - w) / 2, (H - h) / 2, w, h);
    c.fillStyle = 'rgba(10,10,12,.56)'; c.fillRect(0, 0, W, H);
  } else if (d.fundo !== 'transparente') { c.fillStyle = '#121214'; c.fillRect(0, 0, W, H); }
  if (d.fundo === 'transparente') { c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 14; }

  const y = story
    ? { nome: 220, px: 100, periodo: 292, pista: 720, alto: 740, rotulo: 1212, valor: 1298, marca: 1752, lado: 92 }
    : { nome: 112, px: 72, periodo: 164, pista: 464, alto: 510, rotulo: 798, valor: 874, marca: 952, lado: 70 };

  escrever(c, d.nome, cx, y.nome, { px: y.px, peso: 800, max: W - 120 });
  escrever(c, d.periodo, cx, y.periodo, { px: story ? 40 : 34, peso: 500, cor: claro, max: W - 120 });

  const livre = pista(c, cx, y.pista, W - 110, y.alto, d.raias);
  const pxTotal = Math.min(livre * .52, 118);
  escrever(c, tempo(d.resumo.total), cx, y.pista + pxTotal * .2, { px: pxTotal, peso: 800, max: W - 110 - y.alto + livre * .7 });
  escrever(c, 'tempo total', cx, y.pista + pxTotal * .2 + pxTotal * .5, { px: Math.max(24, pxTotal * .3), peso: 500, cor: claro });

  const media = d.resumo.n ? ritmo(d.resumo.ritmo) : '–';
  [['Tarefas', d.resumo.n.toLocaleString('pt-BR'), ''], ['Ritmo', media, d.resumo.n ? '/tarefa' : ''], ['Da equipe', `${Math.round(d.parte * 100)}%`, '']].forEach(([nome, valor, un], i) => {
    const x = cx + (i - 1) * 325;
    escrever(c, nome, x, y.rotulo, { px: 32, peso: 500, cor: claro });
    c.font = `600 30px ${FONTE}`;
    const lu = un ? c.measureText(un).width + 8 : 0;
    const px = valor.length > 6 ? 60 : 74;
    c.font = `800 ${px}px ${FONTE}`;
    const lv = c.measureText(valor).width, ini = x - (lv + lu) / 2;
    escrever(c, valor, ini, y.valor, { px, peso: 800, alinhar: 'left' });
    if (un) escrever(c, un, ini + lv + 8, y.valor, { px: 30, peso: 600, cor: claro, alinhar: 'left' });
  });

  if (story) d.tarefas.slice(0, 4).forEach((t, i) => {
    const ty = 1430 + i * 76;
    c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(90, ty - 54, W - 180, 2);
    escrever(c, t.titulo, 90, ty, { px: 38, peso: 600, alinhar: 'left', max: 600 });
    escrever(c, tempo(t.total), W - 90, ty, { px: 38, peso: 700, alinhar: 'right' });
  });
  marca(c, cx, y.marca, y.lado);
}
