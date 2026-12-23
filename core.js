/* Sustituye al servidor app.py: responde a las mismas llamadas /api/* dentro del navegador
   y sincroniza banco + historial con Google Drive. */
(()=>{
/* explicación v2: alguna línea «✔ X.» (puede llevar delante «Ampliación (…):») */
const V2=t=>/(^|\n)[^\n✔]{0,120}✔\s*[A-D][.)]/.test(t||''),LET='ABCD',Z={},SES=new Map(),Err=m=>new Error(m),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const CFG0={bloques:{COM:{nombre:"Materias comunes",temas:"COM-01..COM-12",preguntas_examen:25},A:{nombre:"A) Administracion geografica",temas:"ESP-01..ESP-06",preguntas_examen:6},B:{nombre:"B) Geodesia y Geofisica",temas:"ESP-07..ESP-29",preguntas_examen:23},C:{nombre:"C) Geoinformacion / Observacion y Topografia",temas:"ESP-30..ESP-51",preguntas_examen:23},D:{nombre:"D) Cartografia y TIG",temas:"ESP-52..ESP-74",preguntas_examen:23}},examen:{opciones:4,penalizacion_por_error:0.3333333,puntos_maximos:20,puntos_aprobado:10,minutos:180}};
let tok=null;try{const t=JSON.parse(sessionStorage.getItem('qz_tok')||'null');if(t&&t.exp>Date.now()+6e4)tok=t.v}catch(e){}
const ponTok=(v,seg)=>{tok=v;try{v?sessionStorage.setItem('qz_tok',JSON.stringify({v,exp:Date.now()+(seg||3500)*1e3})):sessionStorage.removeItem('qz_tok')}catch(e){}};
const hsh=t=>{let h=2166136261;for(let i=0;i<t.length;i++){h^=t.charCodeAt(i);h=Math.imul(h,16777619)}return(h>>>0).toString(36)+'.'+t.length};
const espera=ms=>new Promise(r=>setTimeout(r,ms));
// ---------- almacenamiento local (IndexedDB)
const DB=new Promise((ok,ko)=>{const r=indexedDB.open('quiz',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=ko});
const kget=async k=>{const d=await DB;return new Promise(ok=>{const q=d.transaction('kv').objectStore('kv').get(k);q.onsuccess=()=>ok(q.result)})};
const kset=async(k,v)=>{const d=await DB;return new Promise(ok=>{const t=d.transaction('kv','readwrite');t.objectStore('kv').put(v,k);t.oncomplete=ok})};
const guardar0=()=>Promise.all(['set','banco','config','mine','otros','dirty','est','rev','revOtros','borr'].map(k=>kset(k,Z[k])));
const guardar=async()=>{await guardar0();if(typeof programa=='function'&&tok&&!SY.on)programa()};
// ---------- utilidades (mismas reglas que app.py)
const norm=t=>String(t).normalize('NFKD').replace(/[^\x00-\x7f]/g,'').toLowerCase().replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
const codTema=t=>{t=String(t).trim().toUpperCase().replace(/_/g,'-').replace(/ /g,'-');const m=t.match(/^(COM|ESP)?-?(\d{1,2})$/);return m?`${m[1]||'ESP'}-${String(+m[2]).padStart(2,'0')}`:t};
const rango=txt=>{const[a,b]=txt.split('..').map(codTema),p=a.split('-')[0],r=[];for(let n=+a.slice(-2);n<=+b.slice(-2);n++)r.push(`${p}-${String(n).padStart(2,'0')}`);return r};
const normC=c=>{if(Number.isInteger(c)&&c>=1&&c<=4)return c-1;c=String(c).trim().toUpperCase();if(c&&LET.includes(c))return LET.indexOf(c);if(c&&'1234'.includes(c))return +c-1;throw Err(`'correcta' debe ser A-D (o 1-4), no ${c}`)};
const idP=async(t,e)=>t+'-'+[...new Uint8Array(await crypto.subtle.digest('SHA-1',new TextEncoder().encode(norm(e))))].map(b=>b.toString(16).padStart(2,'0')).join('').slice(0,8);
const limpia=v=>String(v||'').replace(/\s+/g,'').replace(/^https?:\/\//i,'').replace(/\/+$/,'');
const cmp=(a,b)=>a<b?-1:a>b?1:0;
let DUPS=new Set();
async function recargar(){const pr=[],av=[],vistas={},mapa={},EXP=[];DUPS=new Set();
 for(const[b,d]of Object.entries(Z.config.bloques))for(const t of rango(d.temas))mapa[t]=b;
 for(const f of Object.keys(Z.banco).sort()){let datos;try{datos=JSON.parse(Z.banco[f])}catch(e){av.push(`${f}: JSON no valido (${e.message})`);continue}
  let def={},lista=datos;if(!Array.isArray(datos)){def={...datos};delete def.preguntas;lista=datos.preguntas||[]}
  /* archivo solo de explicaciones (id + explicacion, sin opciones), p. ej. las de los exámenes oficiales: se aplica después */
  if(lista.length&&lista.every(q=>q&&q.id&&q.explicacion&&!q.opciones)){EXP.push([f,lista]);continue}
  for(const[k,p0]of lista.entries()){const donde=`${f} #${k+1}`,p={...def,...p0};if(p.activa===false)continue;
   try{const tema=codTema(p.tema),ops=p.opciones;
    if(!ops||ops.length!=4||new Set(ops.map(o=>String(o).trim().toLowerCase().replace(/\s+/g,' '))).size!=4)throw Err('necesita 4 opciones distintas');
    if(!String(p.enunciado||'').trim())throw Err('enunciado vacio');
    const cor=normC(p.correcta);if(!mapa[tema])throw Err('tema desconocido '+tema);
    const id=p.id||await idP(tema,p.enunciado);
    /* duplicada (mismo tema y enunciado en dos archivos): se queda la que trae la explicación por opción (✔/✘) */
    if(vistas[id]){const j=pr.findIndex(x=>x.id===id),nueva=V2(p.explicacion),vieja=j>=0&&V2(pr[j].explicacion);
     if(j>=0&&nueva&&!vieja){av.push(`${vistas[id]}: sustituida por ${donde}, que trae la explicación por opción`);pr.splice(j,1);DUPS.add(vistas[id].split(' #')[0])}
     else{av.push(`${donde}: duplicada de ${vistas[id]} (se ignora)`);DUPS.add(f);continue}}vistas[id]=donde;
    pr.push({src:f,id,tema,bloque:mapa[tema],pagina:p.pagina,enunciado:String(p.enunciado).trim(),opciones:ops.map(o=>String(o).trim()),correcta:cor,explicacion:p.explicacion||'',oficial:p.oficial?String(p.oficial):'',nota:p.nota?String(p.nota):'',img:typeof p.img=='string'&&p.img.startsWith('data:image/')?p.img:''})
   }catch(e){av.push(`${donde}: ${e.message}`)}}}
 /* explicaciones sueltas: primero los archivos grandes y después los pequeños (más concretos, p. ej. COM.json del temario 2026), que mandan */
 const OV={};EXP.sort((a,b)=>b[1].length-a[1].length);const porId=new Map(pr.map(q=>[q.id,q]));
 for(const[f,l]of EXP){let k=0;for(const e of l){const q=porId.get(e.id);if(!q)continue;if(e.correcta!=null){try{if(normC(e.correcta)!==q.correcta){av.push(`${f}: ${e.id} trae otra respuesta (${e.correcta}); no se aplica`);continue}}catch(x){continue}}q.explicacion=String(e.explicacion);k++}OV[f]=k}
 Z.pregs=pr;Z.avisos=av;Z.mapa=mapa;
 /* uso de cada archivo de banco: cuántas de sus preguntas se usan y cuántas traen ✔/✘ */
 const U={};for(const f of Object.keys(Z.banco)){let n=0;try{const d=JSON.parse(Z.banco[f]);n=(Array.isArray(d)?d:d.preguntas||[]).length}catch{}U[f]={n,us:0,v2:0,ov:OV[f]}}
 for(const q of pr){const u=U[q.src];if(u){u.us++;if(V2(q.explicacion))u.v2++}}Z.usoB=U}
// ---------- historial: unión de los ficheros de todos los dispositivos
const hists=()=>[Z.mine,...Object.values(Z.otros)];
const sesionesTodas=()=>{const m=new Map();hists().forEach(h=>(h.sesiones||[]).forEach(s=>m.set(s.id||s.fecha+'|'+s.tipo,s)));return[...m.values()].sort((a,b)=>cmp(a.fecha,b.fecha))};
function histPreg(){const h={};hists().forEach(x=>{for(const[id,v]of Object.entries(x.base||{}))if(!h[id]||v.aciertos+v.fallos>h[id].aciertos+h[id].fallos)h[id]={...v}});
 const det={};for(const s of sesionesTodas())for(const d of s.detalle||[]){if(d.marca==null)continue;const x=det[d.id]??={aciertos:0,fallos:0,ultimo:null};if(d.marca===d.cor){x.aciertos++;x.ultimo='acierto'}else{x.fallos++;x.ultimo='fallo'}}
 return{...h,...det}}
// ---------- selección
function elegir(pool,n,h){const sh=a=>{for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
 if(n>=pool.length)return sh([...pool]);const w=p=>{const x=h[p.id];return !x?2:x.ultimo=='fallo'?3:x.ultimo=='acierto'?.7:1.5},rest=[...pool],res=[];
 while(res.length<n&&rest.length){let r=Math.random()*rest.reduce((s,p)=>s+w(p),0),i=0;for(;i<rest.length-1;i++){r-=w(rest[i]);if(r<=0)break}res.push(rest.splice(i,1)[0])}return res}
/* Test de varios temas: cada tema aporta preguntas en proporción a las que ha tenido en los exámenes oficiales */
function reparto(pool,n,h){const g={};pool.forEach(p=>(g[p.tema]??=[]).push(p));const ts=Object.keys(g);if(ts.length<2||n>=pool.length)return elegir(pool,n,h);
 const of={};Z.pregs.forEach(p=>{if(p.oficial)of[p.tema]=(of[p.tema]||0)+1});let w=Object.fromEntries(ts.map(t=>[t,of[t]||0]));if(!ts.some(t=>w[t]))w=Object.fromEntries(ts.map(t=>[t,g[t].length]));
 const q=Object.fromEntries(ts.map(t=>[t,0]));let falta=n;
 while(falta>0){const act=ts.filter(t=>q[t]<g[t].length&&w[t]>0);const libres=act.length?act:ts.filter(t=>q[t]<g[t].length);if(!libres.length)break;
  const W=libres.reduce((a,t)=>a+(w[t]||1),0),ex=libres.map(t=>({t,x:falta*(w[t]||1)/W}));let dado=0;
  ex.forEach(e=>{const k=Math.min(Math.floor(e.x),g[e.t].length-q[e.t]);q[e.t]+=k;dado+=k;e.r=e.x-Math.floor(e.x)});
  ex.sort((a,b)=>b.r-a.r||(w[b.t]||1)-(w[a.t]||1));for(const e of ex){if(falta-dado<=0)break;if(q[e.t]<g[e.t].length){q[e.t]++;dado++}}
  falta-=dado}
 const res=ts.flatMap(t=>elegir(g[t],q[t],h));for(let i=res.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[res[i],res[j]]=[res[j],res[i]]}return res}
const prep=p=>{const o=[0,1,2,3].sort(()=>Math.random()-.5);return{...p,ops:o.map(i=>p.opciones[i]),cor:o.indexOf(p.correcta),ord:o}};
// ---------- API (mismos formatos que app.py)
const anios=p=>[...new Set((p.oficial||'').split('·').map(r=>r.trim().split('/')[0]).filter(Boolean))];
function aInfo(){const cont={},cof={},yrs={},cfa={},h=histPreg();Z.pregs.forEach(p=>{cont[p.tema]=(cont[p.tema]||0)+1;if(h[p.id]?.ultimo=='fallo')cfa[p.tema]=(cfa[p.tema]||0)+1;if(p.oficial){cof[p.tema]=(cof[p.tema]||0)+1;anios(p).forEach(y=>yrs[y]=(yrs[y]||0)+1)}});const bloques={};
 for(const[b,d]of Object.entries(Z.config.bloques))bloques[b]={...d,n:Z.pregs.filter(p=>p.bloque==b).length};
 return{total:Z.pregs.length,oficiales:Z.pregs.filter(p=>p.oficial).length,anios:yrs,bloques,examen:Z.config.examen,avisos:Z.avisos,temas:Object.entries(Z.mapa).sort((x,y)=>cmp(x[0],y[0])).map(([t,b])=>({t,bloque:b,n:cont[t]||0,of:cof[t]||0,fa:cfa[t]||0})),falladas:Z.pregs.filter(p=>h[p.id]?.ultimo=='fallo').length}}
function aStart(b){const h=histPreg(),cfg=Z.config,tipo=b.tipo,solo=b.origen=='oficiales',OFo=p=>!solo||!!p.oficial,TS=Array.isArray(b.temas)?new Set(b.temas.map(codTema)):null,OF=p=>OFo(p)&&(!TS||TS.has(p.tema)),SUF=TS?' · temas estudiados':'';let modo=b.modo||'estudio',titulo,lista=[],limite=null;const n=parseInt(b.n)||20;
 if(tipo=='anio'){const y=String(b.anio),num=p=>{const r=(p.oficial||'').split('·').map(x=>x.trim()).find(x=>x.split('/')[0]==y);return r?+r.split('/')[1]:null};
  lista=Z.pregs.filter(p=>num(p)!=null).sort((a,c)=>num(a)-num(c));modo='examen';titulo='Examen real '+y;limite=Math.round(cfg.examen.minutos*60*lista.length/100)}
 else if(tipo=='simulacro'){modo='examen';titulo=solo?'Simulacro solo con preguntas de examen':'Simulacro oficial';limite=cfg.examen.minutos*60;
  if(!TS){for(const[blq,d]of Object.entries(cfg.bloques))lista.push(...elegir(Z.pregs.filter(p=>p.bloque==blq&&OF(p)),d.preguntas_examen,h))}
  else{/* solo temas estudiados: mismas 100 preguntas, repartidas por el peso oficial de los bloques que tienen temas estudiados (resto mayor) y, dentro de cada bloque, en proporción a las preguntas de examen de cada tema */
   const tot=Object.values(cfg.bloques).reduce((a,d)=>a+d.preguntas_examen,0),bl=Object.entries(cfg.bloques).map(([k,d])=>({k,w:d.preguntas_examen,pool:Z.pregs.filter(p=>p.bloque==k&&OF(p))})).filter(x=>x.pool.length);
   if(!bl.length)throw Err('No hay preguntas de los temas estudiados');let W=bl.reduce((a,x)=>a+x.w,0),falta=Math.min(tot,bl.reduce((a,x)=>a+x.pool.length,0));
   bl.forEach(x=>{x.q=0});while(falta>0){const act=bl.filter(x=>x.q<x.pool.length);if(!act.length)break;W=act.reduce((a,x)=>a+x.w,0);const exa=act.map(x=>({x,v:falta*x.w/W}));let dado=0;exa.forEach(e=>{const f=Math.min(Math.floor(e.v),e.x.pool.length-e.x.q);e.x.q+=f;dado+=f;e.r=e.v-Math.floor(e.v)});
    if(!dado){exa.sort((a,c)=>c.r-a.r||c.x.w-a.x.w);for(const e of exa){if(dado>=falta)break;if(e.x.q<e.x.pool.length){e.x.q++;dado++}}}falta-=dado}
   for(const x of bl)lista.push(...reparto(x.pool,x.q,h));const nn=lista.length;limite=Math.round(cfg.examen.minutos*60*nn/tot)}
  titulo+=SUF}
 else{let pool;if(tipo=='aleatorio'){pool=Z.pregs;titulo='Aleatorias'}else if(tipo=='falladas'){pool=Z.pregs.filter(p=>h[p.id]?.ultimo=='fallo');titulo='Falladas'}
  else{const sel=new Set((b.seleccion||[]).map(codTema));pool=Z.pregs.filter(p=>sel.has(p.tema));titulo=sel.size>0&&sel.size<=3?'Tema '+[...sel].sort().join(', '):sel.size+' temas'}
  pool=pool.filter(OF);if(solo)titulo='🏛️ '+titulo+' · solo de examen';titulo+=SUF;if(!pool.length)throw Err(TS?'No hay preguntas de los temas estudiados':'No hay preguntas');
  lista=tipo=='temas'?reparto(pool,n>0?n:pool.length,h):elegir(pool,n>0?n:pool.length,h);limite=Math.round(cfg.examen.minutos*60*lista.length/100)}
 if(!lista.length)throw Err('No hay preguntas para esa seleccion.');
 const qs=lista.map(prep),sid=crypto.randomUUID();SES.set(sid,{titulo,modo,qs,t0:Date.now()});
 return{sid,titulo,modo,limite,qs:qs.map(q=>({id:q.id,tema:q.tema,pagina:q.pagina,enunciado:q.enunciado,ops:q.ops,oficial:q.oficial,nota:q.nota,img:q.img}))}}
function aAnswer(b){const s=SES.get(b.sid);if(!s)throw Err('Sesion no encontrada');const q=s.qs[+b.i];return{cor:q.cor,explicacion:q.explicacion,ord:q.ord}}
function resumen(s,i){const ex=Z.config.examen,n=s.aciertos+s.errores+s.blancos;return{i,fecha:s.fecha,tipo:s.tipo,modo:s.modo,n,aciertos:s.aciertos,errores:s.errores,blancos:s.blancos,minutos:s.minutos,nota:s.nota,pct:n?Math.round(1000*s.aciertos/n)/10:0,apto:s.nota>=ex.puntos_aprobado,detalle:!!(s.detalle&&s.detalle.length),reto:!!s.reto||/^Reto /.test(s.tipo||'')}}
async function aFinish(b){const s=SES.get(b.sid);if(!s)throw Err('Sesion no encontrada');SES.delete(b.sid);const ex=Z.config.examen,rr=b.respuestas||[],k=Math.min(s.qs.length,rr.length),rs=s.qs.slice(0,k).map((p,i)=>[p,rr[i]]);
 const ac=rs.filter(([p,m])=>m!=null&&m==p.cor).length,er=rs.filter(([p,m])=>m!=null&&m!=p.cor).length,bl=rs.filter(([p,m])=>m==null).length,n=rs.length||1;
 const nota=+(Math.max(0,ac-er*ex.penalizacion_por_error)*ex.puntos_maximos/n).toFixed(2);
 const detalle=rs.map(([p,m])=>({id:p.id,tema:p.tema,pagina:p.pagina,enunciado:p.enunciado,ops:p.ops,cor:p.cor,ord:p.ord,marca:m??null,expl:p.explicacion,oficial:p.oficial||'',nota:p.nota||'',img:p.img||''}));
 const ses={id:crypto.randomUUID(),fecha:new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,19),tipo:s.titulo,modo:s.modo,aciertos:ac,errores:er,blancos:bl,nota,minutos:+((Date.now()-s.t0)/6e4).toFixed(1),detalle};
 Z.mine.sesiones.push(ses);await guardar();
 const por={};for(const[p,m]of rs){const d=por[p.tema]??={tema:p.tema,ac:0,er:0,bl:0};d[m==null?'bl':m==p.cor?'ac':'er']++}
 if(tok)programa(3e3);
 return{sesion:resumen(ses,sesionesTodas().indexOf(ses)),detalle,por_tema:Object.values(por).sort((x,y)=>cmp(x.tema,y.tema))}}
const aSesiones=()=>sesionesTodas().map((s,i)=>resumen(s,i));
function aSesion(i){const l=sesionesTodas();if(!(i>=0&&i<l.length))throw Err('Intento no encontrado');return{sesion:resumen(l[i],i),detalle:l[i].detalle||[]}}
function aStats(){const h=histPreg(),tabla=[],bl={};
 for(const[b,d]of Object.entries(Z.config.bloques))bl[b]={bloque:b,nombre:d.nombre,n:0,vistas:0,ac:0,fa:0};
 for(const[t,b]of Object.entries(Z.mapa).sort((x,y)=>cmp(x[0],y[0]))){let ac=0,fa=0,vistas=0;const ps=Z.pregs.filter(p=>p.tema==t);
  for(const p of ps){const x=h[p.id];if(x){ac+=x.aciertos;fa+=x.fallos;vistas++}}
  tabla.push({tema:t,bloque:b,n:ps.length,vistas,ac,fa,pct:ac+fa?Math.round(100*ac/(ac+fa)):null,nt:ac+fa?Math.round(100*Math.max(0,ac-fa*Z.config.examen.penalizacion_por_error)/(ac+fa)):null});const r=bl[b];r.n+=ps.length;r.vistas+=vistas;r.ac+=ac;r.fa+=fa}
 for(const r of Object.values(bl)){r.pct=r.ac+r.fa?Math.round(100*r.ac/(r.ac+r.fa)):null;r.nt=r.ac+r.fa?Math.round(100*Math.max(0,r.ac-r.fa*Z.config.examen.penalizacion_por_error)/(r.ac+r.fa)):null}
 const ses=aSesiones(),dias=new Set(ses.map(s=>s.fecha.slice(0,10))),f=d=>new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10);
 let racha=0,d=new Date();if(!dias.has(f(d)))d=new Date(d-864e5);while(dias.has(f(d))){racha++;d=new Date(d-864e5)}
 const tests=ses.filter(s=>!s.reto),tot=ses.reduce((a,s)=>a+s.n,0),tac=ses.reduce((a,s)=>a+s.aciertos,0),ul=tests.slice(-5).map(s=>s.nota),hv=Object.values(h);
 let ga=0,gf=0,oa=0,of=0,ov=0;for(const p of Z.pregs){const x=h[p.id];if(!x)continue;ga+=x.aciertos;gf+=x.fallos;if(p.oficial){oa+=x.aciertos;of+=x.fallos;ov++}}
 return{acierto_gen:ga+gf?Math.round(1000*ga/(ga+gf))/10:null,acierto_of:oa+of?Math.round(1000*oa/(oa+of))/10:null,of_vistas:ov,of_total:Z.pregs.filter(p=>p.oficial).length,por_tema:tabla,por_bloque:Object.values(bl),sesiones:ses,tests,racha,pct_global:tot?Math.round(1000*tac/tot)/10:null,nota_media5:ul.length?+(ul.reduce((a,b)=>a+b,0)/ul.length).toFixed(2):null,nota_of5:(()=>{const ST=sesionesTodas(),ex=Z.config.examen;let A=0,E=0,N=0;for(const t of tests.slice(-5))for(const d of (ST[t.i]?.detalle||[]))if(d.oficial){N++;if(d.marca==null)continue;d.marca===d.cor?A++:E++}return N?+(Math.max(0,A-E*ex.penalizacion_por_error)*ex.puntos_maximos/N).toFixed(2):null})(),nota_of5_n:tests.slice(-5).reduce((a,t)=>a+((sesionesTodas()[t.i]?.detalle||[]).filter(d=>d.oficial).length),0),dominadas:hv.filter(x=>x.ultimo=='acierto').length,falladas:hv.filter(x=>x.ultimo=='fallo').length}}
window.api=async(p,b)=>{await ready;const[ruta,qs]=p.split('?'),q=new URLSearchParams(qs||'');
 const fn={info:aInfo,stats:aStats,sesiones:aSesiones,sesion:()=>aSesion(+(q.get('i')??-1)),start:()=>aStart(b||{}),answer:()=>aAnswer(b||{}),finish:()=>aFinish(b||{})}[ruta];
 if(!fn)throw Err('No encontrado');return JSON.parse(JSON.stringify(await fn()))};
// ---------- Google Drive
const gsi=()=>window.google?.accounts?Promise.resolve():new Promise((ok,ko)=>{const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.onload=ok;s.onerror=()=>ko(Err('Sin conexion'));document.head.appendChild(s)});
const D='https://www.googleapis.com/drive/v3/files';
const dapi=async(u,o={})=>{let ult;for(let i=0;i<3;i++){let r;try{r=await fetch(u,{...o,headers:{Authorization:'Bearer '+tok,...(o.headers||{})}})}catch(e){ult=Err('Sin conexión con Drive (failed to fetch)');await espera(800*(i+1)*(i+1));continue}
  if(r.ok)return o.raw?r:r.json();ult=Err('Drive '+r.status);if(!(r.status>=500||r.status==429||(r.status==403&&i==0)))throw ult;await espera(800*(i+1)*(i+1))}throw ult};
async function carpeta(){const r=await dapi(`${D}?q=${encodeURIComponent("name='QuizTopografia' and mimeType='application/vnd.google-apps.folder' and trashed=false")}&fields=files(id)`);
 return r.files[0]?.id||(await dapi(D,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'QuizTopografia',mimeType:'application/vnd.google-apps.folder'})})).id}
