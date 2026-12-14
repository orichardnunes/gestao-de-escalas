/**
 * MÓDULO BRIGADA 1.0 — Modulo_SincSupervisor.gs
 * Sincroniza as cores entre a escala CMT GD QG AD/1 (aba Grad) e a escala SUPERVISOR DE PRAIA IMBUHY (aba Cndt e Praia), para os militares que estão nas duas.
 * Só a cor muda (o número da célula nunca é alterado):
 *  - afastamento (férias, missão, licença, baixado, concurso, exame, fora da escala, apresentação) lançado em UMA das duas escalas: a mesma cor aparece na outra (nos dois sentidos);
 *  - verde (serviço em outra escala) em uma das duas: verde na outra;
 *  - "0" de serviço em uma das duas escalas: verde na outra; "0" nas duas no mesmo dia = vermelho com anotação nas duas.
 * O que o script pintou fica registrado (cor anterior); se a causa some, a cor anterior volta. Cor posta à mão (célula já na cor certa) nunca é mexida.
 * Depende de Codigo.gs, Modulo_Previa.gs e Modulo_VerdesGuarda.gs.
 */

var SP_MSG_ = 'Escalado em dois serviço no mesmo dia.';

function spLerEstado_() {
  var props = PropertiesService.getDocumentProperties(), txt = '', i = 0, p;
  while ((p = props.getProperty('SP_E' + i)) != null) { txt += p; i++; }
  try { return txt ? JSON.parse(txt) : {}; } catch (e) { return {}; }
}

function spGravarEstado_(est) {
  var props = PropertiesService.getDocumentProperties(), txt = JSON.stringify(est), i = 0;
  for (; i * 8000 < txt.length; i++) props.setProperty('SP_E' + i, txt.substr(i * 8000, 8000));
  while (props.getProperty('SP_E' + i) != null) { props.deleteProperty('SP_E' + i); i++; }
}

function sincronizarSupervisorPraia_() {
  var lock = LockService.getScriptLock(); /* não usa a trava do documento (trocas/solicitações) */
  if (!lock.tryLock(3000)) return { copiadas: 0, restauradas: 0, avisos: ['outra execução em andamento; tente de novo em instantes'] };
  try { return sincSupervisorPraia_(); } finally { lock.releaseLock(); }
}

