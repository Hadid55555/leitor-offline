'use strict';
(()=>{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const rq=r=>new Promise((y,n)=>{r.onsuccess=()=>y(r.result);r.onerror=()=>n(r.error)});
const fin=x=>new Promise((y,n)=>{x.oncomplete=()=>y();x.onerror=x.onabort=()=>n(x.error||new Error('gravação interrompida'))});
const alone=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
let db=null,D=null,DOC={},S={a:{},tab:'',cur:{}},here=alone,sw=false,msg='',busy=false,saveBad=false;

// Leitor de zip sem compressão: lê o índice no fim do arquivo e depois só os trechos necessários.
async function zip(f){
 const tl=Math.min(f.size,65557),t=new DataView(await f.slice(f.size-tl).arrayBuffer());let e=tl-22;while(e>=0&&t.getUint32(e,true)!==0x06054b50)e--;
 if(e<0)throw new Error('não é o arquivo certo');
 const n=t.getUint16(e+10,true),cs=t.getUint32(e+12,true),co=t.getUint32(e+16,true),c=await f.slice(co,co+cs).arrayBuffer(),v=new DataView(c),m=new Map();
 for(let i=0,p=0;i<n;i++){if(v.getUint16(p+10,true)!==0)throw new Error('arquivo comprimido de outro jeito');const nl=v.getUint16(p+28,true);
  m.set(new TextDecoder().decode(new Uint8Array(c,p+46,nl)),{s:v.getUint32(p+24,true),o:v.getUint32(p+42,true)});p+=46+nl+v.getUint16(p+30,true)+v.getUint16(p+32,true)}
 return async k=>{const x=m.get(k);if(!x)throw new Error('falta '+k);const h=new DataView(await f.slice(x.o,x.o+30).arrayBuffer()),a=x.o+30+h.getUint16(26,true)+h.getUint16(28,true),b=await f.slice(a,a+x.s).arrayBuffer();if(b.byteLength!==x.s)throw new Error('arquivo incompleto');return b}}

async function load(f){if(busy||!f)return;busy=true;msg='Lendo o arquivo…';status();
 try{const get=await zip(f),d=JSON.parse(new TextDecoder().decode(await get('conteudo.json')));if(!d.cid||!d.tabs||!d.docs)throw new Error('não é o arquivo certo');
  const old=await rq(db.transaction('kv').objectStore('kv').get('content'));
  if(old?.cid!==d.cid){const x=db.transaction(['pg','kv'],'readwrite');x.objectStore('pg').clear();x.objectStore('kv').delete('content');await fin(x)}
  let i=0;for(const q of d.docs){const b=[];for(let p=0;p<q.p.length;p++)b.push(await get(`d/${q.k}/${p}.webp`));
   const x=db.transaction('pg','readwrite');b.forEach((v,p)=>x.objectStore('pg').put(v,q.k+'/'+p));await fin(x);msg=`Guardando artigos: ${++i} de ${d.docs.length}. Não feche o app.`;status()}
  const x=db.transaction('kv','readwrite');x.objectStore('kv').put(d,'content');await fin(x);
  msg='';await open(d)}catch(e){msg='Não carregou: '+(e?.name==='QuotaExceededError'?'falta espaço no aparelho':e?.message||e)+'.'}
 busy=false;$('file').value='';show();if(msg)setTimeout(()=>{if(!busy){msg='';status()}},12000)}

const lk=()=>'leitor:'+D.cid;
function merge(o){if(o&&o.a)for(const k in o.a)if(!S.a[k]||o.a[k].at>S.a[k].at)S.a[k]=o.a[k];if(o?.tab)S.tab=o.tab;if(o?.cur)S.cur=o.cur}
async function open(d){D=d;DOC=Object.fromEntries(d.docs.map(x=>[x.id,x]));S={a:{},tab:d.tabs[0].k,cur:{}};
 merge({a:d.answers||{}});try{merge(await rq(db.transaction('kv').objectStore('kv').get('resp:'+d.cid)))}catch(e){}
 try{merge(JSON.parse(localStorage.getItem(lk())||'null'))}catch(e){}
 if(!d.tabs.some(t=>t.k===S.tab))S.tab=d.tabs[0].k}
// Duas cópias das respostas: localStorage na hora e IndexedDB em seguida.
function keep(){let a=false;try{localStorage.setItem(lk(),JSON.stringify(S));a=true}catch(e){}
 try{const x=db.transaction('kv','readwrite');x.objectStore('kv').put(JSON.parse(JSON.stringify(S)),'resp:'+D.cid);fin(x).then(()=>{if(saveBad){saveBad=false;status()}},()=>{if(!a){saveBad=true;status()}})}catch(e){if(!a){saveBad=true;status()}}}

function status(){let h;const n=Object.values(S.a).filter(m=>m.v||m.n).length;
 if(msg)h=`<p>${esc(msg)}</p>`;
 else if(!D)h=`<p>${sw?'O app já abre sem internet. Falta o arquivo.':'Preparando o app…'}</p>`;
 else h=`<p><b>${sw?'Pronto para o modo avião.':'Artigos guardados. Preparando o app para abrir sem internet…'}</b> ${D.docs.length} textos guardados.</p><p>${saveBad?'<b>O aparelho não deixou guardar a última resposta.</b> Copie as respostas agora.':n?`${n} ${n===1?'resposta guardada':'respostas guardadas'} neste aparelho.`:'Nenhuma resposta ainda.'}</p>`;
 $('st').className='panel'+(D&&sw&&!msg&&!saveBad?' ready':'');if($('st').dataset.h!==h){$('st').dataset.h=h;$('st').innerHTML=h}}
function show(){$('inst').hidden=here||!!D;$('load').hidden=!here||!!D||busy;$('st').hidden=!here&&!D;$('main').hidden=$('foot').hidden=!D;if(D){$('ti').textContent=D.title;$('su').textContent=D.sub||'';render()}status()}

const T=()=>D.tabs.find(t=>t.k===S.tab),items=()=>T().items,kk=(i,t=S.tab)=>t+'.'+i.id,done=(i,t)=>!!S.a[kk(i,t)]?.v;
const cur=()=>items().find(i=>i.id===S.cur[S.tab])||items()[0];
const set=o=>{const k=kk(cur());S.a[k]={v:'',n:'',...S.a[k],...o,at:new Date().toISOString()};keep();status()};
function render(){const it=cur(),m=S.a[kk(it)]||{},all=items(),n=all.filter(i=>done(i)).length;
 $('tabs').innerHTML=D.tabs.map(t=>`<button role="tab" data-t="${esc(t.k)}" aria-selected="${t.k===S.tab}">${esc(t.t)}<span>${t.items.filter(i=>done(i,t.k)).length}/${t.items.length}</span></button>`).join('');
 $('fill').style.width=100*n/all.length+'%';$('cnt').textContent=`${n} de ${all.length} respondidos. ${T().help||''}`;
 $('card').innerHTML=`<p class="id">${all.indexOf(it)+1} de ${all.length} · ${esc(it.id)}${it.a?' · '+esc(it.a):''}</p><h2>${esc(it.t||it.a)}</h2>`
 +(it.p||[]).map(x=>`<p>${esc(x)}</p>`).join('')+(it.box||[]).map(([a,b])=>`<div class="ai"><b>${esc(a)}</b> ${esc(b)}</div>`).join('')+(it.o?`<p class="muted">${esc(it.o)}</p>`:'')
 +(it.docs||[]).map(i=>`<button class="doc" data-d="${esc(i)}">Abrir: ${esc(DOC[i].t)}</button>`).join('')
 +(it.g||[]).map(g=>`<div><b>${esc(g.l)}</b><table>${g.x.map(([a,b])=>`<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('')}</table></div>`).join('')
 +`<div class="ops${it.two?' two':''}">${it.ops.map(o=>`<button class="op${o.ok?' ok':''}" data-v="${esc(o.v)}" aria-pressed="${m.v===o.v}">${esc(o.l)}${o.s?`<small>${esc(o.s)}</small>`:''}</button>`).join('')}</div><label>Nota (opcional)<textarea id="nt">${esc(m.n||'')}</textarea></label>`;
 if($('lst').open)list()}
const short=(t,v)=>t.short?.[v]||v;
function list(){const c=cur(),t=T();$('list').innerHTML=items().map(i=>{const v=S.a[kk(i)]?.v;return`<li><button data-i="${esc(i.id)}" aria-current="${i===c}"><span>${esc(i.a||i.id)}<br><span class="id">${esc((i.t||'').slice(0,70))}</span></span><span class="chip ${v?'on':''}">${esc(v?short(t,v):'Pendente')}</span></button></li>`}).join('')}
function go(it){if(!it)return;S.cur[S.tab]=it.id;keep();render();$('card').scrollIntoView({block:'start'})}
$('tabs').onclick=e=>{const b=e.target.closest('[data-t]');if(b){S.tab=b.dataset.t;keep();render()}};
$('card').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.v){set({v:S.a[kk(cur())]?.v===b.dataset.v?'':b.dataset.v});render()}if(b.dataset.d)view(DOC[b.dataset.d])};
$('card').oninput=e=>{if(e.target.id==='nt')set({n:e.target.value})};
$('list').onclick=e=>{const b=e.target.closest('[data-i]');if(b)go(items().find(i=>i.id===b.dataset.i))};
$('lst').ontoggle=()=>{if($('lst').open)list()};
$('prev').onclick=()=>{const a=items();go(a[Math.max(0,a.indexOf(cur())-1)])};
$('next').onclick=()=>{const a=items(),i=a.indexOf(cur()),r=[...a.slice(i+1),...a.slice(0,i)];go(r.find(x=>!done(x))||a[(i+1)%a.length])};
function text(){const o=[];for(const t of D.tabs)for(const i of t.items){const m=S.a[kk(i,t.k)];if(m&&(m.v||m.n))o.push(`${kk(i,t.k)}${i.a?' '+i.a:''}: ${m.v?short(t,m.v):'sem escolha'}${m.n?' | '+m.n.replace(/\s*\n\s*/g,' / '):''}`)}return o.length?`Respostas ${D.cid}\n`+o.join('\n'):'Nenhuma resposta ainda.'}
$('cp').onclick=async()=>{const t=text(),a=$('cpt');a.hidden=false;a.value=t;try{await navigator.clipboard.writeText(t);$('cp').textContent='Copiado'}catch(e){a.focus();a.select();$('cp').textContent='Selecionado: toque em Copiar'}setTimeout(()=>$('cp').textContent='Copiar respostas',4000)};
if(navigator.share){$('sh').hidden=false;$('sh').onclick=()=>navigator.share({text:text()}).catch(()=>{})}
$('pick').onclick=$('pick2').onclick=()=>$('file').click();$('file').onchange=()=>load($('file').files[0]);$('here').onclick=()=>{here=true;show()};

let vd=null,z=1,pos={},io=null,tok=0,urls=new Set();
const drop=b=>{const i=b.firstChild;if(i){URL.revokeObjectURL(i.src);urls.delete(i.src);b.textContent=''}};
function view(d){const my=++tok;vd=d;z=1;$('view').hidden=false;$('vt').textContent=d.t;$('pgs').textContent='';document.body.style.overflow='hidden';io?.disconnect();
 io=new IntersectionObserver(es=>{for(const e of es){const b=e.target;b.dataset.on=e.isIntersecting?1:'';if(!e.isIntersecting)drop(b);else if(!b.firstChild)rq(db.transaction('pg').objectStore('pg').get(d.k+'/'+b.dataset.p)).then(v=>{if(my!==tok||!b.dataset.on||b.firstChild)return;if(!v){b.textContent='Página não encontrada';return}const i=new Image();i.alt='Página '+(+b.dataset.p+1);i.decoding='async';i.src=URL.createObjectURL(new Blob([v],{type:'image/webp'}));urls.add(i.src);b.append(i)})}},{root:$('pgs'),rootMargin:'900px'});
 d.p.forEach((p,i)=>{const b=document.createElement('div');b.dataset.p=i;b.style.aspectRatio=p[0]+'/'+p[1];b.style.width='100%';$('pgs').append(b);io.observe(b)});$('pgs').scrollTop=pos[d.id]||0}
function zoom(k){const p=$('pgs'),r=(p.scrollTop+p.clientHeight/2)/p.scrollHeight,c=(p.scrollLeft+p.clientWidth/2)/p.scrollWidth;z=Math.max(1,Math.min(4,z*k));for(const b of p.children)b.style.width=100*z+'%';p.scrollTop=r*p.scrollHeight-p.clientHeight/2;p.scrollLeft=c*p.scrollWidth-p.clientWidth/2}
$('zp').onclick=()=>zoom(1.4);$('zm').onclick=()=>zoom(1/1.4);
$('vx').onclick=()=>{tok++;if(vd)pos[vd.id]=$('pgs').scrollTop/z;io?.disconnect();for(const u of urls)URL.revokeObjectURL(u);urls.clear();$('pgs').textContent='';$('view').hidden=true;document.body.style.overflow=''};

(async()=>{
 try{const r=indexedDB.open('leitor',1);r.onupgradeneeded=()=>{r.result.createObjectStore('pg');r.result.createObjectStore('kv')};db=await rq(r);const d=await rq(db.transaction('kv').objectStore('kv').get('content'));if(d)await open(d)}catch(e){msg='Este navegador não deixou guardar dados: '+(e?.message||e)}
 show();navigator.storage?.persist?.().catch(()=>{});
 if('serviceWorker'in navigator)try{await navigator.serviceWorker.register('sw.js');await navigator.serviceWorker.ready;sw=true;status()}catch(e){if(navigator.serviceWorker.controller)sw=true;else if(!msg)msg='O app não conseguiu se preparar para abrir sem internet. Feche e abra com internet.';status()}
})();
})();
