/* imitação em memória do Google Sheets, só com o que o sistema usa */
const letras=L=>[...L].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0);
class Sh{constructor(b,n){Object.assign(this,{b,n,c:{},R:1000,C:26,oculta:false,larg:{},merges:[],bordas:[],fr:0,fc:0,ocultas:[]})}
 cel(r,c){return this.c[r+','+c]||(this.c[r+','+c]={v:'',bg:'#ffffff',fg:'#000000',n:''})}
 val(r,c,p=0){const v=(this.c[r+','+c]||{v:''}).v;if(typeof v!=='string'||v[0]!=='=')return v;if(p>400)throw Error('ciclo');let m;
  if(m=/^=([A-Z]+)(\d+)(\+1)?$/.exec(v)){const x=this.val(+m[2],letras(m[1]),p+1);if(m[3]&&typeof x==='string'&&x!=='')return'#VALUE!';return m[3]?(+x||0)+1:x}
  if(m=/^=([A-Z]+)(\d+)&"\/"&\(COUNTIF\(([A-Z]+)(\d+):[A-Z]+(\d+);0\)([+-]\d+)?\)$/.exec(v)){let n=0;for(let i=+m[4];i<=+m[5];i++)if(this.val(i,letras(m[3]),p+1)===0)n++;return this.val(+m[2],letras(m[1]),p+1)+'/'+(n+(+m[6]||0))}
  throw Error('fórmula não prevista: '+v)}
 getName(){return this.n}getMaxRows(){return this.R}getMaxColumns(){return this.C}insertRowsAfter(a,n){this.R+=n}insertColumnsAfter(a,n){this.C+=n}
 lim(i){let m=0;for(const k in this.c)if(this.c[k].v!=='')m=Math.max(m,+k.split(',')[i]);return m}getLastRow(){return this.lim(0)}getLastColumn(){return this.lim(1)}
 getRange(r,c,h=1,w=1){if(r+h-1>this.R||c+w-1>this.C)throw Error(this.n+': intervalo fora da grade '+[r,c,h,w]);return new Rg(this,r,c,h,w)}getDataRange(){return this.getRange(1,1,Math.max(1,this.getLastRow()),Math.max(1,this.getLastColumn()))}
 getRangeList(l){const s=this;const o={};for(const m of['setBackground','setFontColor'])o[m]=x=>{l.forEach(a=>{const q=/^([A-Z]+)(\d+)$/.exec(a);s.getRange(+q[2],letras(q[1]))[m](x)})};return o}
 clearContents(){for(const k in this.c)this.c[k].v=''}hideSheet(){this.oculta=true}setColumnWidth(c,w){this.larg[c]=w}setColumnWidths(c,n,w){for(let i=0;i<n;i++)this.larg[c+i]=w}setFrozenRows(n){this.fr=n}setFrozenColumns(n){this.fc=n}hideColumns(c,n){for(let i=0;i<n;i++)this.ocultas.push(c+i)}setHiddenGridlines(){}getActiveCell(){return this.getRange(1,1)}}
class Rg{constructor(s,r,c,h,w){Object.assign(this,{s,r,c,h,w})}
 get(f){return Array.from({length:this.h},(_,i)=>Array.from({length:this.w},(_,j)=>f(this.r+i,this.c+j)))}
 set(m,f){if(!Array.isArray(m)||m.length!==this.h||m.some(x=>x.length!==this.w))throw Error(this.s.n+': matriz '+m.length+'x'+(m[0]||[]).length+' em intervalo '+this.h+'x'+this.w);m.forEach((l,i)=>l.forEach((v,j)=>{if(v===undefined)throw Error('undefined em '+this.s.n+' '+[this.r+i,this.c+j]);f(this.s.cel(this.r+i,this.c+j),v)}));return this}
 todos(f){for(let i=0;i<this.h;i++)for(let j=0;j<this.w;j++)f(this.s.cel(this.r+i,this.c+j));return this}
 getValues(){return this.get((r,c)=>this.s.val(r,c))}getValue(){return this.s.val(this.r,this.c)}getDisplayValues(){return this.get((r,c)=>{const v=this.s.val(r,c);return v instanceof Date?String(v.getDate()):String(v)})}
 getFormulas(){return this.get((r,c)=>{const v=(this.s.c[r+','+c]||{v:''}).v;return typeof v==='string'&&v[0]==='='?v:''})}
 getBackgrounds(){return this.get((r,c)=>(this.s.c[r+','+c]||{bg:'#ffffff'}).bg)}getFontColors(){return this.get((r,c)=>(this.s.c[r+','+c]||{fg:'#000000'}).fg)}getNotes(){return this.get((r,c)=>(this.s.c[r+','+c]||{n:''}).n)}
 getRow(){return this.r}setValues(m){return this.set(m,(x,v)=>x.v=v)}setValue(v){return this.todos(x=>x.v=v)}setBackgrounds(m){return this.set(m,(x,v)=>x.bg=v)}setFontColors(m){return this.set(m,(x,v)=>x.fg=v)}setNotes(m){return this.set(m,(x,v)=>x.n=v)}
 setBackground(v){return this.todos(x=>x.bg=v)}setFontColor(v){return this.todos(x=>x.fg=v)}setNote(v){return this.todos(x=>x.n=v)}setFontWeight(v){return this.todos(x=>x.b=v==='bold')}setFontFamily(){return this}setFontSize(v){return this.todos(x=>x.sz=v)}setHorizontalAlignment(v){return this.todos(x=>x.al=v)}setVerticalAlignment(){return this}setNumberFormat(v){return this.todos(x=>x.nf=v)}setWrap(){return this.todos(x=>x.wr=1)}
 setBorder(...a){this.s.bordas.push([this.r,this.c,this.h,this.w,a[6]]);return this}merge(){this.s.merges.push([this.r,this.c,this.h,this.w]);return this}mergeVertically(){return this.merge()}}
module.exports=function(){const b={abas:[],getSheets(){return[...this.abas]},getSheetByName(n){return this.abas.find(s=>s.n===n)||null},insertSheet(n){if(this.getSheetByName(n))throw Error('aba repetida '+n);const s=new Sh(this,n);this.abas.push(s);return s},setActiveSheet(){}};
 const lock={tryLock:()=>true,releaseLock(){}},cache={};return{livro:b,externos:{},Sh,globais(ext){return{console,Date,SpreadsheetApp:{getActiveSpreadsheet:()=>b,openById:id=>{if(!ext[id])throw Error('sem permissão');return ext[id]},BorderStyle:{SOLID:1}},LockService:{getScriptLock:()=>lock,getDocumentLock:()=>lock},CacheService:{getScriptCache:()=>({get:k=>cache[k]||null,put:(k,v)=>cache[k]=v,remove:k=>delete cache[k]})},Utilities:{sleep(){}},Session:{getActiveUser:()=>({getEmail:()=>'a'}),getEffectiveUser:()=>({getEmail:()=>'a'})}}}}};
module.exports.Sh=Sh;
