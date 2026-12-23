# TIME

Controle de tarefas da equipe: iniciar, finalizar, agendar e ver qual função demanda mais tempo.

**Abrir o app:** https://pardonslt.github.io/time/

## Instalar

- **Android:** abra o link no Chrome, menu ⋮, **Instalar app**.
- **iPhone:** abra o link no Safari, **Compartilhar**, **Adicionar à Tela de Início**.
- **Computador:** abra o link no Chrome ou Edge e clique no ícone de instalar no fim da barra de endereço.

Em **Ajustes** também aparece o botão **Instalar o TIME** quando o navegador permite.

## Usar

1. **Ajustes → Colar lista:** cole a equipe, uma pessoa por linha: `nome; função`.
2. **Hoje → Iniciar tarefa:** o cronômetro liga. Toque em **Finalizar** ao terminar. Toque na tarefa para corrigir horários.
3. **Agenda → Agendar tarefa:** escolha o horário e os dias da semana em que ela se repete.
4. **Painel:** tempo por função, tarefa ou pessoa, por dia, semana ou mês. **Baixar planilha** abre no Excel.
5. **Relatório:** escolha a função e o período e toque em **Compartilhar**. **Sem fundo** serve para colar sobre uma foto.

*Ritmo* é o tempo médio por tarefa, como o pace da corrida.

Para conhecer com dados inventados, abra o link com `?demo` no final.

## Limites

- **Os dados ficam só no aparelho.** Cada celular ou computador tem os seus. Para reunir, use **Ajustes → Baixar cópia** em um e **Juntar cópia** no outro. Baixe uma cópia com frequência.
- **O alerta depende do app aberto.** Com o TIME fechado ou o celular bloqueado, ele pode não tocar. Para garantir, abra a tarefa na Agenda e use **Pôr no Google Agenda**.
- Uma tarefa conta inteira no dia em que começou. Tarefas em andamento só entram no painel depois de finalizadas.

## Para quem mexe no código

HTML, CSS e JavaScript puros, sem instalação nem compilação. `ferramentas/servidor-local.ps1` abre o app em `http://localhost:8123`; `ferramentas/gerar-icones.ps1` refaz os ícones. Ao criar um arquivo novo, inclua-o na lista de `sw.js`.