async function subir(fid,name,text,lst){const ex=lst.find(f=>f.name==name),fd=new FormData();fd.append('metadata',new Blob([JSON.stringify({name,...(ex?{}:{parents:[fid]})})],{type:'application/json'}));fd.append('file',new Blob([text],{type:'application/json'}));
 const r=await dapi(`https://www.googleapis.com/upload/drive/v3/files${ex?'/'+ex.id:''}?uploadType=multipart&fields=id,name,md5Checksum,modifiedTime`,{method:ex?'PATCH':'POST',body:fd});
 (Z.set.ver??={})[name]=r.md5Checksum||r.modifiedTime||'';(Z.set.up??={})[name]=hsh(text);return r}
/* «empezar de cero»: r={t, que:{bancos,estudio,tests,progreso}} */
function limpiar(r){const q=r.que||{};
 if(q.bancos)for(const n of Object.keys(Z.banco))if(!Z.dirty['banco-'+n])delete Z.banco[n];
 if(q.estudio)for(const n of Object.keys(Z.est))if(!Z.dirty['est-'+n])delete Z.est[n];
 if(q.tests){Z.mine={dev:Z.set.dev,sesiones:(Z.mine.sesiones||[]).filter(x=>new Date(x.fecha).getTime()>r.t),base:{}};Z.otros={}}
 if(q.progreso){Z.rev={dev:Z.set.dev,log:(Z.rev.log||[]).filter(e=>e.t>r.t),notas:{},cfg:Z.rev.cfg,pos:{}};Z.revOtros={}}
 Z.set.resetVisto=r.t}
