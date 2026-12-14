/**
 * MÓDULO BRIGADA 1.0 — Modulo_VerdesGuarda.gs
 * Rodada única de "Sincronizar escalas de 3º Sgt (Sgt Dia, Gd e Praia)":
 *  1) limpa as marcas das versões antigas (uma vez);
 *  2) sincroniza as cores (regras em Modulo_Sinc3Sgt.gs; escreve só cores, inclusive no arquivo do Sgt Dia);
 *  3) atualiza a linha de efetivo abaixo de cada escala (Modulo_Efetivo.gs).
 * Roda no menu, no app, a cada alteração da planilha (no máx. 1x a cada 90 s) e no gatilho de 5 min.
 * Depende de Codigo.gs, Modulo_Previa.gs, Modulo_PreviaExt.gs, Modulo_Sinc3Sgt.gs e Modulo_Efetivo.gs.
 */

function nkVG_(s) { return semAcento_(String(s || '')).replace(/[^A-Z0-9]/g, ''); }

/** espera: ms para aguardar outra sincronização em andamento (gatilhos automáticos usam pouco; botões do menu e do app esperam mais) */
function sincronizarVerdesGuarda_(espera) {
  var lock = LockService.getScriptLock(); /* trava PRÓPRIA da sincronização: a trava do documento é a das trocas/solicitações, que não pode ficar esperando por esta rotina demorada */
  if (!lock.tryLock(espera || 3000)) return { pulou: true, pintados: 0, restaurados: 0, avisos: ['outra execução em andamento; tente de novo em instantes'] };
  try { return sincVerdesGuarda_(); } finally { lock.releaseLock(); }
}

function sincVerdesGuarda_() {
  var fase = 'início';
  try {
    return sincVerdesGuarda2_(function (f) { fase = f; });
  } catch (e) {
    throw new Error('[' + fase + '] ' + e.message + ' | ' + String(e.stack || '').split('\n').slice(0, 4).join(' > '));
  }
}

function sincVerdesGuarda2_(marca) {
  var avisos = [], r3 = { pintados: 0, restaurados: 0, porEscala: { sup: 0, qg: 0, cmt: 0, sgt: 0 }, pares: 0 }, ef = 0, limpas = 0;
  marca('limpeza das marcas antigas');
  try { limpas = s3LimparAntigas_(avisos); } catch (er) { avisos.push('Limpeza das marcas antigas: ' + er.message); }
  marca('cores');
  r3 = sinc3SgtCores_(avisos, marca);
  try { marca('efetivo dos blocos'); ef = efetivoBlocos_(avisos); } catch (er) { avisos.push('Efetivo dos blocos: ' + er.message); }
  return {
    pintados: r3.pintados, restaurados: r3.restaurados + limpas, avisos: avisos, alvos: r3.alvos, efetivo: ef,
    sp: { copiadas: r3.porEscala.sup, restauradas: 0, diag: { pares: r3.pares } }, porEscala: r3.porEscala
  };
}

/** menu "Sincronizar escalas de 3º Sgt (Sgt Dia, Gd e Praia)" */
function mnuSincronizar3Sgt() {
  var ui = SpreadsheetApp.getUi();
  try {
    var r = sincronizarVerdesGuarda_(40000), pe = r.porEscala || {};
    if (r.pulou) { ui.alert('Escalas de 3º Sgt', 'Já existe uma sincronização em andamento (gatilho automático). Tente de novo em instantes.', ui.ButtonSet.OK); return; }
    ui.alert('Escalas de 3º Sgt (Sgt Dia, Gd e Praia)',
      r.pintados + ' célula(s) pintada(s) (CMT GD QG: ' + (pe.qg || 0) + ' · CMT GD: ' + (pe.cmt || 0) + ' · Supervisor de Praia: ' + (pe.sup || 0) + ' · Sgt Dia: ' + (pe.sgt || 0) + '), ' + r.restaurados + ' restaurada(s).\n' +
      'Linhas de efetivo atualizadas: ' + (r.efetivo || 0) + '.' + (r.avisos.length ? '\n\nAvisos:\n- ' + r.avisos.join('\n- ') : ''), ui.ButtonSet.OK);
  } catch (e) { ui.alert('Escalas de 3º Sgt', 'ERRO: ' + e.message, ui.ButtonSet.OK); }
}