function sincSupervisorPraia_() {
  var avisos = [], estado = spLerEstado_(), desejo = {}, folhas = {}, hoje = new Date(), lerOk = true, dg = { pares: 0, afast: 0, verde: 0, servico: 0, dois: 0 };
  var meses = [[hoje.getFullYear(), hoje.getMonth()], [hoje.getFullYear() + (hoje.getMonth() === 11 ? 1 : 0), (hoje.getMonth() + 1) % 12]];

  meses.forEach(function (ma) {
    var ano = ma[0], mes = ma[1], shG = ss_().getSheetByName(CFG.MESES[mes] + ' ' + CFG.TIPO_GRAD), shC = ss_().getSheetByName(CFG.MESES[mes] + ' ' + CFG.TIPO_CNDT);
    if (!shG || !shC) return;
    var A, C;
    try {
      A = carregarAbaPrevia_({ abas: {} }, new Date(ano, mes, 1), CFG.TIPO_GRAD);
      C = carregarAbaPrevia_({ abas: {} }, new Date(ano, mes, 1), CFG.TIPO_CNDT);
    } catch (e) { avisos.push(shG.getName() + ': ' + e.message); lerOk = false; return; }
    if (!A || !C) return;
    var Bs = null, Bd = null;
    A.blocos.forEach(function (B) { if (!Bs && semAcento_(B.titulo).replace(/\s+/g, ' ').trim().indexOf('CMT GD QG') === 0) Bs = B; });
    C.blocos.forEach(function (B) { if (!Bd && /IMB[UH]/.test(semAcento_(B.titulo))) Bd = B; });
    if (!Bs || !Bd) { avisos.push(CFG.MESES[mes] + ': não achei os blocos "CMT GD QG AD/1" (Grad) e "Supervisor de Praia Imbuhy" (Cndt e Praia).'); return; }
    folhas[shG.getSheetId()] = A; folhas[shC.getSheetId()] = C;
    var linD = {};
    Bd.rows.forEach(function (R) { linD[nkVG_(R.nome)] = R; });

    function afast(M, r, c) {
      var bg = String(M.bgs[r][c]).toLowerCase();
      return ehAfastLegenda_(M, r, c) || (M.leg.apres && bg === String(M.leg.apres.bg).toLowerCase());
    }
    function verde(M, r, c) { return String(M.bgs[r][c]).toLowerCase() === String(M.leg.outra.bg).toLowerCase(); }
    function zero(M, r, c) { return num_(M.vals[r][c]) === 0 && !verde(M, r, c) && !afast(M, r, c); }
    function quer(M, sh, r, c, tipo, bg, fg) { desejo[sh.getSheetId() + ':' + (r + 1) + ':' + (c + 1)] = { M: M, sh: sh, r: r, c: c, tipo: tipo, bg: bg, fg: fg }; }

    function propria(M, sh, r, c) { /* afastamento ou verde que NÃO foi pintado por esta rotina */
      var e = estado[sh.getSheetId() + ':' + (r + 1) + ':' + (c + 1)];
      if (e && String(M.bgs[r][c]).toLowerCase() === e[3]) return false;
      return afast(M, r, c) || verde(M, r, c);
    }
    function livre(M, sh, r, c) { return !propria(M, sh, r, c) && num_(M.vals[r][c]) !== 0; }
    function copia(Mo, Md, shd, ro, rd, c) { /* copia a marca da origem (Mo) para a célula de destino (Md) */
      if (afast(Mo, ro, c)) { dg.afast++; quer(Md, shd, rd, c, 'c', String(Mo.bgs[ro][c]).toLowerCase(), String(Mo.fgs[ro][c]).toLowerCase()); }
      else { dg.verde++; quer(Md, shd, rd, c, 'v', String(Md.leg.outra.bg).toLowerCase(), String(Md.leg.outra.fg).toLowerCase()); }
    }

    Bs.rows.forEach(function (Rs) {
      var Rd = linD[nkVG_(Rs.nome)];
      if (!Rd) return;
      dg.pares++;
      for (var d = 1; d <= A.nDias; d++) {
        var c = colDia_(d), zs = zero(A, Rs.r, c), zd = zero(C, Rd.r, c);
        if (zs && zd) { dg.dois++; quer(A, shG, Rs.r, c, 'r', '#ff0000'); quer(C, shC, Rd.r, c, 'r', '#ff0000'); continue; }
        if (zs) { dg.servico++; quer(C, shC, Rd.r, c, 'v', String(C.leg.outra.bg).toLowerCase(), String(C.leg.outra.fg).toLowerCase()); continue; }
        if (zd) { dg.servico++; quer(A, shG, Rs.r, c, 'v', String(A.leg.outra.bg).toLowerCase(), String(A.leg.outra.fg).toLowerCase()); continue; }
        /* marcas de verdade (postas à mão): o que o próprio script pintou não conta como marca, senão voltaria para a origem */
        var mA = propria(A, shG, Rs.r, c), mC = propria(C, shC, Rd.r, c);
        if (mA && !mC && livre(C, shC, Rd.r, c)) copia(A, C, shC, Rs.r, Rd.r, c); /* CMT GD QG -> Supervisor */
        else if (mC && !mA && livre(A, shG, Rs.r, c)) copia(C, A, shG, Rd.r, Rs.r, c); /* Supervisor -> CMT GD QG */
      }
    });
  });

  var feitas = 0, voltou = 0, novo = {}, grupos = {}, notas = [];
  function a1(r, c) { return colLetra_(c) + (r + 1); }
  function marca(M, sh, r, c, bg, fg) { var k = bg + '|' + fg + '|' + sh.getSheetId(); (grupos[k] = grupos[k] || { sh: sh, bg: bg, fg: fg, l: [] }).l.push(a1(r, c)); }

  /* 1) o que foi pintado antes e já não é devido: volta a cor anterior (se a célula ainda está como pintamos) */
  Object.keys(estado).forEach(function (k) {
    var e = estado[k], p = k.split(':'), M = folhas[p[0]];
    if (desejo[k] || !lerOk || !M) { novo[k] = e; return; }
    var r = Number(p[1]) - 1, c = Number(p[2]) - 1;
    if (String(M.bgs[r][c]).toLowerCase() === e[3]) {
      marca(M, M.sh, r, c, e[0], e[1] || '#000000');
      if (e[2] === 'r') notas.push([M.sh, r, c, e[4] || '']);
      voltou++;
    }
  });
  /* 2) o que deve ser pintado */
  Object.keys(desejo).forEach(function (k) {
    var x = desejo[k], M = x.M, atual = String(M.bgs[x.r][x.c]).toLowerCase(), ant = estado[k];
    if (ant) {
      if (atual === x.bg && ant[2] === x.tipo) { novo[k] = ant; return; }
      if (atual !== ant[3] && atual !== x.bg) return; /* alguém mudou à mão: respeita */
    } else if (atual === x.bg) return; /* já está assim (posto à mão) */
    var reg = ant ? [ant[0], ant[1], x.tipo, x.bg, ant[4]] : [atual, String(M.fgs[x.r][x.c]).toLowerCase(), x.tipo, x.bg];
    if (x.tipo === 'r' && !ant) reg[4] = M.notas && M.notas[x.r] ? M.notas[x.r][x.c] : '';
    if (ant && ant[2] === 'r' && x.tipo !== 'r') notas.push([M.sh, x.r, x.c, ant[4] || '']);
    if (x.tipo === 'r') notas.push([M.sh, x.r, x.c, SP_MSG_]);
    novo[k] = reg;
    marca(M, M.sh, x.r, x.c, x.bg, x.tipo === 'c' ? (x.fg || '#000000') : (x.tipo === 'r' ? '#000000' : (x.fg || '#000000')));
    feitas++;
  });
  Object.keys(grupos).forEach(function (k) {
    var g = grupos[k];
    try { var rl = envolverAba_(g.sh).getRangeList(g.l); rl.setBackground(g.bg); rl.setFontColor(g.fg); } catch (er) { avisos.push(g.sh.getName() + ': ' + er.message); }
  });
  notas.forEach(function (n) { try { envolverAba_(n[0]).getRange(n[1] + 1, n[2] + 1).setNote(n[3] || ''); } catch (er) { avisos.push('Anotação: ' + er.message); } });
  spGravarEstado_(novo);
  if (!feitas && !Object.keys(desejo).length) avisos.push('Nada a sincronizar. Pares de militares nas duas escalas: ' + dg.pares + '.');
  return { copiadas: feitas, restauradas: voltou, avisos: avisos, diag: dg };
}

/** menu: roda agora e mostra o resultado */
function mnuSincronizarSupervisor() {
  var ui = SpreadsheetApp.getUi();
  try {
    var r = sincronizarSupervisorPraia_();
    ui.alert('Cores: CMT GD QG ↔ Supervisor de Praia (Imbuhy)',
      r.copiadas + ' célula(s) pintada(s), ' + r.restauradas + ' restaurada(s).' + (r.diag ? '\n\nMilitares nas duas escalas: ' + r.diag.pares + ' · afastamentos copiados: ' + r.diag.afast + ' · verdes copiados: ' + r.diag.verde + ' · serviços marcados: ' + r.diag.servico + ' · dois serviços no dia: ' + r.diag.dois : '') +
      (r.avisos.length ? '\n\nAvisos:\n- ' + r.avisos.join('\n- ') : ''), ui.ButtonSet.OK);
  } catch (e) { ui.alert('Cores: CMT GD QG ↔ Supervisor', 'ERRO: ' + e.message, ui.ButtonSet.OK); }
}
