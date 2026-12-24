/* gera o conteúdo do modelo (JSON) rodando a importação real no simulador. Os dados ficam fora do repositório */
const fs=require('fs'),vm=require('vm'),sim=require('./simulador'),s=sim(),c=vm.createContext(s.globais(s.externos));
vm.runInContext(fs.readFileSync(__dirname+'/../dist/Codigo.gs','utf8'),c);
const hx=c=>'#'+['red','green','blue'].map(k=>Math.round(255*((c||{})[k]||0)).toString(16).padStart(2,'0')).join('');
const [,,saida,ids,...arqs]=process.argv,I=JSON.parse(ids),chaves=['@ESCALA','@SGT','@ATEND','@MOT'];
arqs.forEach((p,i)=>{let d=JSON.parse(fs.readFileSync(p));d=d.content||d;const l=[];d.sheets.forEach(x=>{const h=new sim.Sh(null,x.properties.title);h.C=99;x.data[0].rowData.forEach((r,a)=>(r.values||[]).forEach((v,b)=>{const t=v.formattedValue??'',e=h.cel(a+1,b+1);e.v=/^\d+$/.test(t)?+t:t[0]==='='?'':t;if(v.effectiveFormat){e.bg=hx(v.effectiveFormat.backgroundColor);e.fg=hx((v.effectiveFormat.textFormat||{}).foregroundColor)}e.n=v.note||''}));l.push(h)});s.externos[I[i]]={getSheets:()=>l}});
c.IDS=Object.fromEntries(chaves.map((k,i)=>[k,I[i]]));c.livro=s.livro;
const r=vm.runInContext(`IDS_FONTES_=IDS;instalar_();var cfg=carregarConfig_(),r=importarMes_(cfg,2027,0),sh=livro.getSheetByName('Jan 2027'),M=lerMes_(cfg,'Jan 2027',lerGrade_(sh));
[['TURISMO',1,0],['ATEND',1,1]].forEach(function(x){sh.getRange(M.blocos[x[0]].vagasLin+1,COL.D1+x[1]).setValue(x[2])});
var x=atualizarMes_(cfg,sh,lerEstado_());gravarEstado_(x.estado);r.segunda=[x.n,x.formulas];var ms=lerMeses_(cfg);criarPrevia_(cfg,new Date(2027,0,1),ms);var v=validar_(cfg,ms);gravarValidacao_(v);r.val=v;r`,c);
console.log(JSON.stringify(r,null,1).slice(0,5000));
fs.writeFileSync(saida,JSON.stringify(s.livro.abas.map(h=>({n:h.n,oculta:h.oculta,larg:h.larg,merges:h.merges,bordas:h.bordas,fr:h.fr,fc:h.fc,ocultas:h.ocultas,c:Object.entries(h.c).map(([k,x])=>[...k.split(',').map(Number),x.v instanceof c.Date?{d:c.iso_(x.v)}:x.v,x.bg,x.fg,x.n,x.b?1:0,x.sz||11,x.al||'',x.nf||'',x.wr||0])}))));
