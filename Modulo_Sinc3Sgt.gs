/**
 * MÓDULO BRIGADA 1.0 — Modulo_Sinc3Sgt.gs
 * Sincronização de cores das escalas de 3º Sgt (só a cor muda; o número e os arquivos externos nunca são alterados):
 *
 *  SUPERVISOR DE PRAIA IMBUHY (aba Cndt e Praia)
 *    - puxa do CMT GD QG AD/1 as cores de Férias, Dispensa (licença), Missão, Baixa e Apresentação;
 *    - fundo VERDE e fonte PRETA quando o sgt está de serviço ("0" de serviço) no Sgt Dia, no CMT GD ou no CMT GD QG AD/1.
 *  CMT GD QG AD/1 (aba Grad)
 *    - puxa do CMT GD e do Sgt Dia as cores de Férias, Dispensa, Missão, Baixa e Apresentação;
 *    - fundo VERDE e fonte PRETA quando o sgt está de serviço no Sgt Dia, no CMT GD ou no Supervisor de Praia Imbuhy.
 *  SGT DIA (arquivo externo; a cor é escrita nele)
 *    - fundo VERDE e fonte PRETA quando o sgt está de serviço no CMT GD QG AD/1, no Supervisor de Praia Imbuhy ou no CMT GD.
 *  Também: o CMT GD QG AD/1 e o Supervisor puxam os afastamentos do Sgt Dia (além dos do CMT GD).
 *  CMT GD (aba Grad)
 *    - fundo VERDE e fonte PRETA quando o sgt está de serviço no CMT GD QG AD/1 ou no Supervisor de Praia Imbuhy.
 *  Se a célula de destino já tem o próprio "0" de serviço no mesmo dia: vermelho com a anotação "Escalado em dois serviço no mesmo dia.".
 *
 * Tudo é refeito a cada rodada: o que o script pintou fica registrado com a cor anterior; quando a causa some (ex.: o serviço foi retirado do
 * CMT GD), a célula volta à cor que tinha. Cor posta à mão nunca é mexida.
 * "Serviço" = "0" que não é verde (serviço em outra escala) nem cor de afastamento; no Sgt Dia (arquivo externo) = "0" amarelo.
 * Depende de Codigo.gs, Modulo_Previa.gs, Modulo_PreviaExt.gs e Modulo_VerdesGuarda.gs.
 */

var S3_VERDE_ = '#00ff00', S3_PRETO_ = '#000000', S3_VERM_ = '#ff0000', S3_MSG_ = 'Escalado em dois serviço no mesmo dia.';
var S3_AFAST_ = ['ferias', 'missao', 'licenca', 'baixado', 'apres'];

function s3LerEstado_() {
  var props = PropertiesService.getDocumentProperties(), txt = '', i = 0, p;
  while ((p = props.getProperty('S3_E' + i)) != null) { txt += p; i++; }
  try { return txt ? JSON.parse(txt) : {}; } catch (e) { return {}; }
}

function s3GravarEstado_(est) {
  var props = PropertiesService.getDocumentProperties(), txt = JSON.stringify(est), i = 0;
  for (; i * 8000 < txt.length; i++) props.setProperty('S3_E' + i, txt.substr(i * 8000, 8000));
  while (props.getProperty('S3_E' + i) != null) { props.deleteProperty('S3_E' + i); i++; }
}

