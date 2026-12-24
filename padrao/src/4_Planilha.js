/**
 * GESTÃO DE ESCALAS (padrão por catálogo) — ligação com a planilha: menus, leitura e gravação.
 */
var ABAS_CFG_ = ['Geral', 'Escalas', 'Ligações', 'Prévia (linhas)', 'Cores', 'Feriados', 'Trocas', 'Ajustes', 'Fontes'];
var IDS_FONTES_ = { '@ESCALA': '', '@SGT': '', '@ATEND': '', '@MOT': '' }; /* os IDs ficam só na aba Fontes da planilha, nunca no código */

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Gestão de Escalas')
    .addItem('🏠 Painel', 'mnuPainel').addItem('🔃 Atualizar tudo', 'mnuAtualizar').addSeparator()
    .addItem('🗓️ Criar mês', 'mnuCriarMes').addItem('🆕 Criar prévia semanal', 'mnuCriarPrevia').addItem('➕ Sugerir escala', 'mnuSugerir').addSeparator()
    .addItem('✅ Validar', 'mnuValidar').addItem('📥 Importar mês das planilhas antigas', 'mnuImportar').addSeparator()
    .addItem('⚙️ Instalar / reparar abas e gatilhos', 'mnuInstalar').addToUi();
}

/* ---------- acesso à planilha */
function pl_() { return SpreadsheetApp.getActiveSpreadsheet(); }
function lerGrade_(sh) {
  var lr = sh.getLastRow(), rg = sh.getRange(1, 1, Math.max(lr, 1), Math.max(sh.getLastColumn(), COL.TOTAL));
  return { vals: rg.getValues(), bgs: rg.getBackgrounds(), fgs: rg.getFontColors(), notas: rg.getNotes() };
}
function carregarConfig_() {
  var tabs = {}, am = [], cfg;
  ABAS_CFG_.forEach(function (n) { var sh = pl_().getSheetByName(n); if (sh && sh.getLastRow() > 0) tabs[n] = sh.getDataRange().getValues(); });
  if (!tabs.Escalas || !tabs.Cores) throw new Error('Faltam as abas de configuração. Use "Instalar / reparar abas e gatilhos".');
  function cores(nome, titulo) {
    var j = tabs[nome][0].map(norm_).indexOf(titulo), n = tabs[nome].length - 1; if (j < 0 || n < 1) return [];
    var rg = pl_().getSheetByName(nome).getRange(2, j + 1, n, 1), b = rg.getBackgrounds(), f = rg.getFontColors();
    return b.map(function (x, i) { return { bg: x[0], fg: f[i][0] }; });
  }
  am = cores('Cores', 'AMOSTRA');
  cfg = lerConfig_(tabs, am);
  if (tabs['Prévia (linhas)']) { var a = cores('Prévia (linhas)', 'ROTULO'), b = cores('Prévia (linhas)', 'TEXTO SEM MILITAR'); cfg.linhas.forEach(function (l) { l.corR = a[l.lin - 2]; l.corT = b[l.lin - 2]; }); }
  cfg.fontes = objetos_(tabs.Fontes || []);
  return cfg;
}
function abasMes_() { return pl_().getSheets().filter(function (s) { return lerNomeMes_(s.getName()); }); }
function lerMeses_(cfg, desde) {
  var out = {}; abasMes_().forEach(function (sh) { var m = lerNomeMes_(sh.getName()); if (desde && m.ano * 12 + m.mes < desde.getFullYear() * 12 + desde.getMonth()) return; out[sh.getName()] = lerMes_(cfg, sh.getName(), lerGrade_(sh)); });
  return out;
}
/** grava células soltas agrupadas por valor (poucas chamadas) */
function gravarGrupos_(sh, itens, campo, metodo) {
  var g = {}; itens.forEach(function (x) { (g[x[campo]] = g[x[campo]] || []).push(letra_(x.c) + (x.r + 1)); });
  Object.keys(g).forEach(function (k) { for (var i = 0; i < g[k].length; i += 300) sh.getRangeList(g[k].slice(i, i + 300))[metodo](k); });
}
function lerEstado_() { var sh = pl_().getSheetByName('_Estado'), o = {}; if (sh && sh.getLastRow() > 0) sh.getRange(1, 1, sh.getLastRow(), 2).getValues().forEach(function (r) { if (r[0]) o[r[0]] = JSON.parse(r[1]); }); return o; }
function gravarEstado_(o) {
  var sh = pl_().getSheetByName('_Estado') || pl_().insertSheet('_Estado'), k = Object.keys(o); sh.hideSheet(); sh.clearContents();
  if (k.length) { if (sh.getMaxRows() < k.length) sh.insertRowsAfter(sh.getMaxRows(), k.length - sh.getMaxRows()); sh.getRange(1, 1, k.length, 2).setValues(k.map(function (x) { return [x, JSON.stringify(o[x])]; })); }
}

