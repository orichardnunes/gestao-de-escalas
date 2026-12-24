/**
 * GESTÃO DE ESCALAS (padrão por catálogo) — Importador
 * Converte um quadro de escala antigo (qualquer aba com os dias 1, 2, 3… numa linha e os nomes numa coluna) para o padrão.
 * Regras puras, sem serviços do Google. As origens ficam na aba "Fontes".
 */
function diaCab_(v) { if (v instanceof Date) return v.getDate(); var m = /^(?:DIA\s*)?0?(\d{1,2})$/.exec(norm_(v)); return m ? Number(m[1]) : null; }

/** linhas de cabeçalho: {r, c1} onde começa a sequência 1, 2, 3… de pelo menos 28 dias */
function cabecalhos_(vals) {
  var out = [];
  vals.forEach(function (row, r) {
    for (var c = 1; c < row.length - 26; c++) {
      if (diaCab_(row[c]) !== 1) continue;
      var n = 1; while (c + n < row.length && diaCab_(row[c + n]) === n + 1) n++;
      if (n >= 28) { out.push({ r: r, c1: c }); return; }
    }
  });
  return out;
}

/**
 * f: {escala, titulo, colSu, colGrad, colNome (letras; vazias = as duas colunas antes do dia 1), corServico}
 * Devolve {gente, vagas, avisos} no formato de gerarMes_.
 */
function importarQuadro_(cfg, Q, f, ano, mes) {
  var nD = new Date(ano, mes + 1, 0).getDate(), avisos = [], hs = cabecalhos_(Q.vals), alvo = chave_(f.titulo), h = null;
  function nCol(L) { L = norm_(L); if (!L) return null; var n = 0; for (var i = 0; i < L.length; i++) n = n * 26 + L.charCodeAt(i) - 64; return n - 1; }
  hs.forEach(function (x) { if (h) return; var t = Q.vals[x.r].slice(0, x.c1).map(chave_), junto = t.join(''); if (!alvo || t.indexOf(alvo) >= 0 || junto.slice(-alvo.length) === alvo) h = x; });
  if (!h) return { gente: null, vagas: null, avisos: [f.escala + ': não achei o quadro "' + (f.titulo || 'único') + '".'] };
  var cN = nCol(f.colNome), cG = nCol(f.colGrad), cS = nCol(f.colSu), padraoAba = cN == null; if (padraoAba) { cN = h.c1 - 1; cS = h.c1 - 2; }
  var estranhas = {}, gente = [], vagas = null, corS = f.corServico ? hex_(f.corServico) : '', r = h.r + 1, serv = corTipo_(cfg, 'SERVICO');
  if (!diaSemana_(Q.vals[r][h.c1]) ) r = h.r + 1; else r++;
  if (padraoAba) while (r < Q.vals.length && !txt_(Q.vals[r][cN])) r++;
  for (; r < Q.vals.length; r++) {
    var row = Q.vals[r], nm = txt_(row[cN]).toUpperCase().replace(/\s+\./g, '.'); if (!nm) break; if (/^NOME( DE GUERRA)?$/.test(nm)) continue;
    if (cG != null) { var g = norm_(row[cG]); g = g === 'CB EP' ? 'CB' : g === 'SD' ? 'SD EP' : g; nm = (g + ' ' + nm).trim(); }
    var p = { nome: nm, su: cS == null ? '' : txt_(row[cS]).replace(/^BIA C$/i, 'BC'), sit: padraoAba && cN >= 5 ? txt_(row[cN - 4]) : '', fri: padraoAba && cN >= 5 ? txt_(row[cN - 3]) : '', nr: gente.length + 1, p: null, v: null, dias: {} }, viu = {};
    for (var d = 1; d <= nD; d++) {
      var c = h.c1 + d - 1, v = row[c], bg = hex_(Q.bgs[r][c]), fg = hex_(Q.fgs[r][c]), nota = Q.notas[r][c] || '', n = numero_(v), t = !(cfg.porCod[f.escala] || {}).corrida && vermelho_(cfg, new Date(ano, mes, d)) ? 'v' : 'p';
      if (!viu[t] && n != null) { viu[t] = 1; if (n > 0) p[t] = n - 1; }
      if (corS && bg === corS) { bg = serv.bg; fg = serv.fg; }
      if (bg === '#ff0000' && n !== 0) { bg = '#ffffff'; fg = '#000000'; } /* nos quadros antigos o vermelho é só o dia vermelho */
      var k = classificar_(cfg, v, bg, fg), dia = { v: n != null ? n : txt_(v), nota: nota };
      if (k.cor && k.tipo !== 'LIVRE' && !(k.tipo === 'SERVICO' && k.cor.tipo === 'NEUTRA')) { dia.bg = k.cor.bg; dia.fg = k.cor.fg; }
      else if (k.tipo === 'SERVICO') { dia.bg = serv.bg; dia.fg = serv.fg; }
      else if (k.tipo === 'DESCONHECIDA') estranhas[bg] = (estranhas[bg] || 0) + 1;
      if (dia.v !== '' || dia.bg || nota) p.dias[d] = dia;
    }
    gente.push(p);
  }
  if (r < Q.vals.length) { /* linha "previsto/escalado" logo abaixo do quadro */
    var e0 = cfg.porCod[f.escala], ef = Q.vals[r].slice(h.c1, h.c1 + nD), ok = ef.filter(function (x) { return /^(\d+\/\d+|-)$/.test(txt_(x)); }).length;
    if (ok > nD / 2) { vagas = {}; ef.forEach(function (x, i) { var m = /^(\d+)\//.exec(txt_(x)); vagas[i + 1] = m && diaServe_(cfg, e0 && !e0.manual ? e0.dias : 'TODOS', new Date(ano, mes, i + 1)) ? Number(m[1]) : 0; }); }
  }
  Object.keys(estranhas).forEach(function (b) { avisos.push(f.escala + ': ' + estranhas[b] + ' célula(s) com a cor ' + b + ', sem significado na aba Cores, entraram como dia comum.'); });
  return { gente: gente, vagas: vagas, avisos: avisos };
}
function diaSemana_(v) { return SEM_.indexOf(norm_(v).slice(0, 3)) >= 0; }
