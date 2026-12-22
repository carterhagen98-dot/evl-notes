(async()=>{
const $=s=>document.getElementById(s), KINDS=['Note','Like','Question','Change'];
const un64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const to64=b=>{let s='';for(const c of b)s+=String.fromCharCode(c);return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const pipe=async(b,t)=>new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(t)).arrayBuffer());
const params=new URLSearchParams(location.hash.slice(1)), key=params.get('k'), me=params.get('w')||'Guest';
if(!key){$('msg').textContent='This page needs the full link. Ask for it to be texted again.';return}
let ck;
try{
  ck=await crypto.subtle.importKey('raw',un64(key),'AES-GCM',false,['encrypt','decrypt']);
  const r=await fetch('content.bin',{cache:'no-cache'}); if(!r.ok)throw new Error('load');
  const b=new Uint8Array(await r.arrayBuffer());
  $('docs').innerHTML=new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12)},ck,b.slice(12)));
}catch(e){$('msg').textContent=e.message==='load'?"The page didn't load. Check your connection and refresh.":"That link looks cut off. Ask for it to be texted again.";return}
document.querySelector('.n-top').hidden=$('rail').hidden=false;

/* every meaningful block gets a stable id: doc-page-index */
document.querySelectorAll('.page').forEach(p=>{let i=0;
  p.querySelectorAll('.mond>div,.card,.barrow,li,tr,h2,h3,p').forEach(e=>{
    if(!e.textContent.trim()||e.querySelector('th')&&!e.querySelector('td')||e.closest('.runner,.foot'))return;
    if(e.matches('h3,p')&&e.closest('.mond>div,.card'))return;
    e.dataset.a=p.dataset.p+'-'+i++})});
const el=a=>a&&document.querySelector(`[data-a="${CSS.escape(a)}"]`);
const label=e=>{const t=e.innerText.replace(/\s+/g,' ').trim();return t.length>90?t.slice(0,90).replace(/\s\S*$/,'')+'...':t};
const where=a=>{if(!a)return'General';const[d,p]=a.split('-');return['Overview','Districts','Harness'][d]+', page '+p};

const SK='evl-notes-v1'; let notes=[];
const valid=n=>n&&typeof n.id==='string'&&(n.del||typeof n.t==='string');
const live=()=>notes.filter(n=>!n.del);
const merge=(a,b)=>{const m=new Map(a.map(n=>[n.id,n]));b.forEach(n=>{const o=m.get(n.id);if(!o||(n.at||0)>(o.at||0))m.set(n.id,n)});return[...m.values()]};
try{notes=JSON.parse(localStorage.getItem(SK)||'[]').filter(valid)}catch{}
const toast=m=>{$('toast').textContent=m;$('toast').classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>$('toast').classList.remove('on'),2600)};
const store=()=>{try{localStorage.setItem(SK,JSON.stringify(notes));return true}catch{toast("This browser won't save notes. Send them before you close the tab.");return false}};

/* notes that ship with the page; a later edit or delete wins over these */
try{const s=JSON.parse($('seed').textContent).map(({page,find,...n})=>{
  const e=[...document.querySelectorAll(`.page[data-p="${page}"] [data-a]`)].find(x=>x.textContent.replace(/\s+/g,' ').trim().startsWith(find));
  return{...n,a:e?e.dataset.a:'',q:n.q||(e?label(e):'')}});
  notes=merge(s,notes);store()}catch{}

/* notes arriving inside a link */
if(params.get('n')){try{
  const b=un64(params.get('n')), raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12)},ck,b.slice(12));
  const inc=JSON.parse(new TextDecoder().decode(await pipe(raw,new DecompressionStream('deflate-raw')))).filter(valid);
  notes=merge(notes,inc); store(); setTimeout(()=>toast(inc.length+(inc.length===1?' note':' notes')+' loaded from the link'),300); $('rail').classList.add('on');
}catch{toast("The notes in that link didn't load. The text of the message still has them.")}
history.replaceState(null,'','#'+new URLSearchParams({k:key,w:me}))}