/* ---------- instalação */
function instalar_() {
  ABAS_CFG_.forEach(function (n) {
    if (pl_().getSheetByName(n)) return; /* nunca sobrescreve o que já existe */
    var d = PADRAO_[n], larg = n === 'Cores' ? 5 : d[0].length, v = d.map(function (r) { return r.slice(0, larg); }), sh = pl_().insertSheet(n);
    if (n === 'Feriados') v = v.map(function (r, i) { return i ? [dataDe_(r[0]), r[1], r[2]] : r; });
    if (n === 'Fontes') v = v.map(function (r) { return r.map(function (c) { return IDS_FONTES_[c] || c; }); });
    sh.getRange(1, 1, v.length, larg).setValues(v).setFontFamily('Calibri').setFontSize(11);
    sh.getRange(1, 1, 1, larg).setBackground('#434343').setFontColor('#ffffff').setFontWeight('bold');
    sh.setFrozenRows(1);
    for (var c = 1; c <= larg; c++) sh.setColumnWidth(c, Math.min(420, 30 + 8 * Math.max.apply(null, v.map(function (r) { return String(r[c - 1] instanceof Date ? '00/00/0000' : r[c - 1]).length; }))));
    if (n === 'Feriados' || n === 'Trocas' || n === 'Ajustes') sh.getRange(2, 1, 300, 1).setNumberFormat('dd/mm/yyyy');
    if (n === 'Cores') sh.getRange(2, 3, d.length - 1, 1).setBackgrounds(d.slice(1).map(function (r) { return [r[5]]; })).setFontColors(d.slice(1).map(function (r) { return [r[6]]; })).setHorizontalAlignment('center');
    if (n === 'Prévia (linhas)') pintarLinhasPrevia_(sh, v);
  });
}
function pintarLinhasPrevia_(sh, v) { /* a cor do RÓTULO e do TEXTO nesta aba é a cor usada na prévia */
  var barra = { 'SV EXTERNOS': ['#ff9900', '#000000'], 'SV UNIDADE': ['#1155cc', '#ffffff'], 'SV SUBUNIDADES': ['#1155cc', '#ffffff'], 'QG AD/1': ['#666666', '#ffffff'], POMN: ['#38761d', '#ffffff'] };
  function su(t) { return /^BIA C/.test(t) ? ['#ffff00', '#000000'] : /^1ª BO/.test(t) ? ['#ff0000', '#ffffff'] : /^DMSF/.test(t) ? ['#666666', '#ffffff'] : null; }
  var a = [], b = [], c = [], e = [];
  v.slice(1).forEach(function (r) { var x = r[1] === 'TITULO' ? barra[r[3]] || ['#434343', '#ffffff'] : su(r[3]) && r[1] !== 'TITULO' ? su(r[3]) : ['#eeeeee', '#000000'], y = r[1] === 'TITULO' ? x : su(r[9]) || ['#ffffff', '#000000']; a.push([x[0]]); b.push([x[1]]); c.push([y[0]]); e.push([y[1]]); });
  sh.getRange(2, 4, a.length, 1).setBackgrounds(a).setFontColors(b); sh.getRange(2, 10, a.length, 1).setBackgrounds(c).setFontColors(e);
}
function gatilhos_() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (/^(aoMudar|aoRelogio)$/.test(t.getHandlerFunction())) ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('aoMudar').forSpreadsheet(pl_()).onChange().create();
  ScriptApp.newTrigger('aoRelogio').timeBased().everyMinutes(10).create();
}