async function sync(){if(!tok){if(!Z.set.clientId)throw Err('Falta el ID de cliente de Google');await gsi();
  await new Promise((ok,ko)=>google.accounts.oauth2.initTokenClient({client_id:limpia(Z.set.clientId),scope:'https://www.googleapis.com/auth/drive.file',callback:r=>r.access_token?(ponTok(r.access_token,r.expires_in),ok()):ko(Err(r.error||'Acceso denegado'))}).requestAccessToken({prompt:Z.set.yaCon?'':'select_account'}))}Z.set.yaCon=1;
 try{const fid=await carpeta();let lst=(await dapi(`${D}?q=${encodeURIComponent(`'${fid}' in parents and trashed=false`)}&fields=files(id,name,md5Checksum,modifiedTime)&pageSize=1000`)).files;const V=Z.set.ver??={},ver=f=>f.md5Checksum||f.modifiedTime||'';const mio='hist-'+Z.set.dev+'.json';
  const rf=lst.find(f=>f.name=='reset.json');
  if(rf&&!Z.dirty['reset.json']){const r=JSON.parse(await(await dapi(`${D}/${rf.id}?alt=media`,{raw:1})).text());if(r.t>(Z.set.resetVisto||0))limpiar(r)}
  for(const f of lst){const n=f.name;if(!Z.dirty[n]&&((Z.borr['*bancos']&&n.startsWith('banco-'))||(Z.borr['*estudio']&&n.startsWith('est-'))||(Z.borr['*tests']&&/^hist-.*\.json$/.test(n)&&n!=mio)||(Z.borr['*progreso']&&/^rev-.*\.json$/.test(n)&&n!='rev-'+Z.set.dev+'.json')))Z.borr[n]=1}
  for(const f of lst.filter(f=>Z.borr[f.name]))await dapi(`${D}/${f.id}`,{method:'DELETE',raw:1});
  lst=lst.filter(f=>!Z.borr[f.name]);
  /* archivos con el mismo nombre repetidos en Drive: se deja uno (en bancos, el que trae más ✔/✘; si empatan, el más reciente) y se borran los demás */
  {const G={};for(const f of lst)(G[f.name]??=[]).push(f);
   for(const[n,fs]of Object.entries(G)){if(fs.length<2)continue;let keep=fs[0];
    if(!Z.dirty[n]){const sc=[];for(const f of fs){let s=0;if(n.startsWith('banco-')){try{s=(JSON.parse(await(await dapi(`${D}/${f.id}?alt=media`,{raw:1})).text()).preguntas||[]).filter(q=>V2(q.explicacion)).length}catch(e){s=-1}}sc.push({f,s,m:f.modifiedTime||''})}
     sc.sort((a,b)=>b.s-a.s||(b.m>a.m?1:b.m<a.m?-1:0));keep=sc[0].f}
    for(const f of fs)if(f!==keep)await dapi(`${D}/${f.id}`,{method:'DELETE',raw:1});
    Z.dupDrive=(Z.dupDrive||0)+fs.length-1;lst=lst.filter(f=>f.name!==n||f===keep);delete V[n]}}
  const enDrive=new Set(lst.filter(f=>!Z.borr[f.name]).map(f=>f.name));Z.borr={};
  for(const n of Object.keys(Z.est))if(!enDrive.has('est-'+n)&&!Z.dirty['est-'+n])delete Z.est[n];
  for(const n of Object.keys(Z.banco))if(!enDrive.has('banco-'+n)&&!Z.dirty['banco-'+n])delete Z.banco[n];
  for(const n of Object.keys(Z.otros))if(!enDrive.has(n))delete Z.otros[n];
  for(const n of Object.keys(Z.revOtros))if(!enDrive.has(n))delete Z.revOtros[n];
  const tengo=n=>n.startsWith('banco-')?n.slice(6) in Z.banco:n.startsWith('est-')?n.slice(4) in Z.est:/^hist-/.test(n)?n in Z.otros:/^rev-/.test(n)?n in Z.revOtros:n=='config.json';
  const baja=lst.filter(f=>enDrive.has(f.name)&&f.name!='reset.json'&&f.name!=mio&&f.name!='rev-'+Z.set.dev+'.json'&&!Z.dirty[f.name]&&!(V[f.name]&&V[f.name]==ver(f)&&tengo(f.name)));
  for(let i=0;i<baja.length;i+=4)await Promise.all(baja.slice(i,i+4).map(async f=>{const t=await(await dapi(`${D}/${f.id}?alt=media`,{raw:1})).text();
   if(f.name.startsWith('banco-'))Z.banco[f.name.slice(6)]=t;else if(f.name=='config.json')Z.config=JSON.parse(t);else if(/^hist-.*\.json$/.test(f.name))Z.otros[f.name]=JSON.parse(t);else if(f.name.startsWith('est-'))Z.est[f.name.slice(4)]=t;else if(/^rev-.*\.json$/.test(f.name))Z.revOtros[f.name]=JSON.parse(t);V[f.name]=ver(f)}));
  for(const n of Object.keys(Z.dirty))await subir(fid,n,n=='config.json'?JSON.stringify(Z.config):n=='reset.json'?JSON.stringify(Z.set.reset):n.startsWith('est-')?Z.est[n.slice(4)]:Z.banco[n.slice(6)],lst);
  const U=Z.set.up??={};for(const[n,t]of[[mio,JSON.stringify(Z.mine)],['rev-'+Z.set.dev+'.json',JSON.stringify(Z.rev)]])if(U[n]!=hsh(t)||!lst.some(f=>f.name==n))await subir(fid,n,t,lst);
  Z.dirty={};Z.set.ultSync=Date.now();await recargar();await guardar0();return baja.length}
 catch(e){if(/Drive 401/.test(e.message))ponTok(null);throw e}}
