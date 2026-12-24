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