/* ---------- aba mensal */
function gravarMes_(X) {
  if (pl_().getSheetByName(X.nome)) throw new Error('A aba "' + X.nome + '" já existe. Renomeie ou apague a aba antes.');
  var sh = pl_().insertSheet(X.nome), G = X.G, n = G.vals.length;
  if (sh.getMaxRows() < n) sh.insertRowsAfter(sh.getMaxRows(), n - sh.getMaxRows());
  if (sh.getMaxColumns() < COL.TOTAL) sh.insertColumnsAfter(sh.getMaxColumns(), COL.TOTAL - sh.getMaxColumns());
  sh.getRange(1, 1, n, COL.TOTAL).setValues(G.vals).setBackgrounds(G.bgs).setFontColors(G.fgs).setNotes(G.notas).setFontFamily('Calibri').setFontSize(11);
  sh.getRange(1, COL.D1 + 1, n, 31).setHorizontalAlignment('center'); sh.getRange(1, COL.P + 1, n, 2).setHorizontalAlignment('center').setFontColor('#999999');
  sh.getRange(1, COL.SIT + 1).setFontWeight('bold').setFontSize(14);
  G.vals.forEach(function (r, i) {
    if (r[1] === 'CAB') { sh.getRange(i + 1, 1, 2, COL.TOTAL).setFontWeight('bold'); sh.getRange(i + 1, COL.P + 1, 1, 2).setFontColor('#ffffff'); }
    if (r[1] === 'VAGAS') sh.getRange(i + 1, 1, 1, COL.TOTAL).setFontWeight('bold');
    if (r[1] === 'EFET') sh.getRange(i + 1, 1, 1, COL.TOTAL).setFontSize(9).setFontColor('#434343');
  });
  var ini = -1; G.vals.forEach(function (r, i) { if (r[1] === 'CAB') ini = i; if (r[1] === 'EFET') sh.getRange(ini + 1, COL.SIT + 1, i - ini + 1, COL.TOTAL - 2).setBorder(true, true, true, true, true, true, '#b7b7b7', SpreadsheetApp.BorderStyle.SOLID); });
  [60, 60, 40, 40, 32, 50, 245, 30, 30].forEach(function (w, i) { sh.setColumnWidth(i + 1, w); }); sh.setColumnWidths(COL.D1 + 1, 31, 34);
  sh.hideColumns(1, 2); sh.setFrozenColumns(COL.MIL + 1); sh.setFrozenRows(2); sh.setHiddenGridlines(true);
  return sh;
}
/** códigos nas linhas inseridas à mão, cores das Ligações, folgas que faltam e efetivo. Só escreve o que mudou */
function atualizarMes_(cfg, sh, estado, M, tudo) {
  M = M || lerMes_(cfg, sh.getName(), lerGrade_(sh));
  var conserto = M.erros.filter(function (e) { return e.tipo === 'SEM_CODIGO'; });
  if (conserto.length) { conserto.forEach(function (e) { sh.getRange(e.lin, 1, 1, 2).setValues([[e.cod, 'MIL']]); }); M = lerMes_(cfg, sh.getName(), lerGrade_(sh)); }
  var S = sincronizar_(cfg, M, estado), G = M.G;
  gravarGrupos_(sh, S.mudancas, 'bg', 'setBackground'); gravarGrupos_(sh, S.mudancas, 'fg', 'setFontColor');
  S.mudancas.forEach(function (x) { if ((G.notas[x.r][x.c] || '') !== x.nota) sh.getRange(x.r + 1, x.c + 1).setNote(x.nota); G.bgs[x.r][x.c] = x.bg; G.fgs[x.r][x.c] = x.fg; G.notas[x.r][x.c] = x.nota; });
  var fs = formulasMes_(cfg, M, !tudo, tudo === 'importar'), ef = {}, atuais = sh.getRange(1, 1, G.vals.length, COL.TOTAL).getFormulas(), n = 0;
  function lim(s) { return String(s).replace(/,/g, ';').replace(/\s/g, ''); }
  if (tudo) { /* mês recém-criado: grava os dias de uma vez */
    var V = G.vals.map(function (r) { return r.slice(COL.D1); }); fs.forEach(function (x) { V[x.r][x.c - COL.D1] = x.f; }); sh.getRange(1, COL.D1 + 1, V.length, 31).setValues(V);
  } else fs.forEach(function (x) { if (lim(atuais[x.r][x.c] || G.vals[x.r][x.c]) !== lim(x.f)) { sh.getRange(x.r + 1, x.c + 1).setValue(x.f); n++; } });
  return { M: M, estado: S.estado, n: S.n, formulas: n, consertadas: conserto.length };
}