/* .zip: se abren aquí mismo (sin librerías) y se importan sus .json */
async function deszip(f){const b=new Uint8Array(await f.arrayBuffer()),dv=new DataView(b.buffer),out=[];let e=b.length-22;while(e>=0&&dv.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw Err(f.name+': zip no válido');
 let n=dv.getUint16(e+10,true),o=dv.getUint32(e+16,true);const td=new TextDecoder();
 for(let k=0;k<n;k++){const met=dv.getUint16(o+10,true),cs=dv.getUint32(o+20,true),nl=dv.getUint16(o+28,true),xl=dv.getUint16(o+30,true),cl=dv.getUint16(o+32,true),lo=dv.getUint32(o+42,true),nom=td.decode(b.subarray(o+46,o+46+nl));o+=46+nl+xl+cl;
  if(!/\.json$/i.test(nom)||/(^|\/)(__MACOSX|\.)/.test(nom))continue;const ini=lo+30+dv.getUint16(lo+26,true)+dv.getUint16(lo+28,true),raw=b.subarray(ini,ini+cs);
  let dat;if(met===0)dat=raw;else if(met===8)dat=new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());else continue;
  out.push(new File([dat],nom.split('/').pop(),{type:'application/json'}))}return out}
async function importar(files){const m=[],todos=[];for(const f of files){if(/\.zip$/i.test(f.name)){try{const xs=await deszip(f);todos.push(...xs);m.push(`${f.name}: ${xs.length} archivos dentro`)}catch(e){m.push(e.message)}}else todos.push(f)}files=todos;for(const f of files){const t=await f.text();let j;try{j=JSON.parse(t)}catch{m.push(f.name+': JSON no valido');continue}
 if(j&&!Array.isArray(j)&&(Array.isArray(j.sesiones)||(j.preguntas&&!Array.isArray(j.preguntas)))){const ids=new Set(Z.mine.sesiones.map(s=>s.id));
  for(const s of j.sesiones||[]){s.id=s.id||'old-'+s.fecha+'|'+s.tipo;if(!ids.has(s.id)){ids.add(s.id);Z.mine.sesiones.push(s)}}
  for(const[id,v]of Object.entries(j.preguntas||{}))Z.mine.base[id]=v;m.push(f.name+': historial importado')}
 else if(j&&!Array.isArray(j)&&Array.isArray(j.partes)){Z.est[f.name]=t;Z.dirty['est-'+f.name]=1;m.push(f.name+': estudio')}
 else if(j&&j.bloques&&j.examen){Z.config=j;Z.dirty['config.json']=1;m.push(f.name+': configuracion')}
 else{Z.banco[f.name]=t;Z.dirty['banco-'+f.name]=1;m.push(f.name+': banco')}}
 await recargar();await guardar();return m.join('\n')}