function sinc3SgtCores_(avisos, marca) {
  marca = marca || function () {};
  var estado = s3LerEstado_(), desejo = {}, folhas = {}, limpar = [], hoje = new Date(), lerOk = true, pares = 0, dg = { sup: 0, qg: 0, cmt: 0, sgt: 0 };
  var meses = [[hoje.getFullYear(), hoje.getMonth()], [hoje.getFullYear() + (hoje.getMonth() === 11 ? 1 : 0), (hoje.getMonth() + 1) % 12]];

  meses.forEach(function (ma) {
    var ano = ma[0], mes = ma[1], shG = ss_().getSheetByName(CFG.MESES[mes] + ' ' + CFG.TIPO_GRAD), shC = ss_().getSheetByName(CFG.MESES[mes] + ' ' + CFG.TIPO_CNDT);
    if (!shG || !shC) return;
    marca('lendo ' + shG.getName());
    var A, C;
    try {
      A = carregarAbaPrevia_({ abas: {} }, new Date(ano, mes, 1), CFG.TIPO_GRAD);
      C = carregarAbaPrevia_({ abas: {} }, new Date(ano, mes, 1), CFG.TIPO_CNDT);
    } catch (e) { avisos.push(shG.getName() + ': ' + e.message); lerOk = false; return; }
    if (!A || !C) return;
    var Bq = null, Bc = null, Bs = null;
    A.blocos.forEach(function (B) {
      var t = semAcento_(B.titulo).replace(/\s+/g, ' ').trim();
      if (t.indexOf('CMT GD QG') === 0) { if (!Bq) Bq = B; } else if (t === 'CMT GD') { if (!Bc) Bc = B; }
    });
    C.blocos.forEach(function (B) { if (!Bs && /IMB[UH]/.test(semAcento_(B.titulo))) Bs = B; });
    if (!Bq || !Bs) { avisos.push(CFG.MESES[mes] + ': não achei os blocos "CMT GD QG AD/1" (Grad) e "Supervisor de Praia Imbuhy" (Cndt e Praia).'); return; }
    folhas[shG.getSheetId()] = A; folhas[shC.getSheetId()] = C;

    var rQ = {}, rC = {}, rS = {}, nomes = {};
    Bq.rows.forEach(function (R) { var k = nkVG_(R.nome); rQ[k] = R; nomes[k] = 1; });
    if (Bc) Bc.rows.forEach(function (R) { var k = nkVG_(R.nome); rC[k] = R; nomes[k] = 1; });
    Bs.rows.forEach(function (R) { var k = nkVG_(R.nome); rS[k] = R; nomes[k] = 1; });

    /* cor PRÓPRIA da célula: se foi o script que pintou, vale a cor que ela tinha antes */
    function propria(M, sh, r, c) {
      var e = estado[sh.getSheetId() + ':' + (r + 1) + ':' + (c + 1)], bg = String(M.bgs[r][c]).toLowerCase(), fg = String(M.fgs[r][c]).toLowerCase();
      if (e && bg === e[3]) return { bg: String(e[0]).toLowerCase(), fg: String(e[1] || '#000000').toLowerCase() };
      return { bg: bg, fg: fg };
    }
    function legBg(M, k) { return M.leg[k] ? String(M.leg[k].bg).toLowerCase() : null; }
    function afastClasse(M, p) { /* férias, missão, licença (dispensa), baixa, apresentação */
      for (var i = 0; i < S3_AFAST_.length; i++) if (legBg(M, S3_AFAST_[i]) === p.bg) return S3_AFAST_[i];
      return null;
    }
    function afastQualquer(M, p) {
      if (afastClasse(M, p)) return true;
      var ex = M.leg.exame, f = ['concurso', 'fora'];
      if (ex && p.bg === String(ex.bg).toLowerCase() && p.fg === String(ex.fg).toLowerCase()) return true;
      return f.some(function (k) { return legBg(M, k) === p.bg; });
    }
    function verdeManual(M, p) { return p.bg === legBg(M, 'outra'); }
    function servico(M, r, c, p) { return num_(M.vals[r][c]) === 0 && !verdeManual(M, p) && !afastQualquer(M, p); }
    function neutraOuFora(M, r, c, p) { /* célula livre para receber um afastamento: neutra, ou "fora da escala" (preto), que o afastamento do CMT GD / Sgt Dia substitui */
      if (num_(M.vals[r][c]) === 0 || verdeManual(M, p)) return false;
      return !afastQualquer(M, p) || legBg(M, 'fora') === p.bg;
    }
    function neutra(M, r, c, p) { return num_(M.vals[r][c]) !== 0 && !verdeManual(M, p) && !afastQualquer(M, p); }
    function propriaX(M, sh, r, c) { /* idem, para o arquivo do Sgt Dia (chave com prefixo X) */
      var e = estado['X' + sh.getSheetId() + ':' + (r + 1) + ':' + (c + 1)], bg = String(M.bgs[r][c]).toLowerCase(), fg = String(M.fgs[r][c]).toLowerCase();
      if (e && bg === e[3]) return { bg: String(e[0]).toLowerCase(), fg: String(e[1] || '#000000').toLowerCase() };
      return { bg: bg, fg: fg };
    }
    /* verde ÓRFÃO: célula verde, SEM número, sem registro da rotina, sem serviço em outra escala naquele dia e com outro verde ao lado (resto de uma versão antiga). Volta à cor mais comum das células vazias da mesma coluna. */
    var corPadrao = {};
    function padraoCol(M, B, c) {
      var k = B.hdr + ':' + c;
      if (corPadrao[k] != null) return corPadrao[k];
      var cont = {}, best = '#c9daf8', n = 0;
      B.rows.forEach(function (R) {
        var bg = String(M.bgs[R.r][c]).toLowerCase();
        if (M.vals[R.r][c] !== '' || bg === legBg(M, 'outra')) return;
        cont[bg] = (cont[bg] || 0) + 1;
        if (cont[bg] > n) { n = cont[bg]; best = bg; }
      });
      return (corPadrao[k] = best);
    }
    function orfao(M, sh, B, R, c, p, serv) {
      if (serv || !verdeManual(M, p) || M.vals[R.r][c] !== '') return;
      /* só é tratado como erro quando há outro verde LADO A LADO (dia anterior ou seguinte da mesma linha): um verde isolado e vazio é respeitado */
      var og = legBg(M, 'outra'), esq = c > colDia_(1) && String(M.bgs[R.r][c - 1]).toLowerCase() === og, dir = c < colDia_(M.nDias) && String(M.bgs[R.r][c + 1]).toLowerCase() === og;
      if (!esq && !dir) return;
      if (estado[sh.getSheetId() + ':' + (R.r + 1) + ':' + (c + 1)]) return;
      limpar.push({ M: M, r: R.r, c: c, bg: padraoCol(M, B, c) });
    }
    function quer(M, sh, r, c, tipo, bg, fg, esc, pre) { desejo[(pre || '') + sh.getSheetId() + ':' + (r + 1) + ':' + (c + 1)] = { M: M, sh: sh, r: r, c: c, tipo: tipo, bg: bg, fg: fg, esc: esc }; }

    for (var d = 1; d <= A.nDias; d++) {
      marca('dia ' + d + ' de ' + shG.getName());
      var c = colDia_(d), S = null, sgtPor = {}, MS = null, cs = 0;
      try { S = lerSgt_(new Date(ano, mes, d)); } catch (e) { S = null; }
      if (S) {
        cs = S.loc.col;
        MS = { vals: S.D.vals, bgs: S.D.bgs, fgs: S.D.fgs, leg: A.leg, notas: S.D.notes, sh: S.loc.sh }; /* a legenda do Sgt Dia usa as mesmas cores da legenda da aba Grad */
        folhas['X' + S.loc.sh.getSheetId()] = MS;
        S.pessoas.forEach(function (p) { sgtPor[nkVG_(p.nome)] = p; });
      }
      Object.keys(nomes).concat(Object.keys(sgtPor).filter(function (k) { return !nomes[k]; })).forEach(function (k) {
        var q = rQ[k], cm = rC[k], s = rS[k], g = sgtPor[k];
        var pq = q ? propria(A, shG, q.r, c) : null, pc = cm ? propria(A, shG, cm.r, c) : null, ps = s ? propria(C, shC, s.r, c) : null;
        var pg = g ? propriaX(MS, S.loc.sh, g.r, cs) : null;
        var zq = !!q && servico(A, q.r, c, pq), zc = !!cm && servico(A, cm.r, c, pc), zs = !!s && servico(C, s.r, c, ps);
        var zg = !!g && num_(MS.vals[g.r][cs]) === 0 && pg.bg === '#ffff00'; /* Sgt Dia: 0 amarelo = de serviço */
        if (q && s && cm && d === 1) pares++;
        if (q) orfao(A, shG, Bq, q, c, pq, zg || zc || zs);
        if (cm) orfao(A, shG, Bc, cm, c, pc, zq || zs);
        if (s) orfao(C, shC, Bs, s, c, ps, zg || zc || zq);
        /* origem de afastamento para o CMT GD QG: CMT GD e, depois, Sgt Dia */
        var afCm = cm && afastClasse(A, pc) ? pc : null, afSg = g && afastClasse(MS, pg) ? pg : null;

        /* SUPERVISOR DE PRAIA IMBUHY */
        if (s) {
          var servS = zg || zc || zq;
          if (zs && servS) quer(C, shC, s.r, c, 'r', S3_VERM_, S3_PRETO_, 'sup');
          else if (!zs && servS && !afastQualquer(C, ps) && !verdeManual(C, ps)) quer(C, shC, s.r, c, 'v', S3_VERDE_, S3_PRETO_, 'sup');
          else if (!zs && !servS && neutraOuFora(C, s.r, c, ps)) {
            /* afastamento do CMT GD QG (próprio ou o que ele recebeu do CMT GD / Sgt Dia) */
            var org = null;
            if (q && afastClasse(A, pq)) org = pq;
            else org = afCm || afSg; /* o Supervisor puxa direto as dispensas/afastamentos do CMT GD e do Sgt Dia, seja qual for a cor do CMT GD QG (o preto "fora da escala" do QG ele NÃO puxa) */
            if (org) quer(C, shC, s.r, c, 'c', org.bg, org.fg, 'sup');
          }
        }
        /* CMT GD QG AD/1 */
        if (q) {
          var servQ = zg || zc || zs;
          if (zq && servQ) quer(A, shG, q.r, c, 'r', S3_VERM_, S3_PRETO_, 'qg');
          else if (!zq && servQ && !afastQualquer(A, pq) && !verdeManual(A, pq)) quer(A, shG, q.r, c, 'v', S3_VERDE_, S3_PRETO_, 'qg');
          else if (!zq && !servQ && neutraOuFora(A, q.r, c, pq) && (afCm || afSg)) { var o2 = afCm || afSg; quer(A, shG, q.r, c, 'c', o2.bg, o2.fg, 'qg'); }
        }
        /* CMT GD */
        if (cm) {
          var servC = zq || zs;
          if (zc && servC) quer(A, shG, cm.r, c, 'r', S3_VERM_, S3_PRETO_, 'cmt');
          else if (!zc && servC && !afastQualquer(A, pc) && !verdeManual(A, pc)) quer(A, shG, cm.r, c, 'v', S3_VERDE_, S3_PRETO_, 'cmt');
        }
        /* SGT DIA (arquivo externo): verde com fonte preta quando está de serviço no CMT GD QG, no Supervisor ou no CMT GD */
        if (g) {
          var servG = zq || zs || zc;
          if (zg && servG) quer(MS, S.loc.sh, g.r, cs, 'r', S3_VERM_, S3_PRETO_, 'sgt', 'X');
          else if (!zg && servG && !afastQualquer(MS, pg) && !verdeManual(MS, pg) && num_(MS.vals[g.r][cs]) !== 0) quer(MS, S.loc.sh, g.r, cs, 'v', S3_VERDE_, S3_PRETO_, 'sgt', 'X');
        }
      });
    }
  });

  marca('aplicando cores');
  var feitas = 0, voltou = 0, novo = {}, grupos = {}, notas = [];
  function a1(r, c) { return colLetra_(c) + (r + 1); }
  function marcaCel(M, r, c, bg, fg) { var k = bg + '|' + fg + '|' + M.sh.getSheetId(); (grupos[k] = grupos[k] || { sh: M.sh, bg: bg, fg: fg, l: [] }).l.push(a1(r, c)); }

  /* 1) o que foi pintado antes e já não é devido: volta a cor (e a anotação) de antes, se a célula ainda está como pintamos */
  Object.keys(estado).forEach(function (k) {
    var e = estado[k], p = k.split(':'), M = folhas[p[0]];
    if (desejo[k] || !lerOk || !M) { novo[k] = e; return; }
    var r = Number(p[1]) - 1, c = Number(p[2]) - 1;
    if (String(M.bgs[r][c]).toLowerCase() === e[3]) {
      marcaCel(M, r, c, e[0] || '#ffffff', e[1] || '#000000');
      if (e[2] === 'r') notas.push([M, r, c, e[5] || '']);
      voltou++;
    }
  });
  /* 2) o que deve ficar pintado */
  Object.keys(desejo).forEach(function (k) {
    var x = desejo[k], M = x.M, atual = String(M.bgs[x.r][x.c]).toLowerCase(), atualFg = String(M.fgs[x.r][x.c]).toLowerCase(), ant = estado[k];
    if (ant) {
      if (atual === x.bg && ant[2] === x.tipo && ant[4] === x.fg) { novo[k] = ant; return; }
      if (atual !== ant[3] && atual !== x.bg) return; /* alguém mudou a cor à mão: respeita */
    } else if (atual === x.bg && atualFg === x.fg) return; /* já está assim (posto à mão) */
    var reg = ant ? [ant[0], ant[1], x.tipo, x.bg, x.fg, ant[5]] : [atual, atualFg, x.tipo, x.bg, x.fg, ''];
    if (x.tipo === 'r') { if (!ant || ant[2] !== 'r') reg[5] = M.notas && M.notas[x.r] ? M.notas[x.r][x.c] : ''; notas.push([M, x.r, x.c, S3_MSG_]); }
    else if (ant && ant[2] === 'r') notas.push([M, x.r, x.c, ant[5] || '']);
    novo[k] = reg;
    marcaCel(M, x.r, x.c, x.bg, x.fg);
    feitas++;
    dg[x.esc]++;
  });
  limpar.forEach(function (x) { marcaCel(x.M, x.r, x.c, x.bg, '#000000'); dg.orfaos = (dg.orfaos || 0) + 1; });
  Object.keys(grupos).forEach(function (k) {
    var g = grupos[k];
    try { var rl = envolverAba_(g.sh).getRangeList(g.l); rl.setBackground(g.bg); rl.setFontColor(g.fg); } catch (er) { avisos.push(g.sh.getName() + ': ' + er.message); }
  });
  notas.forEach(function (n) { try { envolverAba_(n[0].sh).getRange(n[1] + 1, n[2] + 1).setNote(n[3] || ''); } catch (er) { avisos.push('Anotação: ' + er.message); } });
  var ch = Object.keys(novo);
  if (ch.length > 600) ch.slice(0, ch.length - 600).forEach(function (k) { delete novo[k]; }); /* limite das propriedades */
  s3GravarEstado_(novo);
  if (limpar.length) avisos.push('Verdes sem serviço em outra escala (resto de versões antigas) devolvidos à cor do dia: ' + limpar.length + '.');
  if (!feitas && !Object.keys(desejo).length && !limpar.length) avisos.push('Nada a pintar. Militares nas três escalas (QG, CMT GD e Supervisor): ' + pares + '.');
  return { pintados: feitas, restaurados: voltou, orfaos: limpar.length, porEscala: dg, pares: pares, alvos: Object.keys(desejo).length };
}

