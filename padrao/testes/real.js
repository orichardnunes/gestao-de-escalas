/* roda o motor com os quadros reais baixados (caminhos por argumento; os dados NÃO vão para o repositório) */
const fs=require('fs'),vm=require('vm'),ctx=vm.createContext({console});
for(const f of ['1_Motor','2_Importador','3_Padrao'])vm.runInContext(fs.readFileSync(__dirname+'/../src/'+f+'.js','utf8'),ctx);
const hx=c=>'#'+['red','green','blue'].map(k=>Math.round(255*((c||{})[k]||0)).toString(16).padStart(2,'0')).join('');
const quad=s=>{const rows=s.data[0].rowData,w=Math.max(...rows.map(r=>(r.values||[]).length)),g={vals:[],bgs:[],fgs:[],notas:[]};
 for(const r of rows){const v=r.values||[],a=[[],[],[],[]];for(let i=0;i<w;i++){const x=v[i]||{},t=x.formattedValue??'';a[0].push(/^\d+$/.test(t)?+t:t);a[1].push(x.effectiveFormat?hx(x.effectiveFormat.backgroundColor):'#ffffff');a[2].push(hx(((x.effectiveFormat||{}).textFormat||{}).foregroundColor));a[3].push(x.note||'')}
 g.vals.push(a[0]);g.bgs.push(a[1]);g.fgs.push(a[2]);g.notas.push(a[3])}return g};
const ab={};process.argv.slice(3).forEach((p,i)=>{let d=JSON.parse(fs.readFileSync(p));d=d.content||d;d.sheets.forEach(s=>ab[['@ESCALA','@SGT','@ATEND','@MOT'][i]+'|'+(i?'':s.properties.title.replace('Jan','{Mmm}'))]=quad(s))});
Object.assign(ctx,{ab,out:{}});
vm.runInContext(`
var P=PADRAO_,am=P.Cores.slice(1).map(function(r){return{bg:r[5],fg:r[6]}}),cfg=lerConfig_(P,am);out.erros=cfg.erros;
var gente={},vagas={},av=[];
objetos_(P.Fontes).forEach(function(f){var id=f.PLANILHAID,Q=ab[id+'|'+(id==='@ESCALA'?f.ABA:'')];var r=importarQuadro_(cfg,Q,{escala:f.ESCALA,titulo:f.TITULODOQUADRO,colSu:f.COLSU,colGrad:f.COLGRAD,colNome:f.COLNOME,corServico:f.CORDESERVICO},2027,0);av=av.concat(r.avisos);if(r.gente)gente[f.ESCALA]=r.gente;if(r.vagas)vagas[f.ESCALA]=r.vagas;});
out.av=av;
function rodar(gente,vagas){if(vagas.ATEND==null)vagas.ATEND={1:1};(vagas.TURISMO||{})[1]=0;var X=gerarMes_(cfg,2027,0,gente,vagas),M=lerMes_(cfg,X.nome,X.G);
 return M}
var M=rodar(gente,vagas);
/* folgas: avalia as fórmulas geradas e compara com o número original */
var fs_=formulasMes_(cfg,M,false),V=M.G.vals.map(function(r){return r.slice()}),dif=[],tot=0;out.formulas=fs_;
fs_.forEach(function(x){var m=/^=([A-Z]+)(\\d+)(\\+1)?$/.exec(x.f);if(!m)return;var c=0;for(var i=0;i<m[1].length;i++)c=c*26+m[1].charCodeAt(i)-64;var n=V[+m[2]-1][c-1],val=typeof n==='number'?n+(m[3]?1:0):'';var o=M.G.vals[x.r][x.c];V[x.r][x.c]=val;if(typeof o==='number'){tot++;if(o!==val)dif.push([M.G.vals[x.r][0],M.G.vals[x.r][6],x.c-8,o,val]);}});
out.dif=dif;out.tot=tot;
out.adot=adotarVerdes_(cfg,M);var S=sincronizar_(cfg,M,{});out.sinc=S.n;S.mudancas.forEach(function(x){M.G.bgs[x.r][x.c]=x.bg;M.G.fgs[x.r][x.c]=x.fg;M.G.notas[x.r][x.c]=x.nota});
var S2=sincronizar_(cfg,M,S.estado);out.sinc2=S2.n;out.mud=S.mudancas.slice(0,400).map(function(x){return[M.G.vals[x.r][0],M.G.vals[x.r][6],x.c-8,x.bg]});out.estado=S.estado;
var meses={};meses[M.nome]=M;var ds=[];for(var d=1;d<=7;d++)ds.push(new Date(2027,0,d));
out.prev=montarPrevia_(cfg,meses,ds);out.val=validar_(cfg,meses);out.M={nome:M.nome,G:M.G};out.sug=sugerir_(cfg,M,'CMT_GD',7,14);
`,ctx);
const o=ctx.out;fs.writeFileSync(process.argv[2],JSON.stringify(o));
console.log('config',o.erros,'avisos import',o.av.length,o.av.slice(0,8));
console.log('folga iguais',o.tot-o.dif.length,'/',o.tot);const c={};o.dif.forEach(x=>c[x[0]]=(c[x[0]]||0)+1);console.log(c,JSON.stringify(o.dif.slice(0,25)));
console.log('adotados',o.adot,'sinc',o.sinc,o.sinc2);console.log(JSON.stringify(o.mud.slice(0,30)));
o.prev.forEach(l=>console.log((l.linha.grupo+' '+l.linha.rotulo).slice(0,34).padEnd(35),l.cel.slice(0,5).map(x=>x.t.slice(0,23).padEnd(24)).join('')));
console.log(o.val.length);const g={};o.val.forEach(v=>{const k=v.nivel+' '+v.msg.replace(/[A-Z]+\d+|\d+/g,'#').slice(0,60);(g[k]=g[k]||[]).push(v.msg)});Object.values(g).sort((a,b)=>b.length-a.length).slice(0,40).forEach(x=>console.log(x.length,x[0]));
console.log(JSON.stringify(o.sug));