const fresh=new Set();
const order=n=>{const e=el(n.a);return e?[...document.querySelectorAll('[data-a]')].indexOf(e):1e6};
const sorted=()=>live().map(n=>[order(n),n]).sort((x,y)=>x[0]-y[0]).map(x=>x[1]);
const mk=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
function render(){
  $('count').textContent=live().length;
  document.querySelectorAll('.n-has').forEach(e=>e.classList.remove('n-has'));
  $('list').replaceChildren(...sorted().map(n=>{
    const e=el(n.a); if(e)e.classList.add('n-has');
    const c=mk('div','n-note'); c.dataset.k=n.k; if(fresh.has(n.id))c.classList.add('n-new');
    c.append(mk('div','n-meta',`${n.w} · ${n.k} · ${where(n.a)}`));
    if(n.a){const q=mk('button','n-on',n.q);q.onclick=()=>jump(n.a);c.append(q)}
    c.append(mk('p','n-body',n.t));
    if(n.s)c.append(mk('p','n-sorted','Sorted: '+n.s));
    const l=mk('div','n-links'),ed=mk('button','','Edit'),de=mk('button','','Delete');
    ed.onclick=()=>{if(e)jump(n.a);open(e,n)};
    de.onclick=()=>{if(confirm('Delete this note?')){notes=notes.map(x=>x.id===n.id?{id:n.id,del:true,at:Date.now()}:x);store();render();sync()}};
    l.append(ed,de);c.append(l);return c}));
}
function jump(a){const e=el(a);if(!e)return;if(innerWidth<=1220)$('rail').classList.remove('on');
  e.scrollIntoView({block:'center'});e.classList.add('n-flash');setTimeout(()=>e.classList.remove('n-flash'),1400)}

let cur=null,kind='Note',opener=null;
KINDS.forEach(k=>{const b=mk('button','',k);b.onclick=()=>setKind(k);$('kinds').append(b)});
function setKind(k){kind=k;[...$('kinds').children].forEach(b=>b.setAttribute('aria-pressed',b.textContent===k))}
function open(e,n){
  cur={e,n,q:n?n.q:e?(String(getSelection()).replace(/\s+/g,' ').trim().slice(0,160)||label(e)):''};
  $('quote').textContent=cur.q||'General note'; $('text').value=n?n.t:''; setKind(n?n.k:'Note');
  const p=$('pop');p.hidden=false;
  if(e){const r=e.getBoundingClientRect();
    let y=r.bottom+10; if(y+p.offsetHeight>innerHeight)y=Math.max(64,Math.min(r.top-p.offsetHeight-10,innerHeight-p.offsetHeight-12)); if(y<64)y=64;
    p.style.left=Math.max(12,Math.min(r.left,innerWidth-p.offsetWidth-16))+scrollX+'px';p.style.top=y+scrollY+'px'}
  else{p.style.left=scrollX+Math.max(12,innerWidth/2-170)+'px';p.style.top=scrollY+innerHeight/3+'px'}
  $('text').focus({preventScroll:true})}
const dirty=()=>!$('pop').hidden&&$('text').value.trim()&&$('text').value!==(cur.n?cur.n.t:'');
function shut(){$('pop').hidden=true;cur=null}
function save(){const t=$('text').value.trim();if(!t){$('text').focus();return}
  if(cur.n){const v={...cur.n,t,k:kind,at:Date.now()};notes=notes.map(x=>x.id===v.id?v:x)}
  else notes.push({id:crypto.randomUUID().slice(0,8),a:cur.e?cur.e.dataset.a:'',q:cur.q,t,k:kind,w:me,at:Date.now()});
  const ok=store();shut();render();if(ok)toast('Note saved');sync()}
$('save').onclick=save;$('cancel').onclick=shut;
$('text').onkeydown=e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey))save()};
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('pop').hidden&&!dirty())shut()});
$('docs').addEventListener('click',e=>{const t=e.target.closest('[data-a]');
  if(dirty()){toast('Save or cancel the note you have open first');$('text').focus();return}
  if(t)open(t);else shut()});
let hov;$('docs').addEventListener('mouseover',e=>{const t=e.target.closest('[data-a]');if(t===hov)return;hov?.classList.remove('n-hover');hov=t;t?.classList.add('n-hover')});
$('docs').addEventListener('mouseleave',()=>{hov?.classList.remove('n-hover');hov=null});
$('general').onclick=()=>{if(dirty()){$('text').focus();return}if(innerWidth<=1220)$('rail').classList.remove('on');open(null)};
$('toggle').onclick=()=>$('rail').classList.toggle('on');$('close').onclick=()=>$('rail').classList.remove('on');