/** limpa as marcas das versões antigas (VG_ESTADO e SP_E*): devolve a cor anterior e apaga os registros. Roda uma vez e some. */
function s3LimparAntigas_(avisos) {
  var props = PropertiesService.getDocumentProperties(), antigo = props.getProperty('VG_ESTADO'), temSP = props.getProperty('SP_E0') != null;
  if (!antigo && !temSP) return 0;
  var n = 0;
  function achar(id) { return ss_().getSheets().filter(function (x) { return String(x.getSheetId()) === String(id); })[0]; }
  if (antigo) {
    var est = {};
    try { est = JSON.parse(antigo); } catch (e) { est = {}; }
    Object.keys(est).forEach(function (k) {
      var e = typeof est[k] === 'string' ? { b: est[k], c: 'v' } : est[k], p = k.split('|'), sh = null;
      try {
        sh = p[0] === 'G' ? achar(p[1]) : abrirExt_(EXT.SGT).getSheets().filter(function (x) { return String(x.getSheetId()) === p[1]; })[0];
        if (!sh) return;
        var cel = (p[0] === 'G' ? envolverAba_(sh) : sh).getRange(Number(p[2]), Number(p[3]));
        if (String(cel.getBackground()).toLowerCase() === (e.c === 'r' ? '#ff0000' : '#00ff00')) { cel.setBackground(e.b || null); if (e.c === 'r') cel.setNote(e.n || ''); n++; }
      } catch (er) { avisos.push('Limpeza antiga: ' + er.message); }
    });
    props.deleteProperty('VG_ESTADO');
  }
  if (temSP) {
    var txt = '', i = 0, q;
    while ((q = props.getProperty('SP_E' + i)) != null) { txt += q; i++; }
    var es = {};
    try { es = JSON.parse(txt); } catch (e) { es = {}; }
    Object.keys(es).forEach(function (k) {
      var e = es[k], p = k.split(':');
      try {
        var sh = achar(p[0]);
        if (!sh) return;
        var cel = envolverAba_(sh).getRange(Number(p[1]), Number(p[2]));
        if (String(cel.getBackground()).toLowerCase() === String(e[3]).toLowerCase()) { cel.setBackground(e[0] || null); cel.setFontColor(e[1] || '#000000'); if (e[2] === 'r') cel.setNote(e[4] || ''); n++; }
      } catch (er) { avisos.push('Limpeza antiga: ' + er.message); }
    });
    for (var j = 0; j < i; j++) props.deleteProperty('SP_E' + j);
  }
  return n;
}
