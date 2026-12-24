# Gestão de Escalas (padrão por catálogo)

Sistema de escalas de serviço em Google Sheets + Apps Script. Nenhuma escala é citada no motor: escalas, ligações, cores e linhas da prévia vêm das abas de configuração.

## Abas

| Aba | O que define |
|---|---|
| Escalas | código, nome, vagas (preta/vermelha), dias, contagem de folga, dias seguidos, apelidos aceitos nas anotações |
| Ligações | de qual escala cada uma puxa serviço (verde) e afastamento |
| Cores | significado de cada cor; a amostra pintada é a que vale |
| Prévia (linhas) | ordem, rótulo, escala, posição, dias e texto quando não há militar |
| Feriados, Trocas, Ajustes, Geral | datas, trocas de serviço, textos avulsos da prévia, títulos e folga mínima |
| Fontes | de onde importar os quadros antigos (os IDs ficam só na planilha) |
| `Jan 2027` | aba mensal |

Na aba mensal, as colunas A (código da escala) e B (tipo da linha) ficam ocultas e dizem o que é cada linha. Linhas podem ser inseridas ou movidas sem quebrar a leitura. A linha **VAGAS** manda: 0 = sem serviço no dia.

Valores especiais: `DIAS` = TODOS, PRETA, VERMELHA, FDS, lista (`TER,QUA`) ou MARCADOS (digitado na linha VAGAS). `FOLGA CONTA` = TODOS, DIAS DE SERVIÇO ou CORRIDA (sem separar preta e vermelha). `POSIÇÃO` = número da vaga ou `U` (última do dia).

## Instalar

1. Planilha > Extensões > Apps Script.
2. Cole `dist/Codigo.gs` em um arquivo de script e `dist/Painel.html` em um arquivo HTML chamado `Painel`.
3. Recarregue a planilha e use **Gestão de Escalas > Instalar / reparar abas e gatilhos**.

## Desenvolver

`src/` é a fonte. `sh montar.sh` gera `dist/`. `node testes/testes.js` roda os testes em um simulador do Sheets, com nomes fictícios. Não coloque dados reais de militares no repositório.

## Limites conhecidos

- Pedido de troca pelo celular ainda não existe aqui: a troca é lançada na aba Trocas.
- Of Dia e Manobreiro não têm origem configurada em Fontes.
- A linha EFETIVO reage na hora ao "0"; o desconto do "0" verde é refeito na atualização seguinte.
- Meses anteriores ao mês passado não são recalculados.