// ---------- pantalla «Sincronizar» (usa las clases de tu index.html)
const inp='width:100%;padding:9px 12px;border:1px solid var(--bd);border-radius:8px;background:var(--bg);color:var(--tx);font:inherit';
window.vSync=()=>`<h1>Sincronizar</h1><p class="sub">Banco e historial compartidos entre tus dispositivos mediante Google Drive.</p>
<div class="grid g2"><div class="card"><h2>Google Drive</h2>
<p class="sub" style="margin-bottom:10px">Se guarda en la carpeta «QuizTopografia» de tu Drive. Cada dispositivo escribe solo su propio historial y lee el de los demás.</p>
<div class="kl" style="margin-bottom:4px">ID de cliente de Google</div>
<input id="qzcid" style="${inp}" value="${esc(Z.set.clientId||'')}" placeholder="xxxx.apps.googleusercontent.com" autocapitalize="off" autocorrect="off" spellcheck="false" oninput="QZ.cid(this.value)" onchange="QZ.cid(this.value)">
<p class="sub" id="qzid" style="margin:6px 0 0;font-size:12px;word-break:break-all">ID guardado (${(Z.set.clientId||'').length} caracteres): ${esc(Z.set.clientId||'ninguno')}</p>
<div class="row mt"><button class="btn pri" onclick="QZ.sync()">Conectar y sincronizar</button></div>
<p class="sub mt" id="qzm" style="white-space:pre-wrap;margin-bottom:0">${esc(Z.msg||'')}</p></div>
${(()=>{const T={};for(const q of Z.pregs){if(q.oficial)continue;const x=T[q.tema]??={n:0,v:0};x.n++;if(V2(q.explicacion))x.v++}const ts=Object.keys(T).sort(),sin=ts.filter(t=>T[t].v<T[t].n);const OFq=Z.pregs.filter(q=>q.oficial),OFv=OFq.filter(q=>V2(q.explicacion)).length,OFs=OFq.filter(q=>!String(q.explicacion||'').trim()).length;const vac=Object.keys(Z.mapa||{}).filter(t=>!T[t]).sort();
 return`<div class="card"><h2>Estado de los bancos</h2><p class="sub" style="margin:0 0 6px">${Object.keys(Z.banco).length} archivos de banco · ${ts.length} temas con preguntas · <b>${ts.length-sin.length}</b> con la explicación de cada opción (✔/✘)</p>${sin.length?`<p class="sub" style="margin:0 0 6px">Sin ella (o solo en parte): ${sin.map(t=>`${t} <small>(${T[t].v}/${T[t].n})</small>`).join(', ')}. Importa su banco v2 para tenerla.</p>`:''}${OFq.length?`<p class="sub" style="margin:0 0 6px">Preguntas de examen oficiales: <b>${OFv}</b> de ${OFq.length} con la explicación de cada opción${OFs?` · ${OFs} sin ninguna explicación`:''}</p>`:''}${vac.length?`<p class="sub" style="margin:0 0 6px">Temas sin banco de preguntas (como mucho tienen las de examen): <b>${vac.join(', ')}</b></p>`:''}${(()=>{const U=Z.usoB||{},fs=Object.keys(U).sort(),sob=fs.filter(f=>U[f].n&&!U[f].us&&U[f].ov==null),vie=fs.filter(f=>U[f].us&&!U[f].v2&&!/OFICIALES/i.test(f)&&U[f].ov==null);
 return(sob.length?`<div style="margin-top:12px;padding:12px 14px;background:var(--soft);border-radius:12px"><b>${sob.length} archivo${sob.length>1?'s':''} sobrante${sob.length>1?'s':''}</b><p class="sub" style="margin:4px 0 8px">Todas sus preguntas están repetidas en otro archivo más nuevo, así que no se usa ninguna: ${sob.map(esc).join(', ')}</p><button class="btn pri" onclick="if(confirm('¿Borrar ${sob.length} archivo(s) sobrante(s) de este dispositivo y de Google Drive? Sus preguntas siguen estando en el archivo nuevo y tu historial no se toca.'))QZ.borrarBanco(${esc(JSON.stringify(sob))})">Borrar los sobrantes</button></div>`:'')+
 (vie.length?`<details style="margin-top:12px"><summary class="sub" style="cursor:pointer">${vie.length} archivo${vie.length>1?'s':''} con preguntas sin explicación por opción (versión antigua)</summary><table class="tbl" style="margin-top:8px">${vie.map(f=>`<tr><td>${esc(f)}</td><td>${U[f].us} preguntas en uso</td><td><button class="btn" style="padding:4px 10px;font-size:12.5px" onclick="if(confirm('¿Borrar ${esc(f)}? Se quitarán sus ${U[f].us} preguntas de la app (y de Drive). Hazlo solo si ya has importado su banco v2.'))QZ.borrarBanco(${esc(JSON.stringify(f))})">Borrar</button></td></tr>`).join('')}</table></details>`:'')})()}</div>`})()}
<div class="card"><h2>Importar archivos</h2>
<p class="sub" style="margin-bottom:10px">Ficheros del banco (.json) o un .zip con ellos (por ejemplo Bancos_v2_parte_1.zip), config.json e historial.json de la versión de Windows. Puedes elegir varios a la vez.</p>
<input type="file" multiple accept=".json,application/json,.zip,application/zip" onchange="QZ.imp(this.files)">
<p class="sub mt" style="margin-bottom:0">Banco local: ${Object.keys(Z.banco).length} archivos, ${Z.pregs.length} preguntas · Estudio: ${Object.keys(Z.est).length} archivos · Intentos: ${sesionesTodas().length} · Dispositivo: ${Z.set.dev}</p></div></div>
<div class="card mt" style="border:2px solid #dc262655"><h2>🧹 Empezar de cero</h2>
<p class="sub" style="margin-bottom:10px">Borra lo que marques en este dispositivo y, al sincronizar, también en Drive y en tus otros dispositivos. Después importa los archivos nuevos. <b>No se puede deshacer.</b></p>
<div style="display:grid;gap:8px">
<label><input type="checkbox" id="rz-b" checked> <b>Bancos de preguntas</b> <span class="sub">(${Object.keys(Z.banco).length} archivos · ${Z.pregs.length} preguntas)</span></label>
<label><input type="checkbox" id="rz-e" checked> <b>Temas de estudio</b> <span class="sub">(${Object.keys(Z.est).length} archivos)</span></label>
<label><input type="checkbox" id="rz-t"> <b>Historial de tests</b> <span class="sub">(${sesionesTodas().length} intentos, falladas y % de acierto)</span></label>
<label><input type="checkbox" id="rz-p"> <b>Progreso de estudio</b> <span class="sub">(tarjetas, partes completadas, XP y racha)</span></label></div>
<p class="sub" style="margin:10px 0 0;font-size:12px">La configuración (temas, bloques y examen) y tu ID de cliente no se tocan.</p>
<div class="row mt"><button class="btn" style="border-color:#dc2626;color:#dc2626" onclick="QZ.resetUI()">Borrar lo marcado…</button></div></div>`;
window.QZ={vacio:()=>!Z.pregs.length,cid:v=>{Z.set.clientId=limpia(v);guardar();const e=document.getElementById('qzid');if(e)e.textContent=`ID guardado (${Z.set.clientId.length} caracteres): ${Z.set.clientId||'ninguno'}`},
 async sync(){const f=document.getElementById('qzcid');if(f){Z.set.clientId=limpia(f.value);f.value=Z.set.clientId;await guardar()}const m=document.getElementById('qzm');if(m)m.textContent='Sincronizando…';try{await sync();clearTimeout(SY.t);SY.t=null;SY.err='';pinta();Z.msg=`Listo: ${Z.pregs.length} preguntas y ${sesionesTodas().length} intentos en total.`}catch(e){Z.msg='Error: '+e.message}window.go('sync')},
 async resetUI(){const v=id=>document.getElementById(id)?.checked,que={bancos:v('rz-b'),estudio:v('rz-e'),tests:v('rz-t'),progreso:v('rz-p')};
  const nom=[que.bancos&&'bancos',que.estudio&&'temas de estudio',que.tests&&'historial de tests',que.progreso&&'progreso de estudio'].filter(Boolean);
  if(!nom.length)return alert('No has marcado nada.');
  if(prompt(`Vas a borrar: ${nom.join(', ')}.\nEn este dispositivo, en Drive y en tus otros dispositivos.\n\nEscribe BORRAR para confirmar:`)?.trim().toUpperCase()!=='BORRAR')return;
  await QZ.reset(que);Z.msg='Borrado en este dispositivo. Ahora pulsa «Conectar y sincronizar» para borrarlo también de Drive y, después, importa los archivos nuevos.';
  if(tok){try{await sync();Z.msg='Borrado aquí y en Drive. Tus otros dispositivos lo borrarán al sincronizar. Ya puedes importar los archivos nuevos.'}catch(e){}}window.go('sync')},
 async imp(files){Z.msg=(await importar(files))+'\nPulsa «Conectar y sincronizar» para subirlo a Drive.';window.go('sync')}};
