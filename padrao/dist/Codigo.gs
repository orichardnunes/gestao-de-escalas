/**
 * GESTÃO DE ESCALAS (padrão por catálogo) — Motor
 * Regras puras: não chamam nenhum serviço do Google, por isso são testáveis fora do Apps Script (testes/).
 * Nenhuma escala é citada pelo nome aqui. Tudo o que é específico vem das abas de configuração.
 *
 * Aba mensal ("Jan 2027"), colunas fixas:
 *   A CÓDIGO | B LINHA (CAB, SEM, VAGAS, MIL, EFET) | C SIT | D FRI | E Nº | F SU | G MILITAR | H P | I V | J.. dias 1 a 31
 *   P / V = folga preta / vermelha acumulada até o fim do mês anterior.
 */
var MESES_ = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
var SEM_ = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB'];
var COL = { COD: 0, LINHA: 1, SIT: 2, FRI: 3, NR: 4, SU: 5, MIL: 6, P: 7, V: 8, D1: 9, TOTAL: 40 };
var LIN_TOPO_ = 3; /* título, instrução e uma linha em branco antes do 1º bloco */

/* ---------- texto e datas */
function txt_(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
function norm_(s) { return txt_(s).toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
function chave_(s) { return norm_(s).replace(/[^A-Z0-9]/g, ''); }
function sim_(v) { return v === true || /^(SIM|S|X|TRUE|VERDADEIRO)$/.test(norm_(v)); }
function hex_(c) { return String(c || '#ffffff').toLowerCase(); }
function zero_(v) { return v === 0 || (typeof v === 'string' && v.trim() === '0'); }
function numero_(v) { if (typeof v === 'number') return v; var t = txt_(v); return /^\d+$/.test(t) ? Number(t) : null; }
function iso_(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function dataDe_(v) {
  if (v instanceof Date) return v;
  var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(txt_(v)); if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(txt_(v)); return m ? new Date(+m[3], +m[2] - 1, +m[1]) : null;
}
function letra_(c) { var s = ''; c++; while (c > 0) { var r = (c - 1) % 26; s = String.fromCharCode(65 + r) + s; c = (c - 1 - r) / 26; } return s; }
function nomeMes_(ano, mes) { return MESES_[mes] + ' ' + ano; }
function lerNomeMes_(n) { var m = /^([A-Za-z]{3}) (\d{4})$/.exec(txt_(n)), i = m ? MESES_.indexOf(m[1]) : -1; return i < 0 ? null : { mes: i, ano: +m[2] }; }

/* ---------- configuração */
/** linhas de uma aba (1ª linha = títulos) -> objetos; linhas sem a 1ª coluna são ignoradas */
function objetos_(vals) {
  var h = (vals[0] || []).map(chave_);
  return vals.slice(1).map(function (r, i) { var o = { _lin: i + 2 }; h.forEach(function (k, j) { if (k) o[k] = r[j]; }); o._ok = txt_(r[0]) !== ''; return o; }).filter(function (o) { return o._ok; });
}

/** tabs: {Escalas, 'Ligações', 'Prévia (linhas)', Cores, Feriados, Trocas, Ajustes, Geral} (matrizes de valores); amostras: [{bg, fg}] da aba Cores, linha a linha */
function lerConfig_(tabs, amostras) {
  var cfg = { escalas: [], porCod: {}, apelidos: [], ligacoes: [], linhas: [], cores: [], feriados: {}, trocas: [], ajustes: [], geral: {}, erros: [] };
  objetos_(tabs.Escalas || []).forEach(function (o) {
    var e = {
      cod: norm_(o.CODIGO), nome: txt_(o.NOME), ativa: sim_(o.ATIVA), preta: numero_(o.VAGASPRETA) || 0, verm: numero_(o.VAGASVERMELHA) || 0,
      manual: norm_(o.DIAS) === 'MARCADOS', dias: norm_(o.DIAS), folgaTodos: norm_(o.FOLGACONTA) !== 'DIAS DE SERVICO', corrida: norm_(o.FOLGACONTA) === 'CORRIDA', pares: norm_(o.DIASSEGUIDOS), apelidos: txt_(o.APELIDOS).split(';').map(txt_).filter(String), lin: o._lin
    };
    if (cfg.porCod[e.cod]) { cfg.erros.push('Escalas, linha ' + o._lin + ': código repetido "' + e.cod + '".'); return; }
    cfg.porCod[e.cod] = e; cfg.escalas.push(e);
    [e.cod, e.nome].concat(e.apelidos).forEach(function (a) { cfg.apelidos.push([chave_(a), e.cod]); });
  });
  cfg.apelidos.sort(function (a, b) { return b[0].length - a[0].length; }); /* o nome mais específico ganha: "CMT GD QG" antes de "CMT GD" */
  function existe(cod, onde) { if (cfg.porCod[cod]) return true; cfg.erros.push(onde + ': escala "' + cod + '" não existe no catálogo.'); return false; }
  objetos_(tabs['Ligações'] || []).forEach(function (o) {
    var l = { de: norm_(o.ORIGEM), para: norm_(o.DESTINO), serv: sim_(o.PUXASERVICO), afast: sim_(o.PUXAAFASTAMENTO) }, w = 'Ligações, linha ' + o._lin;
    if (existe(l.de, w) && existe(l.para, w)) cfg.ligacoes.push(l);
  });
  objetos_(tabs['Prévia (linhas)'] || []).forEach(function (o) {
    var l = { ordem: o.ORDEM, tipo: norm_(o.TIPO), grupo: txt_(o.GRUPO), rotulo: String(o.ROTULO == null ? '' : o.ROTULO).trim(), escala: norm_(o.ESCALA), pos: norm_(o.POSICAO) || '1', marca: norm_(o.MARCA), dias: norm_(o.DIAS) || 'TODOS', sose: norm_(o.SOSEHOUVER), texto: txt_(o.TEXTOSEMMILITAR), lin: o._lin };
    var w = 'Prévia (linhas), linha ' + o._lin;
    if (l.escala && !existe(l.escala, w)) l.escala = '?';
    if (l.sose) existe(l.sose, w);
    cfg.linhas.push(l);
  });
  objetos_(tabs.Cores || []).forEach(function (o, i) {
    var a = (amostras || [])[o._lin - 2] || {};
    cfg.cores.push({ nome: norm_(o.NOME), rotulo: txt_(o.NOME), tipo: norm_(o.TIPO), bg: hex_(a.bg), fg: hex_(a.fg || '#000000'), puxa: sim_(o.PUXAR) });
  });
  objetos_(tabs.Feriados || []).forEach(function (o) { var d = dataDe_(o.DATA); if (d) cfg.feriados[iso_(d)] = norm_(o.COR) || 'VERMELHA'; else cfg.erros.push('Feriados, linha ' + o._lin + ': data inválida.'); });
  objetos_(tabs.Trocas || []).forEach(function (o) {
    var d = dataDe_(o.DATA), t = { data: d && iso_(d), escala: norm_(o.ESCALA), de: chave_(o.ESTAVA), para: txt_(o.ASSUME).toUpperCase(), marca: txt_(o.MARCA) || '*' };
    if (!t.data || !t.para) cfg.erros.push('Trocas, linha ' + o._lin + ': falta a data ou quem assume.'); else if (existe(t.escala, 'Trocas, linha ' + o._lin)) cfg.trocas.push(t);
  });
  objetos_(tabs.Ajustes || []).forEach(function (o) { var d = dataDe_(o.DATA); if (d) cfg.ajustes.push({ data: iso_(d), ordem: String(o.ORDEM), texto: txt_(o.TEXTO) }); });
  objetos_(tabs.Geral || []).forEach(function (o) { cfg.geral[chave_(o.CHAVE)] = o.VALOR; });
  return cfg;
}

function corTipo_(cfg, tipo, nome) { return cfg.cores.filter(function (c) { return c.tipo === tipo && (!nome || c.nome === nome); })[0] || { nome: '', tipo: tipo, bg: '#ffffff', fg: '#000000' }; }
function vermelho_(cfg, d) { var f = cfg.feriados[iso_(d)]; return f ? f !== 'PRETA' : d.getDay() === 0 || d.getDay() === 6; }
/** escala citada numa anotação: começa por código, nome ou apelido; aspas e pontuação não atrapalham. "ESCALA - NOME" também informa quem vai */
function lerAnotacao_(cfg, nota) {
  var t = txt_(nota).replace(/["“”]/g, ''), partes = t.split(/\s[-–]\s/), k = chave_(partes[0]), achou = '';
  if (!k) return null;
  cfg.apelidos.forEach(function (a) { if (!achou && a[0] && k.indexOf(a[0]) === 0) achou = a[1]; });
  return achou ? { cod: achou, quem: partes.length > 1 ? txt_(partes.slice(1).join(' ')).toUpperCase() : '' } : null;
}

/* ---------- estado de uma célula */
function classificar_(cfg, v, bg, fg) {
  bg = hex_(bg); fg = hex_(fg);
  var iguais = cfg.cores.filter(function (c) { return c.bg === bg; }), c = iguais.filter(function (x) { return x.fg === fg; })[0] || iguais[0], z = zero_(v);
  if (!c) return { tipo: 'DESCONHECIDA', cor: null, zero: z };
  if (c.tipo === 'SERVICO' || c.tipo === 'NEUTRA') return { tipo: z ? 'SERVICO' : 'LIVRE', cor: c, zero: z };
  return { tipo: c.tipo, cor: c, zero: z }; /* OUTRA, AFAST, FORA, CONFLITO */
}

/* ---------- leitura da aba mensal */
/** G: {vals, bgs, fgs, notas}. Só as colunas A e B dizem o que é cada linha: inserir, mover ou ordenar linhas não quebra a leitura. */
function lerMes_(cfg, nome, G) {
  var nm = lerNomeMes_(nome); if (!nm) throw new Error('A aba "' + nome + '" não tem nome de mês (ex.: "Jan 2027").');
  var M = { nome: nome, ano: nm.ano, mes: nm.mes, nDias: new Date(nm.ano, nm.mes + 1, 0).getDate(), G: G, blocos: {}, ordem: [], erros: [] }, ultimo = '';
  G.vals.forEach(function (r, i) {
    var cod = norm_(r[COL.COD]), tipo = norm_(r[COL.LINHA]), mil = txt_(r[COL.MIL]);
    if (!cod && !tipo) {
      if (mil && ultimo && i > LIN_TOPO_) M.erros.push({ tipo: 'SEM_CODIGO', lin: i + 1, cod: ultimo, msg: 'Linha ' + (i + 1) + ': "' + mil + '" sem código na coluna A (linha inserida à mão em ' + ultimo + ').' });
      return;
    }
    if (!cod) return;
    var B = M.blocos[cod];
    if (!B) { B = M.blocos[cod] = { cod: cod, linhas: [], vagasLin: -1, efetLin: -1, cabLin: -1 }; M.ordem.push(cod); if (!cfg.porCod[cod]) M.erros.push({ tipo: 'FORA_CATALOGO', lin: i + 1, msg: 'Linha ' + (i + 1) + ': o bloco "' + cod + '" não está no catálogo.' }); }
    ultimo = cod;
    if (tipo === 'CAB') B.cabLin = i; else if (tipo === 'VAGAS') B.vagasLin = i; else if (tipo === 'EFET') B.efetLin = i;
    else if (tipo === 'MIL' && mil) B.linhas.push({ r: i, nome: mil.toUpperCase(), k: chave_(mil) });
  });
  return M;
}
function data_(M, d) { return new Date(M.ano, M.mes, d); }
function vagas_(M, cod, d) { var B = M.blocos[cod]; return !B || B.vagasLin < 0 ? 0 : numero_(M.G.vals[B.vagasLin][COL.D1 + d - 1]) || 0; }
function celula_(cfg, M, r, d) { var c = COL.D1 + d - 1, G = M.G, e = classificar_(cfg, G.vals[r][c], G.bgs[r][c], G.fgs[r][c]); e.v = G.vals[r][c]; e.nota = G.notas[r][c] || ''; e.bg = hex_(G.bgs[r][c]); e.fg = hex_(G.fgs[r][c]); return e; }
function vagasPadrao_(cfg, e, d) { return e.manual || !diaServe_(cfg, e.dias, d) ? 0 : vermelho_(cfg, d) ? e.verm : e.preta; }

/** quem está de serviço numa escala no dia: próprios (com a marca da cor) e depois os vindos de outra escala (Ref) */
function escalados_(cfg, M, cod, d) {
  var out = [], B = M.blocos[cod], data = iso_(data_(M, d)), ja = {}, todos = M._nomes || (M._nomes = nomesDoMes_(M));
  if (B) B.linhas.forEach(function (R) {
    var e = celula_(cfg, M, R.r, d);
    if (!(e.tipo === 'SERVICO' || (e.tipo === 'CONFLITO' && e.zero))) return;
    ja[R.k] = 1;
    out.push({ nome: R.nome, k: R.k, marca: e.cor.tipo === 'SERVICO' ? e.cor.nome : '', trocado: e.nota && todos[chave_(e.nota)] && chave_(e.nota) !== R.k ? todos[chave_(e.nota)] + ' *' : '' });
  });
  M.ordem.forEach(function (o) {
    M.blocos[o].linhas.forEach(function (R) {
      var e = celula_(cfg, M, R.r, d); if (e.tipo !== 'OUTRA' || !e.zero || !e.nota) return;
      var a = lerAnotacao_(cfg, e.nota); if (!a || a.cod !== cod) return;
      var nome = a.quem || R.nome, k = chave_(nome); if (ja[k]) return;
      ja[k] = 1; out.push({ nome: nome, k: k, marca: '', ref: o }); /* vale também para o verde anotado com a própria escala */
    });
  });
  out.forEach(function (p) {
    var t = cfg.trocas.filter(function (x) { return x.data === data && x.escala === cod && x.de === p.k; })[0];
    p.mostra = t ? t.para + ' ' + t.marca : p.trocado || p.nome + (p.ref ? ' (Ref)' : '');
    p.efetivoK = t ? chave_(t.para) : p.trocado ? chave_(p.trocado) : p.k;
  });
  return out;
}
function nomesDoMes_(M) { var o = {}; M.ordem.forEach(function (c) { M.blocos[c].linhas.forEach(function (R) { o[R.k] = R.nome; }); }); return o; }

/* ---------- sincronização de cores pelas Ligações */
/** estado: {chave: {bg, fg, nota, abg, afg, tipo}} do que o sistema pintou (antes / aplicado). Devolve {mudancas:[{r,c,bg,fg,nota}], estado, n} */
function sincronizar_(cfg, M, estado) {
  var mud = [], novo = {}, verde = corTipo_(cfg, 'OUTRA'), conf = corTipo_(cfg, 'CONFLITO'), pref = M.nome + '|', n = { pintadas: 0, restauradas: 0 };
  Object.keys(estado).forEach(function (k) { if (k.indexOf(pref) !== 0) novo[k] = estado[k]; });
  function chaveCel(cod, k, d) { return pref + cod + '|' + k + '|' + d; }
  function propria(cod, R, d) { /* a cor que a célula tinha antes de o sistema pintar */
    var e = celula_(cfg, M, R.r, d), s = estado[chaveCel(cod, R.k, d)];
    if (s && s.abg === e.bg && s.afg === e.fg) { var p = classificar_(cfg, e.v, s.bg, s.fg); p.bg = s.bg; p.fg = s.fg; p.nota = s.nota; p.atual = e; p.reg = s; return p; }
    e.atual = e; return e;
  }
  var idx = {}; M.ordem.forEach(function (c) { idx[c] = {}; M.blocos[c].linhas.forEach(function (R) { idx[c][R.k] = R; }); });
  M.ordem.forEach(function (cod) {
    var ent = cfg.ligacoes.filter(function (l) { return l.para === cod && M.blocos[l.de]; }); if (!ent.length) return;
    M.blocos[cod].linhas.forEach(function (R) {
      for (var d = 1; d <= M.nDias; d++) {
        var p = propria(cod, R, d), quer = null, serv = null, af = null;
        ent.forEach(function (l) {
          var O = idx[l.de][R.k]; if (!O) return; var o = propria(l.de, O, d);
          if (l.serv && o.tipo === 'SERVICO' && !serv) serv = l.de;
          if (l.afast && o.tipo === 'AFAST' && o.cor.puxa && !af) af = o;
        });
        if (serv && p.tipo === 'SERVICO') quer = { bg: conf.bg, fg: conf.fg, nota: 'Escalado em dois serviços no mesmo dia: ' + cfg.porCod[cod].nome + ' e ' + cfg.porCod[serv].nome + '.', tipo: 'r' };
        else if (serv && p.tipo === 'LIVRE') quer = { bg: verde.bg, fg: verde.fg, nota: p.nota, tipo: 'v' };
        else if (!serv && af && (p.tipo === 'LIVRE' || p.tipo === 'FORA') && !p.zero) quer = { bg: af.cor.bg, fg: af.cor.fg, nota: p.nota, tipo: 'c' };
        var at = p.atual, k = chaveCel(cod, R.k, d), c = COL.D1 + d - 1;
        if (quer) {
          novo[k] = { bg: p.bg, fg: p.fg, nota: p.nota || '', abg: quer.bg, afg: quer.fg, tipo: quer.tipo };
          if (at.bg !== quer.bg || at.fg !== quer.fg || (at.nota || '') !== (quer.nota || '')) { mud.push({ r: R.r, c: c, bg: quer.bg, fg: quer.fg, nota: quer.nota || '' }); n.pintadas++; }
        } else if (p.reg) { mud.push({ r: R.r, c: c, bg: p.bg, fg: p.fg, nota: p.nota || '' }); n.restauradas++; }
      }
    });
  });
  return { mudancas: mud, estado: novo, n: n };
}

/** importação: verde vazio que as Ligações explicam deixa de ser "posto à mão" e passa a ser controlado (some sozinho quando a causa some) */
function adotarVerdes_(cfg, M) {
  var n = 0;
  M.ordem.forEach(function (cod) {
    var ent = cfg.ligacoes.filter(function (l) { return l.para === cod && l.serv && M.blocos[l.de]; });
    if (ent.length) M.blocos[cod].linhas.forEach(function (R) {
      for (var d = 1; d <= M.nDias; d++) {
        var e = celula_(cfg, M, R.r, d); if (e.tipo !== 'OUTRA' || e.zero || e.nota) continue;
        if (!ent.some(function (l) { return M.blocos[l.de].linhas.some(function (o) { return o.k === R.k && celula_(cfg, M, o.r, d).tipo === 'SERVICO'; }); })) continue;
        var vm = vermelho_(cfg, data_(M, d)), c = corTipo_(cfg, 'NEUTRA', (vagas_(M, cod, d) > 0 ? 'DIA ' : 'SEM SERVICO ') + (vm ? 'VERMELHO' : 'PRETO'));
        M.G.bgs[R.r][COL.D1 + d - 1] = c.bg; M.G.fgs[R.r][COL.D1 + d - 1] = c.fg; n++;
      }
    });
  });
  return n;
}

/* ---------- folga e efetivo */
/** referência da folga: célula anterior da mesma cor (preta/vermelha) + 1; sem anterior no mês, a coluna P ou V */
function formulaFolga_(cfg, M, cod, R, d) {
  var e = cfg.porCod[cod], corr = e && e.corrida, t = !corr && vermelho_(cfg, data_(M, d)), lin = R.r + 1, vals = M.G.vals[R.r];
  function conta(x) { return !e || e.folgaTodos || vagas_(M, cod, x) > 0; }
  if (!conta(d)) return '';
  if (e && segundoDoPar_(e, data_(M, d)) && d > 1) return '=' + letra_(COL.D1 + d - 2) + lin;
  for (var x = d - 1; x >= 1; x--) {
    if ((!corr && vermelho_(cfg, data_(M, x)) !== t) || !conta(x)) continue;
    var v = vals[COL.D1 + x - 1];
    if (typeof v === 'string' && v !== '' && numero_(v) == null) continue; /* "A", "***", "S": a contagem passa por cima */
    return '=' + letra_(COL.D1 + x - 1) + lin + '+1';
  }
  var base = t ? COL.V : COL.P;
  return numero_(vals[base]) == null ? '' : '=' + letra_(base) + lin + '+1';
}
function segundoDoPar_(e, d) { var w = SEM_[d.getDay()]; return e.pares.split(/[,;]/).some(function (p) { return p.split('-')[1] && p.split('-')[1].trim() === w; }); }
function formulaEfetivo_(cfg, M, cod, d) {
  var B = M.blocos[cod], L = letra_(COL.D1 + d - 1), v = 0;
  if (!B.linhas.length || !(vagas_(M, cod, d) > 0)) return '-';
  B.linhas.forEach(function (R) { var e = celula_(cfg, M, R.r, d); if (e.zero && e.tipo !== 'SERVICO' && e.tipo !== 'CONFLITO') v++; }); /* "0" verde não é serviço nesta escala */
  var refs = escalados_(cfg, M, cod, d).filter(function (p) { return p.ref; }).length, aj = refs - v;
  return '=' + L + (B.vagasLin + 1) + '&"/"&(COUNTIF(' + L + (B.linhas[0].r + 1) + ':' + L + (B.linhas[B.linhas.length - 1].r + 1) + ';0)' + (aj ? (aj > 0 ? '+' : '') + aj : '') + ')';
}

/* ---------- prévia */
function diaServe_(cfg, regra, d) {
  if (!regra || regra === 'TODOS') return true;
  var v = vermelho_(cfg, d);
  return regra.split(/[,;]/).some(function (x) { x = x.trim(); return x === 'PRETA' ? !v : x === 'VERMELHA' ? v : x === 'FDS' ? d.getDay() === 0 || d.getDay() === 6 : x === SEM_[d.getDay()]; });
}
/** meses: {nomeAba: M}. Devolve [{linha, cel:[{t, tipo}]}]; tipo: ok | texto | x | pendente | titulo */
function montarPrevia_(cfg, meses, datas) {
  var cols = datas.map(function (dt) {
    var M = meses[nomeMes_(dt.getFullYear(), dt.getMonth())], d = dt.getDate(), out = {}, grupos = {};
    cfg.linhas.forEach(function (l, i) {
      if (l.tipo === 'TITULO') { out[i] = { t: !l.texto || diaServe_(cfg, l.dias, dt) ? l.texto : 'X', tipo: 'titulo' }; return; }
      var ativo = diaServe_(cfg, l.dias, dt) && (!l.sose || (M && vagas_(M, l.sose, d) > 0));
      if (!ativo) { out[i] = { t: 'X', tipo: 'x' }; return; }
      if (!l.escala) { out[i] = { t: l.texto || 'X', tipo: l.texto ? 'texto' : 'x' }; return; }
      if (!M || !M.blocos[l.escala]) { out[i] = l.sose && l.texto ? { t: l.texto, tipo: 'texto' } : { t: M ? 'X' : 'PENDENTE', tipo: M ? 'x' : 'pendente' }; return; }
      (grupos[l.escala] = grupos[l.escala] || []).push(i);
    });
    Object.keys(grupos).forEach(function (cod) {
      var ls = grupos[cod], n = vagas_(M, cod, d), gente = escalados_(cfg, M, cod, d), temU = ls.some(function (i) { return cfg.linhas[i].pos === 'U'; }), vaga = {};
      if (n <= 0 && !gente.length) { ls.forEach(function (i) { out[i] = cfg.linhas[i].sose && cfg.linhas[i].texto ? { t: cfg.linhas[i].texto, tipo: 'texto' } : { t: 'X', tipo: 'x' }; }); return; }
      n = Math.max(n, gente.length);
      var comMarca = ls.some(function (i) { return cfg.linhas[i].marca; });
      if (comMarca) { /* linhas separadas pela cor do serviço (ex.: 12h e 24h); quem não tem marca (Ref) ocupa o que sobrar, na ordem */
        gente.filter(function (p) { return p.marca; }).forEach(function (p) { var i = ls.filter(function (x) { return !vaga[x] && cfg.linhas[x].marca === p.marca; })[0]; if (i != null) { vaga[i] = p; p.usado = 1; } });
        var resto = gente.filter(function (p) { return !p.usado; }), livres = ls.filter(function (x) { return !vaga[x]; }), semTexto = livres.filter(function (x) { return !cfg.linhas[x].texto; });
        if (resto.length <= semTexto.length) livres = semTexto; /* cabendo todos, ficam nas linhas que não são de Sd EV (as que não têm texto próprio) */
        resto.forEach(function (p, j) { if (livres[j] != null) vaga[livres[j]] = p; });
      } else ls.forEach(function (i) {
        var ps = cfg.linhas[i].pos, k = ps === 'U' ? n : Number(ps); /* U = última vaga do dia */
        if (ps !== 'U' && temU && k >= n && n > 1) return; if (ps === 'U' && n < 2) return;
        if (gente[k - 1]) vaga[i] = gente[k - 1];
      });
      ls.forEach(function (i) {
        var l = cfg.linhas[i], p = vaga[i], k = l.pos === 'U' ? n : Number(l.pos);
        if (p) out[i] = { t: p.mostra, tipo: 'ok', k: p.efetivoK };
        else if (l.texto) out[i] = { t: l.texto, tipo: 'texto' };
        else out[i] = !comMarca && (k > n || (temU && l.pos !== 'U' && k >= n) || (l.pos === 'U' && n < 2)) ? { t: 'X', tipo: 'x' } : { t: 'PENDENTE', tipo: 'pendente' };
      });
    });
    cfg.ajustes.filter(function (a) { return a.data === iso_(dt); }).forEach(function (a) { cfg.linhas.forEach(function (l, i) { if (String(l.ordem) === a.ordem) out[i] = { t: a.texto, tipo: 'ok' }; }); });
    return out;
  });
  return cfg.linhas.map(function (l, i) { return { linha: l, cel: cols.map(function (c) { return c[i]; }) }; });
}

/* ---------- escalar (sugestão pela maior folga) */
/** devolve [{d, r, nome, folga}] e avisos; não altera nada */
function sugerir_(cfg, M, cod, de, ate) {
  var B = M.blocos[cod], e = cfg.porCod[cod], out = [], avisos = [], ocup = {}, min = Math.max(1, Math.ceil((numero_(cfg.geral.FOLGAMINIMAH) || 48) / 24)), folga = {};
  if (!B || !e) return { itens: [], avisos: ['A escala não existe neste mês.'] };
  function por(k, d) { (ocup[k] = ocup[k] || {})[d] = 1; }
  M.ordem.forEach(function (c) { for (var d = 1; d <= M.nDias; d++) escalados_(cfg, M, c, d).forEach(function (p) { por(p.efetivoK, d); }); });
  B.linhas.forEach(function (R) { folga[R.k] = { 0: numero_(M.G.vals[R.r][COL.P]) || 0, 1: numero_(M.G.vals[R.r][COL.V]) || 0 }; });
  for (var d = 1; d <= ate; d++) {
    var dt = data_(M, d), t = !e.corrida && vermelho_(cfg, dt) ? 1 : 0, n = vagas_(M, cod, d), tem = escalados_(cfg, M, cod, d), sai = {};
    tem.forEach(function (p) { sai[p.k] = 1; });
    if (e.folgaTodos || n > 0) B.linhas.forEach(function (R) { folga[R.k][t]++; });
    if (d >= de && tem.length < n) {
      var ontem = segundoDoPar_(e, dt) && d > 1 ? escalados_(cfg, M, cod, d - 1).map(function (p) { return p.k; }).concat(out.filter(function (x) { return x.d === d - 1; }).map(function (x) { return chave_(x.nome); })) : [];
      var cand = B.linhas.filter(function (R) {
        var c = celula_(cfg, M, R.r, d), par = ontem.indexOf(R.k) >= 0; if (c.tipo !== 'LIVRE' || sai[R.k] || (typeof c.v === 'string' && c.v !== '' && numero_(c.v) == null)) return false;
        for (var x = d - min + 1; x < d + min; x++) if (!(par && x === d - 1) && ocup[R.k] && ocup[R.k][x]) return false; /* 48 h = nem na véspera nem no dia seguinte */
        return true;
      }).sort(function (a, b) { return (ontem.indexOf(b.k) >= 0) - (ontem.indexOf(a.k) >= 0) || folga[b.k][t] - folga[a.k][t] || a.r - b.r; }).slice(0, n - tem.length);
      cand.forEach(function (R) { out.push({ d: d, r: R.r, nome: R.nome, folga: folga[R.k][t] }); sai[R.k] = 1; por(R.k, d); });
      if (cand.length < n - tem.length) avisos.push('Dia ' + d + ': faltou militar para ' + (n - tem.length - cand.length) + ' vaga(s).');
    }
    Object.keys(sai).forEach(function (k) { if (folga[k]) folga[k][t] = 0; });
  }
  return { itens: out, avisos: avisos };
}

/* ---------- validador */
function validar_(cfg, meses) {
  var out = [];
  function add(nivel, onde, msg) { out.push({ nivel: nivel, onde: onde, msg: msg }); }
  cfg.erros.forEach(function (m) { add('ERRO', 'Configuração', m); });
  ['SERVICO', 'OUTRA', 'CONFLITO', 'NEUTRA'].forEach(function (t) { if (!cfg.cores.some(function (c) { return c.tipo === t; })) add('ERRO', 'Cores', 'Falta uma cor do tipo ' + t + '.'); });
  Object.keys(meses).forEach(function (nm) {
    var M = meses[nm], servico = {}, escritos = {};
    M.erros.forEach(function (x) { add('ERRO', nm, x.msg); });
    cfg.escalas.forEach(function (e) { if (e.ativa && !M.blocos[e.cod]) add('AVISO', nm, 'A escala ativa "' + e.nome + '" não tem bloco neste mês.'); });
    M.ordem.forEach(function (cod) {
      var B = M.blocos[cod], e = cfg.porCod[cod], tit = e ? e.nome : cod, visto = {};
      if (B.vagasLin < 0) add('ERRO', nm, tit + ': falta a linha VAGAS.');
      B.linhas.forEach(function (R) {
        if (visto[R.k]) add('ERRO', nm, tit + ': ' + R.nome + ' aparece duas vezes (linhas ' + visto[R.k] + ' e ' + (R.r + 1) + ').'); visto[R.k] = R.r + 1; escritos[R.k] = R.nome;
        for (var d = 1; d <= M.nDias; d++) {
          var c = celula_(cfg, M, R.r, d), a1 = letra_(COL.D1 + d - 1) + (R.r + 1);
          if (c.tipo === 'DESCONHECIDA') add('ERRO', nm, tit + ', ' + a1 + ': cor ' + c.bg + ' não está na aba Cores (' + R.nome + ', dia ' + d + ').');
          else if (c.tipo === 'SERVICO' && c.cor.tipo === 'NEUTRA') add('AVISO', nm, tit + ', ' + a1 + ': "0" sem cor de serviço (' + R.nome + ', dia ' + d + ').');
          else if ((c.tipo === 'AFAST' || c.tipo === 'FORA') && c.zero) add('AVISO', nm, tit + ', ' + a1 + ': "0" em ' + c.cor.rotulo + ' (' + R.nome + ', dia ' + d + ').');
          else if (c.tipo === 'OUTRA' && c.zero && c.nota && !lerAnotacao_(cfg, c.nota)) add('AVISO', nm, tit + ', ' + a1 + ': a anotação "' + txt_(c.nota) + '" não corresponde a nenhuma escala do catálogo.');
        }
      });
      for (var d = 1; d <= M.nDias; d++) {
        var g = escalados_(cfg, M, cod, d), n = vagas_(M, cod, d);
        if (g.length > n) add('AVISO', nm, tit + ', dia ' + d + ': ' + g.length + ' escalados para ' + n + ' vaga(s).');
        g.forEach(function (p) { var k = p.efetivoK + '|' + d; if (servico[k] && servico[k] !== cod) add('ERRO', nm, p.nome + ', dia ' + d + ': de serviço em ' + (cfg.porCod[servico[k]] || {}).nome + ' e em ' + tit + '.'); servico[k] = cod; });
      }
    });
    var ks = Object.keys(escritos).sort(); /* mesmo militar escrito de formas parecidas em escalas diferentes */
    ks.forEach(function (a, i) { for (var j = i + 1; j < ks.length; j++) if (Math.min(a.length, ks[j].length) > 9 && grad_(a) === grad_(ks[j]) && umaLetra_(a, ks[j])) add('AVISO', nm, 'Nomes quase iguais, confira se é o mesmo militar: ' + escritos[a] + ' / ' + escritos[ks[j]] + '.'); });
  });
  return out;
}
function grad_(k) { return (/^(\d?(TEN|SGT)|STEN|CAP|CB|SDEP|SDEV)/.exec(k) || [''])[0]; }
function umaLetra_(a, b) { /* diferença de exatamente uma letra (troca, falta ou sobra) */
  if (Math.abs(a.length - b.length) > 1) return false;
  var i = 0; while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
}

/* ---------- geração da aba mensal */
/** gente: {cod: [{sit, fri, nr, su, nome, p, v, dias:{d:{v,bg,fg,nota}}}]}; vagas: {cod:{d:n}} (opcional). Devolve a grade pronta para gravar */
function gerarMes_(cfg, ano, mes, gente, vagas) {
  var nD = new Date(ano, mes + 1, 0).getDate(), nome = nomeMes_(ano, mes), G = { vals: [], bgs: [], fgs: [], notas: [] }, N = {};
  ['DIA PRETO', 'DIA VERMELHO', 'SEM SERVICO PRETO', 'SEM SERVICO VERMELHO'].forEach(function (k) { N[k] = corTipo_(cfg, 'NEUTRA', k).bg; });
  function linha(cod, tipo) { var i, v = [], b = [], f = [], n = []; for (i = 0; i < COL.TOTAL; i++) { v.push(''); b.push('#ffffff'); f.push('#000000'); n.push(''); } v[0] = cod; v[1] = tipo; G.vals.push(v); G.bgs.push(b); G.fgs.push(f); G.notas.push(n); return G.vals.length - 1; }
  var t0 = linha('', ''); G.vals[t0][COL.SIT] = txt_(cfg.geral.TITULO) + ' - ' + nome.toUpperCase();
  G.vals[linha('', '')][COL.SIT] = 'A linha VAGAS manda: 0 = não há serviço no dia. "0" amarelo = de serviço; "0" verde com anotação = serve na escala anotada.';
  linha('', '');
  cfg.escalas.filter(function (e) { return e.ativa || gente[e.cod]; }).forEach(function (e) {
    var cab = linha(e.cod, 'CAB'), sem = linha(e.cod, 'SEM'), vg = linha(e.cod, 'VAGAS'), d, i;
    ['SIT', 'FRI', 'Nº', 'SU', e.nome, 'P', 'V'].forEach(function (t, j) { G.vals[cab][COL.SIT + j] = t; });
    G.vals[vg][COL.MIL] = 'VAGAS';
    for (i = COL.SIT; i < COL.TOTAL; i++) { G.bgs[cab][i] = '#434343'; G.fgs[cab][i] = '#ffffff'; G.bgs[sem][i] = '#cccccc'; G.bgs[vg][i] = '#fff2cc'; }
    for (d = 1; d <= nD; d++) {
      var dt = new Date(ano, mes, d), c = COL.D1 + d - 1, vm = vermelho_(cfg, dt);
      G.vals[cab][c] = d; G.vals[sem][c] = SEM_[dt.getDay()].toLowerCase(); G.vals[vg][c] = vagas && vagas[e.cod] && vagas[e.cod][d] != null ? vagas[e.cod][d] : vagasPadrao_(cfg, e, dt);
      if (vm) { G.bgs[cab][c] = '#cc0000'; G.bgs[sem][c] = '#cc0000'; G.fgs[sem][c] = '#ffffff'; }
    }
    (gente[e.cod] || []).forEach(function (p, j) {
      var r = linha(e.cod, 'MIL'), v = G.vals[r];
      v[COL.SIT] = p.sit || ''; v[COL.FRI] = p.fri || ''; v[COL.NR] = p.nr || j + 1; v[COL.SU] = p.su || ''; v[COL.MIL] = p.nome; v[COL.P] = p.p == null ? '' : p.p; v[COL.V] = p.v == null ? '' : p.v;
      for (d = 1; d <= nD; d++) {
        var c = COL.D1 + d - 1, vm = vermelho_(cfg, new Date(ano, mes, d)), x = p.dias && p.dias[d], sem0 = !(G.vals[vg][c] > 0);
        G.bgs[r][c] = N[sem0 ? (vm ? 'SEM SERVICO VERMELHO' : 'SEM SERVICO PRETO') : vm ? 'DIA VERMELHO' : 'DIA PRETO'];
        if (x) { v[c] = x.v; if (x.bg) { G.bgs[r][c] = x.bg; G.fgs[r][c] = x.fg; } G.notas[r][c] = x.nota || ''; }
      }
    });
    var ef = linha(e.cod, 'EFET'); G.vals[ef][COL.MIL] = 'EFETIVO';
    linha('', '');
  });
  return { nome: nome, G: G };
}
/** preservar (importação): número que não segue a conta fica como estava; a contagem continua a partir dele.
 *  preenche as folgas e o efetivo (fórmulas) numa grade já gerada/lida. soVazias: respeita o que já está escrito */
function formulasMes_(cfg, M, soVazias, preservar) {
  var out = [];
  M.ordem.forEach(function (cod) {
    var B = M.blocos[cod];
    B.linhas.forEach(function (R) { for (var d = 1; d <= M.nDias; d++) { var v = M.G.vals[R.r][COL.D1 + d - 1]; if (zero_(v) || (typeof v === 'string' && v !== '' && numero_(v) == null) || (soVazias && v !== '')) continue; var f = formulaFolga_(cfg, M, cod, R, d); if (f && !(preservar && v !== '' && !confere_(M, f, v))) out.push({ r: R.r, c: COL.D1 + d - 1, f: f }); } });
    if (B.efetLin >= 0) for (var x = 1; x <= M.nDias; x++) out.push({ r: B.efetLin, c: COL.D1 + x - 1, f: formulaEfetivo_(cfg, M, cod, x) });
  });
  return out;
}
function confere_(M, f, v) { var m = /^=([A-Z]+)(\d+)(\+1)?$/.exec(f), c = 0, i, x; for (i = 0; i < m[1].length; i++) c = c * 26 + m[1].charCodeAt(i) - 64; x = numero_(M.G.vals[m[2] - 1][c - 1]); return x != null && x + (m[3] ? 1 : 0) === numero_(v); }
/** militares do mês anterior com a folga acumulada, para abrir o mês seguinte */
function genteDoMes_(cfg, M) {
  var out = {};
  M.ordem.forEach(function (cod) {
    out[cod] = M.blocos[cod].linhas.map(function (R) {
      var v = M.G.vals[R.r], ult = [numero_(v[COL.P]), numero_(v[COL.V])];
      for (var d = 1; d <= M.nDias; d++) { var x = numero_(v[COL.D1 + d - 1]); if (x != null) ult[!(cfg.porCod[cod] || {}).corrida && vermelho_(cfg, data_(M, d)) ? 1 : 0] = x; }
      return { sit: v[COL.SIT], fri: v[COL.FRI], nr: v[COL.NR], su: v[COL.SU], nome: R.nome, p: ult[0], v: ult[1] };
    });
  });
  return out;
}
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
/**
 * GESTÃO DE ESCALAS (padrão por catálogo) — conteúdo inicial das abas de configuração (21º GAC).
 * Só é usado para criar as abas na primeira vez. Depois disso, quem manda são as abas da planilha.
 */
var PADRAO_ = {
  Geral: [
    ['CHAVE', 'VALOR', 'PARA QUE SERVE'],
    ['TÍTULO', '21º GAC - ESCALAS DE SERVIÇO', 'Título das abas mensais'],
    ['TÍTULO DA PRÉVIA', 'PRÉVIA DA ESCALA DE SERVIÇO DO GRUPO', 'Título da prévia'],
    ['PARADA PRETA', 'PARADA DIÁRIA: 8h', 'Cabeçalho da prévia, dia preto'],
    ['PARADA VERMELHA', 'PARADA DIÁRIA: 6h30', 'Cabeçalho da prévia, dia vermelho'],
    ['FOLGA MÍNIMA (H)', 48, 'Usado ao sugerir escala: 48 = nem na véspera nem no dia seguinte']
  ],
  Escalas: [
    ['CÓDIGO', 'NOME', 'ATIVA', 'VAGAS PRETA', 'VAGAS VERMELHA', 'DIAS', 'FOLGA CONTA', 'DIAS SEGUIDOS', 'APELIDOS'],
    ['OF_DIA', 'OFICIAL DE DIA', 'SIM', 1, 1, 'TODOS', 'TODOS', '', 'OF DIA'],
    ['OF_DIA_QG', 'OFICIAL DE DIA QG AD/1', 'SIM', 1, 1, 'MARCADOS', 'DIAS DE SERVIÇO', '', 'OF DIA QG'],
    ['ADJ', 'ADJUNTO AO OFICIAL DE DIA', 'SIM', 1, 1, 'TODOS', 'TODOS', '', 'ADJ OF DIA'],
    ['CMT_GD_QG', 'CMT GD QG AD/1', 'SIM', 1, 1, 'MARCADOS', 'DIAS DE SERVIÇO', '', 'CMT GD QG'],
    ['CMT_GD', 'CMT GD', 'SIM', 1, 1, 'TODOS', 'TODOS', '', ''],
    ['CB_GD_QG', 'CB GD QG AD/1', 'SIM', 1, 1, 'MARCADOS', 'TODOS', '', 'CB GD QG'],
    ['CH_PI', 'CH PI', 'SIM', 1, 1, 'TODOS', 'TODOS', '', ''],
    ['CB_GD', 'CB GD', 'SIM', 1, 1, 'TODOS', 'TODOS', '', ''],
    ['POMN', 'POMN (PRETA) / CT ESTRADA (VERMELHA)', 'SIM', 2, 2, 'TODOS', 'TODOS', '', 'POMN;CT ESTRADA;CT ACES ESTR'],
    ['CB_DIA', 'CB DIA', 'SIM', 3, 3, 'TODOS', 'TODOS', '', ''],
    ['SD_GD_QG', 'SD GD QG AD/1', 'SIM', 3, 3, 'MARCADOS', 'TODOS', '', 'SD GD QG;SENTINELA QG'],
    ['SD_GD_QG_DES', 'SD GD QG AD/1 DESARMADO', 'NÃO', 3, 3, 'MARCADOS', 'TODOS', '', ''],
    ['AUX_PI', 'AUX PI', 'SIM', 3, 3, 'TODOS', 'CORRIDA', '', ''],
    ['PNR', 'PERMANÊNCIA PNR BRB', 'SIM', 1, 1, 'TODOS', 'CORRIDA', '', 'PERMANENCIA PNR'],
    ['SUP_IMBUHY', 'SUPERVISOR DE PRAIA IMBUHY', 'SIM', 1, 1, 'MARCADOS', 'DIAS DE SERVIÇO', '', 'SUPERVISOR DE PRAIA AO IMBUHY'],
    ['SUP_FBRB', 'SUPERVISOR DE PRAIA FBRB', 'SIM', 0, 1, 'VERMELHA', 'DIAS DE SERVIÇO', 'SAB-DOM', ''],
    ['TURISMO', 'CONDUTOR DE TURISMO', 'SIM', 2, 2, 'TER,QUA,QUI,SEX,SAB,DOM', 'DIAS DE SERVIÇO', 'TER-QUA,QUI-SEX,SAB-DOM', ''],
    ['SGT_DIA', 'SGT DIA', 'SIM', 2, 2, 'TODOS', 'TODOS', '', 'SGT DIA'],
    ['MANOBREIRO', 'MANOBREIRO', 'SIM', 1, 1, 'TODOS', 'TODOS', '', ''],
    ['MOT_DIA', 'MOTORISTA DE DIA', 'SIM', 1, 1, 'TODOS', 'TODOS', '', 'MOT DIA'],
    ['MOT_POMN', 'MOTORISTA À POMN', 'SIM', 1, 1, 'MARCADOS', 'TODOS', '', 'MOT POMN;MOT AMBU'],
    ['ATEND', 'ATENDIMENTO RP', 'SIM', 1, 2, 'TODOS', 'TODOS', 'SAB-DOM', 'ATENDIMENTO'],
    ['AUX_ATEND', 'AUXILIAR DE ATENDIMENTO', 'SIM', 0, 1, 'FDS', 'DIAS DE SERVIÇO', 'SAB-DOM', 'AUX ATENDIMENTO']
  ],
  'Ligações': [
    ['ORIGEM', 'DESTINO', 'PUXA SERVIÇO', 'PUXA AFASTAMENTO', 'O QUE ACONTECE NO DESTINO'],
    ['CMT_GD', 'CMT_GD_QG', 'SIM', 'SIM', 'Verde quando está de serviço na origem; copia férias, dispensa etc.'],
    ['SGT_DIA', 'CMT_GD_QG', 'SIM', 'SIM', ''],
    ['SUP_IMBUHY', 'CMT_GD_QG', 'SIM', 'NÃO', ''],
    ['CMT_GD_QG', 'SUP_IMBUHY', 'SIM', 'SIM', ''],
    ['CMT_GD', 'SUP_IMBUHY', 'SIM', 'SIM', ''],
    ['SGT_DIA', 'SUP_IMBUHY', 'SIM', 'SIM', ''],
    ['CMT_GD_QG', 'CMT_GD', 'SIM', 'NÃO', ''],
    ['SUP_IMBUHY', 'CMT_GD', 'SIM', 'NÃO', ''],
    ['CMT_GD_QG', 'SGT_DIA', 'SIM', 'NÃO', ''],
    ['CMT_GD', 'SGT_DIA', 'SIM', 'NÃO', ''],
    ['SUP_IMBUHY', 'SGT_DIA', 'SIM', 'NÃO', '']
  ],
  Cores: [ /* nome, tipo, amostra, puxar | fundo, fonte */
    ['NOME', 'TIPO', 'AMOSTRA', 'PUXAR', 'SIGNIFICADO'],
    ['SERVIÇO', 'SERVICO', '0', 'NÃO', 'De serviço nesta escala', '#ffff00', '#000000'],
    ['POMN 12H', 'SERVICO', '0', 'NÃO', 'De serviço, turno de 12h', '#a4c2f4', '#000000'],
    ['POMN 24H', 'SERVICO', '0', 'NÃO', 'De serviço, turno de 24h', '#1c4587', '#ffffff'],
    ['OUTRA ESCALA', 'OUTRA', '0', 'NÃO', 'De serviço em outra escala. Com anotação, preenche a vaga lá (Ref)', '#00ff00', '#000000'],
    ['DOIS SERVIÇOS', 'CONFLITO', '0', 'NÃO', 'Escalado em duas escalas no mesmo dia', '#ff0000', '#000000'],
    ['FÉRIAS', 'AFAST', '5', 'SIM', '', '#93c47d', '#000000'],
    ['MISSÃO', 'AFAST', '5', 'SIM', '', '#274e13', '#00ff00'],
    ['LICENÇA / DISPENSA / CURSO', 'AFAST', '5', 'SIM', '', '#1155cc', '#00ffff'],
    ['BAIXADO', 'AFAST', '5', 'SIM', '', '#9900ff', '#ffffff'],
    ['APRESENTAÇÃO', 'AFAST', 'A', 'SIM', '', '#999999', '#000000'],
    ['CONCURSO', 'AFAST', '5', 'NÃO', '', '#ff00ff', '#000000'],
    ['EXAME DE PAGAMENTO', 'AFAST', '5', 'NÃO', '', '#ff9900', '#783f04'],
    ['FORA DA ESCALA', 'FORA', '5', 'NÃO', 'Nunca é copiado para outra escala', '#000000', '#ffffff'],
    ['DIA PRETO', 'NEUTRA', '5', 'NÃO', 'Folga em dia preto', '#ffffff', '#000000'],
    ['DIA VERMELHO', 'NEUTRA', '5', 'NÃO', 'Folga em dia vermelho', '#f4cccc', '#000000'],
    ['SEM SERVIÇO PRETO', 'NEUTRA', '', 'NÃO', 'Dia sem serviço nesta escala (VAGAS = 0)', '#c9daf8', '#000000'],
    ['SEM SERVIÇO VERMELHO', 'NEUTRA', '', 'NÃO', 'Dia sem serviço nesta escala (VAGAS = 0)', '#ea9999', '#000000']
  ],
  Feriados: [['DATA', 'NOME', 'COR'], ['2026-12-25', 'Natal', 'VERMELHA'], ['2027-01-01', 'Confraternização Universal', 'VERMELHA'], ['2027-04-21', 'Tiradentes', 'VERMELHA'], ['2027-05-01', 'Dia do Trabalho', 'VERMELHA'], ['2027-09-07', 'Independência', 'VERMELHA'], ['2027-10-12', 'N. Sra. Aparecida', 'VERMELHA'], ['2027-11-02', 'Finados', 'VERMELHA'], ['2027-11-15', 'Proclamação da República', 'VERMELHA'], ['2027-11-20', 'Consciência Negra', 'VERMELHA'], ['2027-12-25', 'Natal', 'VERMELHA']],
  Trocas: [['DATA', 'ESCALA', 'ESTAVA', 'ASSUME', 'MARCA']],
  Ajustes: [['DATA', 'ORDEM', 'TEXTO']],
  Fontes: [
    ['ESCALA', 'PLANILHA (ID)', 'ABA', 'TÍTULO DO QUADRO', 'COL SU', 'COL GRAD', 'COL NOME', 'COR DE SERVIÇO']
  ].concat([['ADJ', 'ADJUNTO AO OFICIAL DE DIA'], ['CMT_GD_QG', 'CMT GD QG AD/1'], ['CMT_GD', 'CMT GD'], ['CB_GD_QG', 'CB GD QG AD/1'], ['CH_PI', 'CH PI'], ['CB_GD', 'CB GD'], ['POMN', 'POMN (esc preta) Ct Estrada (esc verm)'], ['CB_DIA', 'CB DIA'], ['SD_GD_QG', 'SD GD QG AD/1'], ['SD_GD_QG_DES', 'SD GD QG AD/1 DESARMADO'], ['AUX_PI', 'AUX PI'], ['PNR', 'PERMANÊNCIA PNR BRB']].map(function (x) { return [x[0], '@ESCALA', '{Mmm} Grad', x[1], '', '', '', '']; }),
    [['SUP_IMBUHY', 'SUPERVISOR DE PRAIA IMBHUY'], ['SUP_FBRB', 'SUPERVISOR DE PRAIA FBRB'], ['TURISMO', 'CONDUTOR DE TURISMO']].map(function (x) { return [x[0], '@ESCALA', '{Mmm} Cndt e Praia', x[1], '', '', '', '']; }),
    [['SGT_DIA', '@SGT', '{MES} {AA}', '', 'A', '', 'B', ''], ['ATEND', '@ATEND', '{MES} {AAAA}', 'ATENDIMENTO RP / ABORDAGEM AOS FINAIS DE SEMANA', '', 'B', 'C', ''], ['AUX_ATEND', '@ATEND', '{MES} {AAAA}', 'Missão Atendimento/Abordagem', '', 'B', 'C', ''], ['MOT_DIA', '@MOT', '{MES} {AAAA}', 'MOT DE DIA', '', 'C', 'D', '#ff9900'], ['MOT_POMN', '@MOT', '{MES} {AAAA}', 'MOT POMN', '', 'C', 'D', '#ff9900']]),
  'Prévia (linhas)': [['ORDEM', 'TIPO', 'GRUPO', 'RÓTULO', 'ESCALA', 'POSIÇÃO', 'MARCA', 'DIAS', 'SÓ SE HOUVER', 'TEXTO SEM MILITAR']]
};
(function () {
  function T(t, c, dias) { L.push(['TITULO', '', t, '', '', '', dias || 'TODOS', '', c || '']); }
  function E(g, r, esc, pos, o) { o = o || {}; L.push(['ESCALA', g, r, esc, pos || 1, o.marca || '', o.dias || 'TODOS', o.sose || '', o.t || '']); }
  function F(g, r, t, o) { o = o || {}; L.push(['TEXTO', g, r, '', '', '', o.dias || 'TODOS', o.sose || '', t]); }
  var L = [], P = 'PARADA DIÁRIA: ';
  T('SV EXTERNOS');
  F('', 'OF SP DIA GU', ''); F('', 'MOT SP DIA', ''); F('', 'OF DIA POMN', '');
  E('', 'SUPERVISOR DE PRAIA AO IMBUHY', 'SUP_IMBUHY'); E('', 'PERMANÊNCIA PNR BRB', 'PNR');
  T('SV UNIDADE');
  E('', 'OF DIA', 'OF_DIA'); E('', 'ADJ OF DIA', 'ADJ'); E('', 'MOT DIA', 'MOT_DIA'); E('', 'MANOBREIRO', 'MANOBREIRO');
  E('GUARDA', 'CMT GD', 'CMT_GD'); E('GUARDA', 'CH PI', 'CH_PI'); E('GUARDA', 'CB GD', 'CB_GD');
  E('GUARDA', 'AUX PI', 'AUX_PI', 1); E('GUARDA', 'AUX PI', 'AUX_PI', 2); E('GUARDA', 'AUX PI', 'AUX_PI', 3, { t: '1 Sd EV' });
  F('GUARDA', 'SENTINELA', 'BIA C - 12 Sd EV'); F('GUARDA', 'SENTINELA', '1ª BO - 4 Sd EV'); F('GUARDA', 'SENTINELA', 'DMSF - 2 Sd EV');
  E('RP', 'ATENDIMENTO', 'ATEND', 1); E('RP', 'ATENDIMENTO', 'ATEND', 2); E('RP', 'AUX ATENDIMENTO', 'AUX_ATEND');
  E('TURISMO', 'CONDUTOR DE TURISMO MILITAR', 'TURISMO', 1); E('TURISMO', 'CONDUTOR DE TURISMO MILITAR', 'TURISMO', 2);
  F('TURISMO', 'CONTROLE DE ACESSO A ESTRADA DO PICO', 'BIA C - 1 Sd EV', { dias: 'FDS' }); F('TURISMO', 'CONTROLE DE ACESSO A ESTRADA DO PICO', '1ª BO - 1 Sd EV', { dias: 'FDS' });
  E('PRAIA', 'SUPERVISOR', 'SUP_FBRB'); F('PRAIA', 'FISCAL DE PRAIA', 'BIA C - 2 Sd EV', { dias: 'FDS' }); F('PRAIA', 'FISCAL DE ESTACIONAMENTO', '1ª BO - 2 Sd EV', { dias: 'FDS' });
  T('SV SUBUNIDADES');
  E('1ª BO / 2ª BO', 'SGT DIA 1ª/2ª BO', 'SGT_DIA', 1); E('1ª BO / 2ª BO', 'CB DIA 2ª BO', 'CB_DIA', 1); F('1ª BO / 2ª BO', 'PLANTÃO RES MAT GP', '1ª BO - 3 Sd EV'); E('1ª BO / 2ª BO', 'CB DIA 1ª BO', 'CB_DIA', 2); F('1ª BO / 2ª BO', 'PLANTÃO ALJT 1ª BO', '1ª BO - 3 Sd EV');
  E('BIA C / DMSF', 'SGT DIA BIA C/DMSF', 'SGT_DIA', 2); E('BIA C / DMSF', 'CB DIA BIA C/DMSF', 'CB_DIA', 'U'); F('BIA C / DMSF', 'PLANTÃO ALJT BIA C', 'BIA C - 3 Sd EV');
  T('QG AD/1', P + '7h30');
  E('', 'OF DIA', 'OF_DIA_QG'); E('GUARDA QG', 'CMT GD', 'CMT_GD_QG'); E('GUARDA QG', 'CB GD', 'CB_GD_QG');
  E('GUARDA QG', 'SENTINELA (ARMADO CAL 12)', 'SD_GD_QG', 1); E('GUARDA QG', 'SENTINELA (ARMADO CAL 12)', 'SD_GD_QG', 2); E('GUARDA QG', 'SENTINELA (ARMADO CAL 12)', 'SD_GD_QG', 3);
  [['BIA C - 1 Sd EV'], ['1ª BO - 2 Sd EV'], ['1ª BO - 2 Sd EV'], ['DMSF - 3 Sd EV'], ['DMSF - 3 Sd EV'], ['DMSF - 3 Sd EV']].forEach(function (x, i) { if (i < 3) E('GUARDA QG', x[0], 'SD_GD_QG_DES', i + 1, { sose: 'SD_GD_QG', t: 'SD EV' }); else F('GUARDA QG', x[0], 'SD EV', { sose: 'SD_GD_QG' }); });
  T('POMN', P + '7h00', 'PRETA');
  E('', 'MOT AMBU GU', 'MOT_POMN', 1, { dias: 'PRETA' });
  [['PORTÃO SECUNDÁRIO 12h', 'POMN 12H', 'BIA C - 1 Sd EV'], ['PORTÃO SECUNDÁRIO 12h', 'POMN 12H', '1ª BO - 1 Sd EV'], ['PORTÃO PRIMÁRIO 24h', 'POMN 24H', ''], ['PORTÃO PRIMÁRIO 24h', 'POMN 24H', ''], ['PORTÃO PRIMÁRIO 24h', 'POMN 24H', '1ª BO - 1 Sd EV']].forEach(function (x, i) { E('GUARDA POMN', x[0], 'POMN', i + 1, { marca: x[1], dias: 'PRETA', t: x[2] }); });
  L.forEach(function (x, i) { PADRAO_['Prévia (linhas)'].push([(i + 1) * 10].concat(x)); });
})();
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