/* sending: readable text plus a link that reopens the page with the notes in place */
$('send').onclick=async()=>{
  if(dirty()){toast('Save the note you have open first');$('text').focus();return}
  if(!live().length){toast('No notes yet. Click any part of the page to add one.');return}
  const packed=await pipe(new TextEncoder().encode(JSON.stringify(live())),new CompressionStream('deflate-raw'));
  const iv=crypto.getRandomValues(new Uint8Array(12)),c=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},ck,packed));
  const all=new Uint8Array(12+c.length);all.set(iv);all.set(c,12);
  const other=document.getElementById('people').dataset.names.split(',').find(n=>n!==me);
  const url=location.origin+location.pathname+'#'+new URLSearchParams({k:key,w:other,n:to64(all)});
  const text=sorted().map(n=>`${where(n.a)} (${n.w}, ${n.k.toLowerCase()})${n.q?`\n"${n.q}"`:''}\n${n.t}`).join('\n\n');
  $('out').value=text+'\n\nOpen the page with these notes on it:\n'+url;
  $('dtext').textContent=`Share or copy this and text it to ${other}. The link at the bottom opens the page with every note in place.`;
  $('share').hidden=!navigator.share;$('dialog').showModal()};
$('share').onclick=()=>navigator.share({text:$('out').value}).catch(e=>{if(e.name!=='AbortError')toast('Sharing failed. Use Copy instead.')});
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('out').value)}catch{$('out').select();document.execCommand('copy')}toast('Copied. Paste it into a text.')};
$('dclose').onclick=()=>$('dialog').close();

const firsts=[...document.querySelectorAll('[data-doc-start]')],tabs=[...document.querySelectorAll('.n-tabs button')];
tabs.forEach((b,i)=>b.onclick=()=>firsts[i].scrollIntoView());
const spy=()=>{const i=firsts.filter(f=>f.getBoundingClientRect().top<innerHeight/2).length-1;tabs.forEach((b,j)=>b.setAttribute('aria-current',i===j))};
addEventListener('scroll',spy,{passive:true});spy();render();
/* live sync: one JSON file in a private repo, merged by note id, newest edit wins */
const cfg=JSON.parse(document.getElementById('people').dataset.sync||'null');
let busy=false,again=false,first=true;
const status=(on,m)=>{$('live').textContent=m;$('live').dataset.on=on;$('send').hidden=on};
const same=(a,b)=>{const f=x=>JSON.stringify([...x].sort((p,q)=>p.id<q.id?-1:1).map(n=>[n.id,n.at,!!n.del]));return f(a)===f(b)};
async function sync(){
  if(!cfg)return; if(busy){again=true;return} busy=true;
  try{
    const H={Authorization:'Bearer '+cfg.token,Accept:'application/vnd.github+json'},url=`${cfg.api}/repos/${cfg.repo}/contents/${cfg.path}`;
    for(let i=0;;i++){
      const r=await fetch(url,{headers:H,cache:'no-store'}); if(!r.ok&&r.status!==404)throw new Error(r.status);
      const j=r.ok?await r.json():null,remote=j?JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(j.content.replace(/\s/g,'')),c=>c.charCodeAt(0)))).filter(valid):[];
      const had=new Map(notes.map(n=>[n.id,n.at])),m=merge(remote,notes);
      if(!same(m,notes)){
        const news=m.filter(n=>!n.del&&n.w!==me&&had.get(n.id)!==n.at);
        notes=m;store();if(!first){news.forEach(n=>fresh.add(n.id));if(news.length)toast(news.length===1?`${news[0].w} left a note`:`${news.length} new notes`)}render()}
      first=false;
      if(same(m,remote))break;
      let bin='';for(const c of new TextEncoder().encode(JSON.stringify(m,null,1)))bin+=String.fromCharCode(c);
      const w=await fetch(url,{method:'PUT',headers:{...H,'Content-Type':'application/json'},body:JSON.stringify({message:'Notes from '+me,content:btoa(bin),...(j&&{sha:j.sha})})});
      if(w.ok)break; if((w.status!==409&&w.status!==422)||i>4)throw new Error(w.status);
      await new Promise(r=>setTimeout(r,300+Math.random()*700));
    }
    status(true,'Live. Notes show up for both of you.');
  }catch{status(false,'Not connected. Notes are saved on this computer and will sync when it reconnects. You can also use Send notes.')}
  busy=false; if(again){again=false;sync()}
}
if(cfg){sync();setInterval(()=>{if(!document.hidden)sync()},8000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});addEventListener('online',sync)}
else status(false,"Notes save in this browser as you go. When you're done, hit Send notes.");

if(!cfg)$('step3').textContent="When you're done, hit Send notes at the top and text me what it gives you.";
/* how-to: shows once, then lives behind the How it works button */
const HK='evl-howto-v1';$('how').onclick=()=>$('howto').showModal();
$('howgo').onclick=()=>{$('howto').close();try{localStorage.setItem(HK,'1')}catch{}};
let seen=true;try{seen=localStorage.getItem(HK)}catch{} if(!seen)$('howto').showModal();

/* a second link pasted into an open tab only changes the hash */
addEventListener('hashchange',()=>location.reload());
})();