/* ---------- prévia */
function nomePrevia_(ini) { var f = new Date(ini.getFullYear(), ini.getMonth(), ini.getDate() + 6), a = MESES_[ini.getMonth()], b = MESES_[f.getMonth()]; return 'Prévia ' + ini.getDate() + (a === b ? '' : ' ' + a) + ' - ' + f.getDate() + ' ' + b; }
function criarPrevia_(cfg, ini, meses) { var nome = nomePrevia_(ini), sh = pl_().getSheetByName(nome) || pl_().insertSheet(nome); sh.getRange(2, 3).setValue(ini); desenharPrevia_(cfg, sh, ini, meses, true); return sh; }
function desenharPrevia_(cfg, sh, ini, meses, formato) {
  var ds = []; for (var i = 0; i < 7; i++) ds.push(new Date(ini.getFullYear(), ini.getMonth(), ini.getDate() + i));
  var dias = ['DOMINGO', 'SEGUNDA-FEIRA', 'TERÇA-FEIRA', 'QUARTA-FEIRA', 'QUINTA-FEIRA', 'SEXTA-FEIRA', 'SÁBADO'], g = cfg.geral;
  var L = montarPrevia_(cfg, meses, ds), vm = ds.map(function (d) { return vermelho_(cfg, d); }), V = [], B = [], F = [], cab = function (f) { return ds.map(function (d, i) { return vm[i] ? f[1] : f[0]; }); };
  V.push(['', '', txt_(g.TITULODAPREVIA), '', '', '', '', '', '']); V.push(['', ''].concat(ds)); V.push(['', ''].concat(ds.map(function (d) { return dias[d.getDay()]; })));
  V.push(['', ''].concat(cab([txt_(g.PARADAPRETA), txt_(g.PARADAVERMELHA)])));
  B.push(new Array(9).fill('#cccccc')); F.push(new Array(9).fill('#000000')); for (i = 0; i < 3; i++) { B.push(['#cccccc', '#cccccc'].concat(cab(['#cccccc', '#cc0000']))); F.push(['#000000', '#000000'].concat(cab(['#000000', '#ffffff']))); }
  L.forEach(function (x) {
    var l = x.linha, cr = l.corR || { bg: '#eeeeee', fg: '#000000' }, ct = l.corT || { bg: '#ffffff', fg: '#000000' };
    V.push([l.tipo === 'TITULO' ? l.rotulo : l.grupo, l.tipo === 'TITULO' ? '' : l.rotulo].concat(x.cel.map(function (c) { return c.t; })));
    B.push([l.tipo === 'TITULO' ? cr.bg : '#cccccc', cr.bg].concat(x.cel.map(function (c, i) { var base = vm[i] ? '#f4cccc' : '#ffffff'; return c.tipo === 'titulo' ? cr.bg : c.tipo === 'pendente' ? '#cc0000' : c.tipo === 'texto' && hex_(ct.bg) !== '#ffffff' ? ct.bg : base; })));
    F.push([l.tipo === 'TITULO' ? cr.fg : '#000000', cr.fg].concat(x.cel.map(function (c) { return c.tipo === 'titulo' ? cr.fg : c.tipo === 'pendente' ? '#ffff00' : c.tipo === 'texto' ? ct.fg : '#000000'; })));
  });
  V.push(['', '', '* Troca de serviço.   ** Troca após publicação em BI.   *** Puxado para serviço.   (Ref) Escalado a partir de outra escala.', '', '', '', '', '', '']); B.push(new Array(9).fill('#ffffff')); F.push(new Array(9).fill('#666666'));
  if (sh.getMaxRows() < V.length) sh.insertRowsAfter(sh.getMaxRows(), V.length - sh.getMaxRows());
  if (!formato) { /* atualização: só grava se algo mudou (evita piscar e gastar cota) */
    var antes = sh.getRange(1, 1, V.length, 9), a0 = JSON.stringify([antes.getDisplayValues().slice(4), antes.getBackgrounds()]), a1 = JSON.stringify([V.slice(4).map(function (r) { return r.map(String); }), B]);
    if (a0 === a1) return false;
  }
  var rg = sh.getRange(1, 1, V.length, 9); rg.setValues(V).setBackgrounds(B).setFontColors(F);
  if (formato) {
    rg.setFontFamily('Calibri').setFontSize(11).setHorizontalAlignment('center').setBorder(true, true, true, true, true, true, '#000000', SpreadsheetApp.BorderStyle.SOLID);
    sh.getRange(2, 3, 1, 7).setNumberFormat('d'); sh.getRange(1, 1, 4, 9).setFontWeight('bold'); sh.getRange(5, 1, L.length, 2).setFontWeight('bold').setWrap(true); sh.getRange(1, 3, 1, 7).merge(); sh.getRange(V.length, 3, 1, 7).merge();
    var ini0 = 0; for (i = 1; i <= L.length; i++) { /* grupos iguais seguidos viram uma célula só */
      var g0 = L[ini0].linha, g1 = i < L.length ? L[i].linha : null; if (g1 && g1.grupo && g1.tipo !== 'TITULO' && g1.grupo === g0.grupo) continue;
      if (g0.grupo && i - ini0 > 1) sh.getRange(5 + ini0, 1, i - ini0, 1).mergeVertically().setVerticalAlignment('middle');
      ini0 = i;
    }
    sh.setColumnWidth(1, 125); sh.setColumnWidth(2, 290); sh.setColumnWidths(3, 7, 195); sh.setFrozenRows(4); sh.setFrozenColumns(2); sh.setHiddenGridlines(true);
  }
  return true;
}
function inicioPrevia_(sh) { return /^Prévia \d/.test(sh.getName()) ? dataDe_(sh.getRange(2, 3).getValue()) : null; }