// ---------- sincronización automática: tras cada cambio (espera 20 s), al volver a la app, al salir de ella y cada 5 min, mientras haya sesión de Google abierta
let SY={on:false,pend:false,t:null,err:''};
async function autoSync(){if(!tok||!Z.set?.clientId)return pinta();if(SY.on){SY.pend=true;return}clearTimeout(SY.t);SY.t=null;SY.on=true;SY.err='';pinta();
 try{const n=await sync();const f=document.activeElement;if(n&&typeof window.render=='function'&&!document.querySelector('#iapanel')&&!(f&&/INPUT|TEXTAREA|SELECT/.test(f.tagName)))window.render()}catch(e){SY.err=e.message}SY.on=false;pinta();if(SY.pend){SY.pend=false;programa(5e3)}}
function programa(ms=2e4){if(!tok)return pinta();clearTimeout(SY.t);SY.t=setTimeout(autoSync,ms);pinta()}
function pinta(){const el=document.getElementById('qzsync');if(!el)return;const h=Z.set?.ultSync,min=h?Math.round((Date.now()-h)/6e4):null;
 el.className='qzsync '+(SY.on?'run':SY.err?'err':tok?'ok':'off');
 el.innerHTML=SY.on?'⏳ Sincronizando…':SY.err?'⚠️ No se pudo sincronizar · toca para reintentar':tok?`☁️ ${SY.t?'Cambios pendientes de subir':h?(min<1?'Sincronizado ahora':'Sincronizado hace '+(min<60?min+' min':Math.round(min/60)+' h')):'Conectado'}`:'☁️ Toca para conectar y sincronizar';
 el.title=SY.err||'Se sincroniza solo con Google Drive mientras la sesión está abierta'}