/* ---------- atualização geral */
function atualizarTudo_(espera) {
  var lock = LockService.getScriptLock(); if (!lock.tryLock(espera || 1000)) return null;
  try {
    var cfg = carregarConfig_(), hoje = new Date(), ini = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1), est = lerEstado_(), e0 = JSON.stringify(est), meses = {}, r = { pintadas: 0, restauradas: 0, formulas: 0, consertadas: 0, previas: 0 };
    abasMes_().forEach(function (sh) {
      var m = lerNomeMes_(sh.getName()); if (m.ano * 12 + m.mes < ini.getFullYear() * 12 + ini.getMonth()) return; /* meses antigos ficam como estão */
      var x = atualizarMes_(cfg, sh, est); est = x.estado; meses[sh.getName()] = x.M; r.pintadas += x.n.pintadas; r.restauradas += x.n.restauradas; r.formulas += x.formulas; r.consertadas += x.consertadas;
    });
    if (JSON.stringify(est) !== e0) gravarEstado_(est);
    pl_().getSheets().forEach(function (sh) { var d = inicioPrevia_(sh); if (d && d.getTime() > hoje.getTime() - 8 * 864e5 && desenharPrevia_(cfg, sh, d, meses, false)) r.previas++; });
    r.erros = cfg.erros; return r;
  } finally { lock.releaseLock(); }
}
/** gravação feita por script não dispara onChange. Edição que chega durante uma atualização fica marcada e gera outra logo em seguida */
function aoMudar() {
  var c = CacheService.getScriptCache(), l = LockService.getDocumentLock(), i = 0;
  c.put('sujo', '1', 300); if (!l.tryLock(100)) return;
  try { while (c.get('sujo') && i++ < 6) { c.remove('sujo'); Utilities.sleep(1200); atualizarTudo_(20000); } } finally { l.releaseLock(); }
}
function aoRelogio() { atualizarTudo_(5000); }

/* ---------- menus */
function comErro_(titulo, f) { var ui = SpreadsheetApp.getUi(); try { var m = f(ui); if (m) ui.alert(titulo, m, ui.ButtonSet.OK); } catch (e) { ui.alert(titulo, 'Não foi possível concluir: ' + e.message, ui.ButtonSet.OK); } }
function pedir_(ui, t, p) { var r = ui.prompt(t, p, ui.ButtonSet.OK_CANCEL); return r.getSelectedButton() === ui.Button.OK ? txt_(r.getResponseText()) : null; }
function mesPedido_(s) { var m = /^(\d{1,2})\/(\d{4})$/.exec(s || ''); if (!m || +m[1] < 1 || +m[1] > 12) throw new Error('escreva o mês como MM/AAAA (ex.: 02/2027).'); return { mes: +m[1] - 1, ano: +m[2] }; }
function mnuInstalar() { comErro_('Instalação', function () { instalar_(); gatilhos_(); return 'Abas de configuração e gatilhos prontos. As abas que já existiam não foram alteradas.'; }); }
function mnuAtualizar() { comErro_('Atualizar tudo', function () { var r = atualizarTudo_(30000); if (!r) return 'Já há uma atualização em andamento. Tente de novo em instantes.'; return 'Cores aplicadas: ' + r.pintadas + ' · restauradas: ' + r.restauradas + '\nFolgas e efetivos refeitos: ' + r.formulas + '\nLinhas novas reconhecidas: ' + r.consertadas + '\nPrévias alteradas: ' + r.previas + (r.erros.length ? '\n\nConfiguração:\n- ' + r.erros.join('\n- ') : ''); }); }
function mnuCriarMes() {
  comErro_('Criar mês', function (ui) {
    var s = pedir_(ui, 'Criar mês', 'Mês a criar (MM/AAAA):'); if (s == null) return; var a = mesPedido_(s), cfg = carregarConfig_(), ant = new Date(a.ano, a.mes - 1, 1), sh = pl_().getSheetByName(nomeMes_(ant.getFullYear(), ant.getMonth()));
    var gente = sh ? genteDoMes_(cfg, lerMes_(cfg, sh.getName(), lerGrade_(sh))) : {}, X = gerarMes_(cfg, a.ano, a.mes, gente, null), novo = gravarMes_(X), r = atualizarMes_(cfg, novo, lerEstado_(), null, true); gravarEstado_(r.estado);
    return 'Aba "' + X.nome + '" criada' + (sh ? ' com os militares e as folgas de "' + sh.getName() + '".' : ' sem militares (não há aba do mês anterior).') + '\nConfira a linha VAGAS das escalas com dias marcados (QG, Imbuhy) e lance os afastamentos.';
  });
}
function mnuCriarPrevia() {
  comErro_('Criar prévia semanal', function (ui) { var s = pedir_(ui, 'Criar prévia semanal', 'Primeiro dia (DD/MM/AAAA):'); if (s == null) return; var d = dataDe_(s); if (!d) throw new Error('data inválida.'); var cfg = carregarConfig_(), sh = criarPrevia_(cfg, d, lerMeses_(cfg, d)); pl_().setActiveSheet(sh); });
}
function mnuSugerir() {
  comErro_('Sugerir escala', function (ui) {
    var sh = pl_().getActiveSheet(); if (!lerNomeMes_(sh.getName())) throw new Error('abra a aba do mês antes.');
    var cfg = carregarConfig_(), M = lerMes_(cfg, sh.getName(), lerGrade_(sh)), at = norm_(sh.getRange(sh.getActiveCell().getRow(), 1).getValue()), s = pedir_(ui, 'Sugerir escala', 'CÓDIGO dia inicial-dia final (ex.: ' + (at || 'CMT_GD') + ' 10-20):'); if (s == null) return;
    var m = /^(\S+)\s+(\d+)\s*[-a]\s*(\d+)$/i.exec(s); if (!m) throw new Error('escreva como no exemplo.');
    var cod = norm_(m[1]), r = sugerir_(cfg, M, cod, Math.max(1, +m[2]), Math.min(M.nDias, +m[3]));
    if (!r.itens.length) return 'Nada a escalar.' + (r.avisos.length ? '\n- ' + r.avisos.join('\n- ') : '');
    var ok = ui.alert('Sugestão para ' + cod, r.itens.map(function (x) { return 'Dia ' + x.d + ': ' + x.nome + ' (folga ' + x.folga + ')'; }).join('\n') + (r.avisos.length ? '\n\n- ' + r.avisos.join('\n- ') : '') + '\n\nGravar?', ui.ButtonSet.YES_NO); if (ok !== ui.Button.YES) return;
    gravarSugestao_(cfg, sh, r.itens); atualizarTudo_(30000); return r.itens.length + ' serviço(s) gravado(s).';
  });
}
function gravarSugestao_(cfg, sh, itens) { var c = corTipo_(cfg, 'SERVICO'); itens.forEach(function (x) { sh.getRange(x.r + 1, COL.D1 + x.d).setValue(0).setBackground(c.bg).setFontColor(c.fg); }); }
function mnuValidar() {
  comErro_('Validação', function () {
    var cfg = carregarConfig_(), h = new Date(), v = validar_(cfg, lerMeses_(cfg, new Date(h.getFullYear(), h.getMonth(), 1))); gravarValidacao_(v);
    var e = v.filter(function (x) { return x.nivel === 'ERRO'; }).length; return v.length ? e + ' erro(s) e ' + (v.length - e) + ' aviso(s). Veja a aba "Validação".' : 'Tudo no padrão.';
  });
}
function gravarValidacao_(v) { var sh = pl_().getSheetByName('Validação') || pl_().insertSheet('Validação'); sh.clearContents(); var t = [['NÍVEL', 'ONDE', 'O QUE CORRIGIR']].concat(v.map(function (x) { return [x.nivel, x.onde, x.msg]; })); if (sh.getMaxRows() < t.length) sh.insertRowsAfter(sh.getMaxRows(), t.length - sh.getMaxRows()); sh.getRange(1, 1, t.length, 3).setValues(t); sh.getRange(1, 1, 1, 3).setFontWeight('bold').setBackground('#434343').setFontColor('#ffffff'); sh.setColumnWidth(2, 130); sh.setColumnWidth(3, 760); sh.setFrozenRows(1); }