document.addEventListener('visibilitychange',()=>{if(!tok)return;if(document.visibilityState=='hidden'){if(SY.t)autoSync()}else programa(1500)});
setInterval(()=>{if(tok&&!SY.on)autoSync();else pinta()},3e5);setInterval(pinta,3e4);
// ---------- arranque
const ready=(async()=>{Z.set=await kget('set')||{dev:Math.random().toString(36).slice(2,8)};Z.banco=await kget('banco')||{};Z.config=await kget('config')||CFG0;
 Z.mine=await kget('mine')||{dev:Z.set.dev,sesiones:[],base:{}};Z.otros=await kget('otros')||{};Z.dirty=await kget('dirty')||{};Z.msg='';
 Z.est=await kget('est')||{};Z.borr=await kget('borr')||{};Z.rev=await kget('rev')||{dev:Z.set.dev,log:[],notas:{},cfg:null};Z.revOtros=await kget('revOtros')||{};
 await guardar();await recargar()})();
window.QZ.ready=ready;ready.then(()=>{pinta();if(tok)programa(2e3)});
window.QZ.syncPill=async()=>{if(SY.on)return;if(!Z.set.clientId)return window.go('sync');SY.err='';if(!tok){SY.on=true;pinta();try{await sync()}catch(e){SY.err=e.message}SY.on=false;pinta();if(typeof window.render=='function')window.render();return}await autoSync()};window.QZ.pinta=pinta;
/* borra un archivo de estudio en este dispositivo; en la próxima sincronización se borra de Drive y de los demás dispositivos */
/* borra lo elegido aquí y deja una marca en Drive para que los demás dispositivos hagan lo mismo */
window.QZ.reset=async que=>{const r={t:Date.now(),que};limpiar(r);
 for(const n of Object.keys(Z.dirty))if((que.bancos&&n.startsWith('banco-'))||(que.estudio&&n.startsWith('est-')))delete Z.dirty[n];
 Z.borr['*bancos']=que.bancos?1:0;Z.borr['*estudio']=que.estudio?1:0;Z.borr['*tests']=que.tests?1:0;Z.borr['*progreso']=que.progreso?1:0;
 Z.set.reset=r;Z.dirty['reset.json']=1;await guardar();await recargar()};
window.QZ.borrarBanco=async ns=>{for(const n of [].concat(ns)){if(!(n in Z.banco))continue;delete Z.banco[n];delete Z.dirty['banco-'+n];Z.borr['banco-'+n]=1}await guardar();await recargar();if(tok)sync().catch(()=>{});window.render&&window.render()};
window.QZ.borrarEst=async n=>{if(!(n in Z.est))return;delete Z.est[n];delete Z.dirty['est-'+n];Z.borr['est-'+n]=1;await guardar();if(tok)sync().catch(()=>{})};window.QZ.Z=Z;window.QZ.guardar=guardar;window.QZ.bg=()=>{if(tok)sync().catch(()=>{})};
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
})();