/* ---------- importação dos quadros antigos (só lê os arquivos de origem) */
function mnuImportar() {
  comErro_('Importar mês', function (ui) {
    var s = pedir_(ui, 'Importar mês das planilhas antigas', 'Mês a importar (MM/AAAA). As planilhas antigas só são lidas.'); if (s == null) return; var a = mesPedido_(s), r = importarMes_(carregarConfig_(), a.ano, a.mes);
    return 'Aba "' + r.nome + '" criada com ' + r.escalas + ' escala(s).' + (r.avisos.length ? '\n\nAvisos:\n- ' + r.avisos.join('\n- ') : '');
  });
}
function importarMes_(cfg, ano, mes) {
  var nome = nomeMes_(ano, mes), gente = {}, vagas = {}, avisos = [], cache = {}, CHEIO = ['JANEIRO', 'FEVEREIRO', 'MARÇO', 'ABRIL', 'MAIO', 'JUNHO', 'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO'];
  if (pl_().getSheetByName(nome)) throw new Error('a aba "' + nome + '" já existe.');
  cfg.fontes.forEach(function (f) {
    var cod = norm_(f.ESCALA), id = txt_(f.PLANILHAID), aba = txt_(f.ABA).replace('{Mmm}', MESES_[mes]).replace('{MES}', CHEIO[mes]).replace('{AAAA}', ano).replace('{AA}', String(ano).slice(-2)), k = id + '|' + aba; if (!cfg.porCod[cod]) return;
    if (!/^[\w-]{25,}$/.test(id)) { avisos.push(cod + ': falta o ID da planilha na aba Fontes.'); return; }
    try { if (!(k in cache)) { var sh = SpreadsheetApp.openById(id).getSheets().filter(function (x) { return norm_(x.getName()) === norm_(aba); })[0]; cache[k] = sh ? lerGrade_(sh) : null; } } catch (e) { cache[k] = null; avisos.push(cod + ': sem acesso à planilha (' + e.message + ').'); return; }
    if (!cache[k]) { avisos.push(cod + ': a aba "' + aba + '" não existe na planilha de origem.'); return; }
    var r = importarQuadro_(cfg, cache[k], { escala: cod, titulo: f.TITULODOQUADRO, colSu: f.COLSU, colGrad: f.COLGRAD, colNome: f.COLNOME, corServico: f.CORDESERVICO }, ano, mes); avisos = avisos.concat(r.avisos);
    if (r.gente) gente[cod] = r.gente; if (r.vagas) vagas[cod] = r.vagas;
  });
  if (!Object.keys(gente).length) throw new Error('nenhum quadro foi lido. ' + avisos.join(' '));
  var X = gerarMes_(cfg, ano, mes, gente, vagas), M = lerMes_(cfg, X.nome, X.G); adotarVerdes_(cfg, M);
  var sh2 = gravarMes_(X), r2 = atualizarMes_(cfg, sh2, lerEstado_(), null, 'importar'); gravarEstado_(r2.estado);
  return { nome: nome, escalas: Object.keys(gente).length, avisos: avisos };
}

/* ---------- painel (na planilha e como página web, só consulta) */
function mnuPainel() { SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutputFromFile('Painel').setWidth(860).setHeight(640), 'Gestão de Escalas'); }
function doGet() { return HtmlService.createHtmlOutputFromFile('Painel').setTitle('Gestão de Escalas').addMetaTag('viewport', 'width=device-width, initial-scale=1'); }
function apiSemana(iso) {
  var cfg = carregarConfig_(), d = dataDe_(iso) || new Date(), ds = []; for (var i = 0; i < 7; i++) ds.push(new Date(d.getFullYear(), d.getMonth(), d.getDate() + i));
  var L = montarPrevia_(cfg, lerMeses_(cfg, d), ds); return { dias: ds.map(function (x) { return { iso: iso_(x), sem: SEM_[x.getDay()], v: vermelho_(cfg, x) }; }), linhas: L.map(function (x) { return { t: x.linha.tipo, g: x.linha.grupo, r: x.linha.rotulo, c: x.cel.map(function (c) { return [c.t, c.tipo]; }) }; }) };
}
function apiQuem(nome) {
  var q = chave_(nome), cfg = carregarConfig_(), h = new Date(), h0 = iso_(h), out = []; if (q.length < 3) return [];
  var ms = lerMeses_(cfg, h); Object.keys(ms).forEach(function (n) { var M = ms[n]; M.ordem.forEach(function (cod) { if (!cfg.porCod[cod]) return; for (var d = 1; d <= M.nDias; d++) { var dt = data_(M, d); if (iso_(dt) < h0) continue; escalados_(cfg, M, cod, d).forEach(function (p) { if (chave_(p.mostra).indexOf(q) >= 0) out.push({ iso: iso_(dt), sem: SEM_[dt.getDay()], v: vermelho_(cfg, dt), nome: p.mostra, escala: cfg.porCod[cod].nome }); }); } }); });
  return out.sort(function (a, b) { return a.iso < b.iso ? -1 : a.iso > b.iso ? 1 : 0; }).slice(0, 60);
}
function apiCatalogo() { var c = carregarConfig_(); return { dono: dono_(), escalas: c.escalas.map(function (e) { return [e.cod, e.nome, e.ativa, e.preta, e.verm, e.dias]; }) }; }
function dono_() { var a = Session.getActiveUser().getEmail(); return !!a && a === Session.getEffectiveUser().getEmail(); }
function apiNovaEscala(o) {
  if (!dono_()) throw new Error('Só o responsável pela planilha pode criar escalas.');
  var cod = norm_(o.cod).replace(/[^A-Z0-9]+/g, '_'), nome = txt_(o.nome).toUpperCase(), cfg = carregarConfig_(); if (!cod || !nome) throw new Error('Informe o código e o nome.'); if (cfg.porCod[cod]) throw new Error('O código ' + cod + ' já existe.');
  var sh = pl_().getSheetByName('Escalas'); sh.getRange(sh.getLastRow() + 1, 1, 1, 9).setValues([[cod, nome, 'SIM', Number(o.preta) || 0, Number(o.verm) || 0, txt_(o.dias) || 'TODOS', 'TODOS', '', '']]);
  if (sim_(o.previa)) { var p = pl_().getSheetByName('Prévia (linhas)'), n = p.getLastRow(), ult = numero_(p.getRange(n, 1).getValue()) || 0; p.getRange(n + 1, 1, 1, 10).setValues([[ult + 10, 'ESCALA', '', nome, cod, 1, '', 'TODOS', '', '']]); }
  return 'Escala ' + nome + ' criada. Ela entra nas próximas abas de mês.';
}
