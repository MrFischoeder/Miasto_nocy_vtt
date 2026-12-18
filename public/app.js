'use strict';
{
/* ---------- stałe ---------- */
const LV=['D','C','B','A'],SZ={D:6,C:8,B:10,A:12};
const ATTR={Cialo:'Ciało',Refleks:'Refleks',Umysl:'Umysł',Psyche:'Psyche'};
const SK={Cialo:['Atletyka','Impet','Szybkość','Wytrzymałość'],Umysl:['Wiedza','Percepcja','Przetrwanie','Technika'],Psyche:['Charyzma','Empatia','Opanowanie','Siła Woli'],Refleks:['Kierowanie','Sprawność','Strzelanie','Walka Wręcz']};
const ROLES=['Nomada','Solo','Fixer','Technik','Medtechnik','Korp','Glina','Punk','Netrunner','Rocker','Inna'];
const TRADE=[['Tanie (do 1 000 e$)',1],['Codzienne (do 2 000 e$)',2],['Drogie (do 5 000 e$)',3],['Premium (do 10 000 e$)',4],['Kosztowne (do 50 000 e$)',5],['Bardzo kosztowne (do 100 000 e$)',6],['Luksusowe (pow. 100 000 e$)',7]];
const AVAIL=['od ręki','po godzinie','po kilku godzinach','tego samego dnia','kolejnego dnia','w następnym tygodniu','nigdy'];
let W=24,H=16,CS=34;
const COLORS=['#ff2a6d','#05d9e8','#b14cff','#f9a602','#39ff88','#3d7bff','#ff6ac1','#6b6b8a'];
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);

/* ---------- połączenie z serwerem ---------- */
// pokaz (demo): konta pokazowe tej karty przeglądarki – token sesji idzie w adresie połączenia, ciasteczko zostaje nietknięte
const DEMO=(()=>{try{const d=JSON.parse(sessionStorage.getItem('mn-demo')||'null');return d&&d.game&&d.toks?.[d.as]?d:null}catch(e){return null}})();
const demoOut=()=>{try{sessionStorage.removeItem('mn-demo')}catch(e){}location.href='/'};
let ws=null,ME=null,GAME=null,GM=false,CANW=true,cache={},qn=0,live=false,wantGame=null,retry=0;
const subs=new Set(),pend={};
const sp=p=>{const i=p.lastIndexOf('/');return[p.slice(0,i),p.slice(i+1)]};
function subscribe(path,fn){const s={path,fn};subs.add(s);fn(cache[path]||{});return()=>subs.delete(s)}
function emit(path){for(const s of[...subs])if(s.path===path)s.fn(cache[path]||{})}
function send(m){if(ws&&ws.readyState===1){ws.send(JSON.stringify(m));return true}toast('Brak połączenia z serwerem – zmiana nie została zapisana.');return false}
const S={
 col(path,fn,lim){return subscribe(path,o=>{let a=Object.entries(o).map(([id,v])=>({...v,id}));if(lim)a=a.sort((x,y)=>(y.t||0)-(x.t||0)).slice(0,lim);fn(a)})},
 doc(path,fn){const[c,i]=sp(path);return subscribe(c,o=>fn(o[i]||null))},
 put(path,obj){const[c,i]=sp(path);const doc=JSON.parse(JSON.stringify(obj));delete doc.id;delete doc.rt;
  if(c!=='chars'){(cache[c]??={})[i]=doc;emit(c)}send({op:'put',coll:c,id:i,doc:{...doc,...(obj.rt?{rt:obj.rt}:{})}});return Promise.resolve()},
 del(path){const[c,i]=sp(path);if(cache[c])delete cache[c][i];emit(c);send({op:'del',coll:c,id:i});return Promise.resolve()}};
function R(dice){return new Promise((ok,bad)=>{const q=++qn;pend[q]={ok,bad};if(!send({op:'roll',q,dice})){delete pend[q];return bad(new Error('offline'))}
 setTimeout(()=>{if(pend[q]){delete pend[q];bad(new Error('timeout'))}},8000)})}
let toastT=null;function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),4500)}
function connect(){ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws'+(DEMO?'?demo='+encodeURIComponent(DEMO.toks[DEMO.as]):''));let opened=false;
 ws.onopen=()=>{opened=true;retry=0;live=true;$('#mode').textContent='połączono';$('#mode').className='badge on';
  if(wantGame)send({op:'open',game:wantGame});else send({op:'lobby'})};
 ws.onmessage=ev=>{let m;try{m=JSON.parse(ev.data)}catch(e){return}onMsg(m)};
 ws.onclose=async()=>{live=false;$('#mode').textContent='rozłączono – łączę ponownie';$('#mode').className='badge';
  if(!opened&&DEMO){toast('Pokaz wygasł.');return setTimeout(demoOut,1500)}
  if(!opened){const j=await fetch('/api/me').then(r=>r.json()).catch(()=>null);if(j&&!j.user)return showAuth()}
  setTimeout(connect,Math.min(10000,1000*2**retry++))}}
function onMsg(m){
 if(m.op==='snap'){ME=m.me;GAME=m.game;GM=!!GAME&&GAME.gm===ME.id;cache=m.colls||{};
  if(GAME){wantGame=GAME.id;try{history.replaceState(null,'','#gra-'+GAME.id)}catch(e){}showScreen('game')}else{wantGame=null;try{history.replaceState(null,'',location.pathname)}catch(e){}showScreen('lobby')}
  FX.apply(GAME?GAME.fx:null);renderFx();roleUI();pickTeam();attach();if(!GAME)loadAccount();for(const k of new Set([...subs].map(s=>s.path)))emit(k);renderTeams();renderLobby();return}
 if(m.op==='upd'){const c=cache[m.coll]??={};if(m.doc)c[m.id]=m.doc;else delete c[m.id];emit(m.coll);if(m.coll==='chars')renderLobby();return}
 if(m.op==='rolled'){const p=pend[m.q];if(p){delete pend[m.q];p.ok({vals:m.vals,token:m.token})}return}
 if(m.op==='lobby'){games=m.games||[];invites=m.invites||[];usersAsked=null;window.mnAdmin?.(m.role,m.announce);renderLobby();return}
 if(m.op==='users'){if(m.game===GAME?.id){srvUsers=m.users||[];renderInv()}return}
 if(m.op==='note'){toast(m.msg);return}
 if(m.op==='created'){wantGame=m.game;send({op:'open',game:m.game});return}
 if(m.op==='kick'){wantGame=null;if(m.msg)toast(m.msg);return}
 if(m.op==='err'){toast(m.msg);if(bookPend&&/fragment|Za duży/.test(m.msg))bookConflict(m.msg);return}
 if(m.op==='fx'){if(GAME){GAME.fx=m.fx;FX.apply(m.fx);renderFx()}return}
 if(m.op==='glitch'){FX.glitch(m.seed,m.power);return}
 if(m.op==='cast'){onCast(m);return}
 if(m.op==='libDone'){toast(m.msg);return}
 if(m.op==='lib'){libDlg(m.items||[]);return}
 if(m.op==='cityGames'){const f=cityGamesCb;cityGamesCb=null;if(f)f(m.games||[]);return}
 if(m.op==='cityHit'){cityMode='view';cSel=m.id;renderCity();info('❓ To miejsce jest zajęte',m.msg);return}
 if(m.op==='cityDone'){cFitted=false;toast(`Mapa z „${m.from}”: dodano ${m.added}, zaktualizowano ${m.upd}${m.removed?`, usunięto ${m.removed}`:''}.`);return}
 if(m.op==='catDone'){toast(`Katalog: dodano ${m.added}, razem ${m.total} pozycji.`);return}}
let games=[];
/* ---------- drużyny (grupy w grze) ---------- */
let TEAM=null;
const tp=n=>'g/'+(TEAM||'_')+'/'+n;
let teams=[],world=[],chron=[],gunsub=[];
const KINDS=['Lokacja','Frakcja','Postać niezależna','Wydarzenie','Zasób','Wątek'];
const col=c=>/^#[0-9a-f]{6}$/i.test(c||'')?c:'#8f88b3';
const teamList=()=>teams.slice().sort((a,b)=>(a.created||0)-(b.created||0)||(a.name||'').localeCompare(b.name||''));
const team=id=>id==='MG'?{id,name:'Mistrz Gry',color:'#f9f002'}:teamList().find(t=>t.id===id)||{id,name:'(usunięta drużyna)',color:'#8f88b3'};
const tchip=id=>{const t=team(id);return`<span class="chip" style="--c:${col(t.color)}">${esc(t.name)}</span>`};
const fmtT=t=>new Date(t).toLocaleString('pl',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
const lsKey=()=>'mn-team-'+(GAME?.id||'');
function pickTeam(){teams=Object.entries(cache.groups||{}).map(([id,v])=>({...v,id}));const l=teamList();
 let t=TEAM;try{t=localStorage.getItem(lsKey())||t}catch(e){}
 if(!l.some(x=>x.id===t)){const mine=Object.values(cache.chars||{}).find(c=>c.owner===ME?.id&&c.game===GAME?.id&&c.group);t=mine&&l.some(x=>x.id===mine.group)?mine.group:l[0]?.id||null}
 TEAM=t}
/* ---------- stan ---------- */
let chars=[],toks=[],logs=[],map={cells:'',scene:''},ini={list:[],cur:-1,round:0},unsub=[];
let cur=null,lastRoll=null,brush='';
const byId=id=>chars.find(c=>c.id===id);
function attach(){unsub.forEach(f=>f&&f());unsub=[
 S.col(tp('toks'),a=>{toks=a;renderMap();renderIni()}),
 S.col(tp('log'),a=>{logs=a;renderLog()},60),
 S.doc(tp('table/map'),d=>{map=d||{cells:'',scene:''};applyMapSize();renderMap()}),
 S.doc(tp('table/init'),d=>{const pr=ini.round;ini=d||{list:[],cur:-1,round:0};if(GM&&pr&&ini.round>pr)advClock((ini.round-pr)*RND);renderIni()}),
 S.doc(tp('table/clock'),d=>{clock=d||{s:8*3600};renderClock()}),
 S.col(tp('book'),a=>{book=a;renderBook()}),
 S.col(tp('chat'),a=>{chat=a;renderChat()},200),...chaseSubs()]}

/* ---------- kości ---------- */
const up=l=>LV[Math.min(3,LV.indexOf(l)+1)],dn=l=>LV[LV.indexOf(l)-1];
/* cecha może mieć dwie kości (np. AA, AB) – postacie wyjątkowe, legendy, bossowie. Modyfikatory przesuwają pierwszą kość, druga zostaje. */
const ATTR2=['AA','AB','AC','AD','BB','BC','BD','CC','CD','DD'];
const lvNorm=l=>[...String(l||'').toUpperCase()].filter(x=>LV.includes(x)).slice(0,2).sort((a,b)=>LV.indexOf(b)-LV.indexOf(a)).join('');
const attrSz=l=>[...(lvNorm(l)||'C')].reduce((n,x)=>n+SZ[x],0);
// drabina cechy: powyżej A dochodzi druga kość (np. wszczepy podnoszą Ciało A o 2 poziomy → AC)
const ALAD=['D','C','B','A','AD','AC','AB','AA'];
// cecha z trwałymi wszczepami (bez dragów) – do maks. obrażeń i stresu
const effAttr=(c,a)=>{try{return shiftLv(c.attr?.[a],cyberCM(c).attr[a]||0)[0]}catch(e){return c.attr?.[a]||'C'}};
const attrOpts=v=>{v=lvNorm(v);return LV.slice().reverse().map(l=>`<option ${l===v?'selected':''}>${l}</option>`).join('')+`<optgroup label="dwie kości – postacie wyjątkowe">${ATTR2.map(l=>`<option ${l===v?'selected':''}>${l}</option>`).join('')}</optgroup>`};
function pool(attr,skill,mod){const an=lvNorm(attr)||'C';let a=an[0],s=skill||'',x=0;const ex=[...an.slice(1)];
 for(;mod>0;mod--){if(!s)s='D';else if(s!=='A')s=up(s);else if(a!=='A')a=up(a);else x++}
 for(;mod<0;mod++){if(s&&s!=='D')s=dn(s);else if(s)s='';else if(a!=='D')a=dn(a);else x--}
 return{dice:[a,...ex,s].filter(Boolean),x}}
function parsePool(t){t=(t||'').toUpperCase().replace(/\s/g,'');const m=t.match(/^([ABCD]*)([+-]\d+)?$/);if(!m)return null;return{dice:[...m[1]],x:+(m[2]||0)}}
const d=n=>1+Math.floor(Math.random()*n);
// zasady grupy: każdy fumbl (jedynka) redukuje sukces; gdy fumble zostają (jest ich więcej niż sukcesów) – krytyczna porażka (kp)
function score(vals,x){let s=x,f=0;vals.forEach(v=>{s+=v.v>=10?2:v.v>=6?1:0;if(v.v===1)f++});return{s:Math.max(0,s-f),f,kp:f>Math.max(0,s)?1:0}}
async function rollPool(p){const r=await R(p.dice);return{vals:r.vals,x:p.x,rt:[r.token],...score(r.vals,p.x)}}
function cufPool(c,extra=0){const sw=c.skills?.['Siła Woli']||'',op=c.skills?.['Opanowanie']||'';
 const best=LV.indexOf(sw)>=LV.indexOf(op)?'Siła Woli':'Opanowanie';return fxPool(c,'Psyche',best,extra-(c.cufPen||0)+(fxMods(c).CUF||0))}
async function log(e){e.t=Date.now();e.uid=ME?.id;e.who=e.who||(byId($('#who').value)?.name)||(GM?'MG':ME?.login)||'?';const id=e.t.toString(36)+rid();await S.put(tp('log/')+id,e);e.id=id;return e}
function diceHtml(vals,fresh){return vals.map(v=>`<span class="d ${v.v>=10?'s2':v.v>=6?'s1':v.v===1?'f':''} ${fresh?'new':''}"><small>k${esc(SZ[v.l])}</small>${esc(v.v)}</span>`).join('')}

/* ---------- tacka ---------- */
setTimeout(()=>setAdvMode(advMode));
function fillSelects(){
 $('#rA').innerHTML=Object.entries(ATTR).map(([k,v])=>`<option value="${k}">${v}</option>`).join('');
 fillSkills();$('#tC').innerHTML=TRADE.map((t,i)=>`<option value="${i}">${esc(t[0])} – ${t[1]} s.</option>`).join('');
 $('#tradeL').innerHTML=TRADE.map(t=>`<li>${esc(t[0])}: ${t[1]} sukces(y)</li>`).join('')+`<li>Każdy brakujący sukces przesuwa dostępność: ${AVAIL.join(' → ')}.</li>`}
function fillSkills(){const a=$('#rA').value;$('#rS').innerHTML='<option value="">— bez umiejki —</option>'+Object.values(SK).flat().map(s=>`<option ${SK[a].includes(s)?'':'class="mut"'}>${s}</option>`).join('');talentHint()}
function talentHint(){const c=byId($('#who').value),s=$('#rS').value;
 const t=(c?.talents||[]).filter(t=>t.skill===s);
 const fm=fxMods(c),a=$('#rA').value,fl=Object.entries(fm).filter(([k])=>k===a||k===s),cya=c?cyberCM(c).attr[a]||0:0;
 $('#rT').innerHTML=(t.length?'Talenty: '+t.map(t=>`<label style="display:inline-flex;gap:4px;margin-right:10px;color:var(--ink)"><input type="checkbox" class="tal" value="${+t.lvl||0}" style="width:auto;min-height:0"> ${esc(t.name)} +${esc(t.lvl)}</label>`).join(''):'')+(fl.length?`<div class="fxnow">Dragi/leki doliczą się same: ${esc(modTxt(Object.fromEntries(fl)))}</div>`:'')+(cya?`<div class="fxnow">Wszczepy doliczą się same: ${esc(ATTR[a])} ${cya>0?'+':''}${cya} poziom</div>`:'')}
$('#rA').onchange=fillSkills;$('#rS').onchange=talentHint;
const noTeam=()=>{if(TEAM)return false;info('Brak drużyny',GM?'Dodaj drużynę w zakładce „Kampania”.':'MG nie przydzielił jeszcze twojej postaci do drużyny w tej grze.');return true};
async function doRoll(label,p,extra,meta){if(noTeam())return null;try{const r=await rollPool(p);
 if(extra){const e=await rollPool(extra);r.vals.push(...e.vals);r.x+=e.x;r.rt.push(...e.rt);Object.assign(r,score(r.vals,r.x))}
 const e=await log({label,vals:r.vals,x:r.x,s:r.s,f:r.f,kp:r.kp,rt:r.rt,...(meta||{})});lastRoll=e;$('#push').disabled=false;showLast(e);return e}catch(err){toast('Rzut się nie udał – brak połączenia z serwerem.');return null}}
function showLast(e){$('#last').innerHTML=`<div class="dice">${diceHtml(e.vals,true)}${e.x?`<span class="d s1">${e.x>0?'+':''}${esc(e.x)}</span>`:''}</div><div class="res">${e.s?`<span class="x">${e.s}</span> sukces${e.s===1?'':'y'}`:e.kp?'<b class="bad">KRYTYCZNA PORAŻKA</b>':'Porażka'}${e.f?` · ${e.f} fumbl${e.f===1?'':'e'}`:''}</div>${e.note?`<div class="mut">${esc(e.note)}</div>`:''}`}
function trayPool(){const c=byId($('#who').value),a=$('#rA').value,s=$('#rS').value;
 const tal=$$('.tal:checked').reduce((n,i)=>n+ +i.value,0);
 return fxPool(c,a,s,+$('#rM').value+tal)}
$('#roll').onclick=()=>{const a=$('#rA').value,s=$('#rS').value;const ex=$('#rX').value.trim()?parsePool($('#rX').value):null;
 if($('#rX').value.trim()&&!ex)return info('Zła pula','Wpisz np. „B+1”, „CC” albo „AA+2”.');
 doRoll(($('#rL').value||ATTR[a]+(s?' + '+s:'')),trayPool(),ex,{a,cid:byId($('#who').value)?.id||''})};
$('#push').onclick=async()=>{if(!lastRoll)return;const keep=v=>v.v>=6||v.v===1;const re=lastRoll.vals.filter(v=>!keep(v));
 try{const r=re.length?await R(re.map(v=>v.l)):{vals:[],token:null};let k=0;const vals=lastRoll.vals.map(v=>keep(v)?v:r.vals[k++]);
 const sc=score(vals,lastRoll.x);const note=await pushHarm(lastRoll.cid,lastRoll.a,sc.f);
 const e=await log({label:'Forsowane: '+lastRoll.label,vals,x:lastRoll.x,...sc,rt:[...lastRoll.rt,r.token].filter(Boolean),note});lastRoll=null;$('#push').disabled=true;showLast(e)}catch(err){toast('Brak połączenia z serwerem.')}};
// skutki forsowania (zasady grupy): fumbl przed forsowaniem albo po nim – tyle ran (test Ciała albo Refleksu) lub stresu (Umysłu albo Psyche), ile fumbli
async function pushHarm(cid,a,f,who){if(!f)return'Forsowanie bez fumbli – bez skutków.';const stress=a==='Umysl'||a==='Psyche',kind=stress?'stres':'rany',c0=cid?byId(cid):null;
 if(!a||!c0)return`Forsowanie: ${f} fumbl${f===1?'':'e'} – ${f} ${stress?'stresu':'ran'} (test ${a?ATTR[a]:'cechy'}${c0?'':'; postać zapisze MG'}).`;
 if(!editable(c0))return`Forsowanie: ${f} fumbl${f===1?'':'e'} – ${c0.name}: +${f} ${kind} (zapisze właściciel albo MG).`;
 const c=clone(c0);if(stress)c.stress=Math.min(maxS(c),(+c.stress||0)+f);else c.dmg=Math.min(maxH(c),(+c.dmg||0)+f);save(c);
 return`Forsowanie: ${f} fumbl${f===1?'':'e'} – ${c.name}: +${f} ${kind} (${ATTR[a]}).`}
$('#ammoR').onclick=async()=>{const n=Math.min(20,+$('#ammo').value);if(n<1||noTeam())return;let r;try{r=await R(Array(n).fill('D'))}catch(e){return toast('Brak połączenia z serwerem.')}const vals=r.vals;
 const six=vals.filter(v=>v.v===6).length;const e=await log({kind:'ammo',rt:[r.token],label:'Kości amunicji ×'+n,vals,x:0,s:six,f:0,note:six?`${six}× szóstka: dodatkowe trafienia przy udanym strzale; cel testuje CUF (przygwożdżenie).`:'Brak szóstek.'});showLast(e)};
const PRE={cuf:['Psyche','Opanowanie'],shot:['Refleks','Strzelanie'],melee:['Refleks','Walka Wręcz'],diag:['Psyche','Empatia'],surg:['Umysl','Technika'],trade:['Umysl','Wiedza']};
$$('[data-p]').forEach(b=>b.onclick=()=>{const k=b.dataset.p,c=byId($('#who').value);
 if(k==='cuf'){if(!c)return info('Brak postaci','Wybierz postać w „Gram jako”.');return doRoll('Test CUF',cufPool(c),null,{a:'Psyche',cid:c.id})}
 $('#rA').value=PRE[k][0];fillSkills();$('#rS').value=PRE[k][1];talentHint();$('#rL').value=b.textContent});

/* ---------- dziennik ---------- */
function renderLog(){$('#log').innerHTML=logs.length?logs.map(e=>`<div class="le ${e.s?'ok':''}"><b>${esc(e.who)}</b> · ${esc(e.label)} ${(e.vals||[]).length?(e.ok?'<span class="chip ok" title="Wynik wylosowany przez serwer">✓</span>':'<span class="chip bad" title="Wynik nie pochodzi z serwera">?</span>'):''} <span class="mut">${new Date(e.t).toLocaleTimeString('pl',{hour:'2-digit',minute:'2-digit'})}</span>
 <div class="dice">${diceHtml(e.vals||[])}${e.x?`<span class="d s1">${e.x>0?'+':''}${esc(e.x)}</span>`:''}</div>
 <div>${e.kind==='hit'||e.kind==='info'?'':`<b>${esc(e.s)}</b> ${e.kind==='ammo'?'× szóstka':'sukc.'}${e.f?` · ${esc(e.f)} fumbl${e.f===1?'':'e'}`:''}${e.kp?' · <b class="bad">krytyczna porażka</b>':''}`}${e.note?`${e.kind==='hit'||e.kind==='info'?'':' — '}<span class="${e.kind==='hit'||e.kind==='info'?'':'mut'}">${esc(e.note)}</span>`:''}</div></div>`).join(''):'<p class="mut">Jeszcze nikt nie rzucał.</p>'}
$('#clrLog').onclick=async()=>{if(await ask('Wyczyścić dziennik?','Usunie ostatnie wpisy dla wszystkich.'))for(const e of logs)await S.del(tp('log/')+e.id)};

/* ---------- karta postaci ---------- */
const maxH=c=>Math.ceil((attrSz(effAttr(c,'Cialo'))+attrSz(effAttr(c,'Refleks')))/4)+(+c.hitsMod||0);
const maxS=c=>Math.ceil((attrSz(effAttr(c,'Umysl'))+attrSz(effAttr(c,'Psyche')))/4)+(+c.stressMod||0);
function blank(){return{cash:0,items:[],name:'Nowa postać',role:'Solo',color:COLORS[chars.length%COLORS.length],attr:{Cialo:'B',Refleks:'A',Umysl:'B',Psyche:'C'},skills:{},talents:[],cyber:[],dmg:0,stress:0,cufPen:0,rep:1,repUsed:0,xp:0,hitsMod:0,stressMod:0,gear:'',notes:''}}
const mineC=c=>c.owner===ME?.id;
const inTeam=c=>!!GAME&&c.game===GAME.id&&c.group===TEAM;
const editable=c=>!!c&&(mineC(c)||(GM&&!!GAME&&c.game===GAME.id));
function renderChars(){const grp=chars.filter(inTeam).sort((a,b)=>mineC(b)-mineC(a));
 const pickL=GAME?(GM?chars:chars.filter(c=>mineC(c)||inTeam(c))):chars.filter(mineC);
 const lab=c=>esc(c.name)+(mineC(c)?'':' ('+esc(c.ownerLogin)+')')+(GAME&&c.game!==GAME.id?' – poza grą':GAME&&c.group!==TEAM?' – inna drużyna':'');
 const w=$('#who').value,p=$('#pick').value;
 $('#who').innerHTML='<option value="">'+(GM?'MG':'—')+'</option>'+grp.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
 $('#who').value=grp.some(c=>c.id===w)?w:(GM?'':(grp.find(mineC)?.id||''));
 $('#pick').innerHTML=pickL.map(c=>`<option value="${esc(c.id)}">${lab(c)}</option>`).join('')||'<option value="">—</option>';
 cur=pickL.some(c=>c.id===p)?p:(pickL.some(c=>c.id===cur)?cur:(pickL.find(mineC)?.id||pickL[0]?.id||null));if(cur)$('#pick').value=cur;
 $('#ally').innerHTML='<option value="">brak</option>'+grp.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
 renderSheet();talentHint();renderMap();renderCat();renderKs();renderChat()}
$('#pick').onchange=()=>{cur=$('#pick').value;renderSheet()};
$('#who').onchange=talentHint;
function lvlSel(v,path,empty){return`<select data-k="${path}">${empty?'<option value="">–</option>':''}${path.startsWith('attr.')?attrOpts(v):LV.slice().reverse().map(l=>`<option ${l===v?'selected':''}>${l}</option>`).join('')}</select>`}
let sheetDirty=false;$('#sheet').addEventListener('focusout',()=>setTimeout(()=>{if(sheetDirty&&!$('#sheet').contains(document.activeElement)){sheetDirty=false;renderSheet()}},50));
function renderSheet(){const ae=document.activeElement;if(ae&&$('#sheet').contains(ae)&&/INPUT|TEXTAREA/.test(ae.tagName)&&ae.type!=='checkbox'){sheetDirty=true;return}const c=byId(cur);
 $('#delC').disabled=!c||!mineC(c);$('#tokC').classList.toggle('hide',!GAME);
 if(!c){$('#editC').classList.add('hide');$('#sheet').innerHTML=`<div class="card wzempty"><h2>Zacznij tutaj</h2><p>Nie masz jeszcze postaci. Kreator przeprowadzi cię przez 5 krótkich kroków: imię i rola, cechy, umiejętności, specjalności i podsumowanie.</p><button class="pri" data-wizgo>+ stwórz postać</button></div>`;return}
 const used=Object.values(c.skills||{}).reduce((n,l)=>n+(l?LV.indexOf(l)+1:0),0);const mh=maxH(c),ms=maxS(c),cp=cufPool(c);
 $('#sheet').innerHTML=`<div class="row">
 <div><label>Imię / ksywa</label><input data-k="name" value="${esc(c.name)}"></div>
 <div><label>Rola</label><select data-k="role">${ROLES.map(r=>`<option ${r===c.role?'selected':''}>${r}</option>`).join('')}</select></div>
 <div class="f0 edonly"><label>Kolor</label><input data-k="color" type="color" value="${esc(c.color)}" style="width:60px;padding:2px"></div>
 <div class="f0"><label>PD</label><input data-k="xp" type="number" value="${esc(c.xp)}" style="width:90px"></div>
 <div class="f0"><label>Reputacja</label><input data-k="rep" type="number" min="0" value="${esc(c.rep)}" style="width:80px"></div>
 <div class="f0"><label>Kasa (e$)</label><input data-k="cash" type="number" value="${esc(+c.cash||0)}" style="width:120px"></div></div>
 <div class="sheet" style="margin-top:12px">${Object.entries(ATTR).map(([k,n])=>`<div class="attr"><h3>${n} ${lvlSel(c.attr[k],'attr.'+k)}${effAttr(c,k)!==(lvNorm(c.attr[k])||'C')?` <span class="chip" title="Poziom z trwałymi wszczepami – tak liczą się rzuty i wytrzymałość">z wszczepami ${esc(effAttr(c,k))}</span>`:''}</h3>
 ${SK[k].map(s=>`<div class="sk"><span class="skn" data-r="${k}|${s}" title="Kliknij, żeby rzucić">${s}</span><span>${lvlSel(c.skills?.[s]||'','skills.'+s,true)} <button class="sm skr" data-r="${k}|${s}" title="Rzuć na ${s}">🎲</button></span></div>`).join('')}</div>`).join('')}</div>
 <p class="mut edonly">Podniesienia umiejek: <b>${used}</b> / 16 przy tworzeniu.</p>
 <div class="grid2" style="grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px">
 <div class="card"><h3>Obrażenia ${mh-c.dmg}/${mh}</h3><div class="meter" data-m="dmg">${Array.from({length:mh},(_, i)=>`<i class="${i<c.dmg?'x':''}" data-i="${i}" title="rana"></i>`).join('')}</div>
 <h3 style="margin-top:10px">Stres ${ms-c.stress}/${ms}</h3><div class="meter" data-m="stress">${Array.from({length:ms},(_, i)=>`<i class="${i<c.stress?'x':''}" data-i="${i}"></i>`).join('')}</div>
 <div class="row edonly" style="margin-top:8px"><div><label>± borgizacje (obr.)</label><input data-k="hitsMod" type="number" value="${esc(c.hitsMod)}"></div><div><label>± stres</label><input data-k="stressMod" type="number" value="${esc(c.stressMod)}"></div></div></div>
 <div class="card"><h3>CUF: ${cp.dice.join('+')||'–'}${cp.x?(cp.x>0?'+':'')+cp.x:''}</h3><p class="mut">Spadki CUF po przygwożdżeniu: <b>${esc(c.cufPen||0)}</b></p>
 <div class="tools"><button class="sm" data-cuf="1">−1 poziom</button><button class="sm" data-cuf="-1">+1 poziom</button><button class="sm" data-cuf="0">odnów</button></div>
 <p class="mut">Reputacja w tej sesji: wydane ${esc(c.repUsed||0)} z ${esc(c.rep||0)}</p></div>
 <div class="card" ${(c.talents||[]).length?'':'data-empty'}><h3>Talenty i specjalności</h3><p class="mut edonly">Talent dodaje poziomy do rzutu na wskazaną umiejkę (zaznaczasz go na tacce).</p>
 ${!sheetEdit?`<ul class="tlist">${(c.talents||[]).map(t=>`<li><b>${esc(t.name)}</b> <span class="chip">+${esc(t.lvl||1)}</span>${t.skill?` <span class="mut">→ ${esc(t.skill)}</span>`:''}</li>`).join('')}</ul>`:''}
 <table class="edonly">${(c.talents||[]).map((t,i)=>`<tr><td><input data-t="${i}|name" value="${esc(t.name)}"></td><td style="width:70px"><input data-t="${i}|lvl" type="number" value="${esc(t.lvl)}"></td><td><select data-t="${i}|skill"><option value="">—</option>${Object.values(SK).flat().map(s=>`<option ${s===t.skill?'selected':''}>${s}</option>`).join('')}</select></td><td><button class="sm" data-tx="${i}">×</button></td></tr>`).join('')}</table>
 <button class="sm" id="addT" style="margin-top:6px">+ talent</button></div>
 ${fxCard(c)}
 ${wCard(c)}
 <div class="card" style="grid-column:1/-1" ${(c.cyber||[]).length?'':'data-empty'}><h3>Cybernetyka <span class="mut" title="suma punktów cyberpsychozy wszczepów">· cbrps ${(c.cyber||[]).reduce((n,x)=>n+(+x.p||0),0)}</span></h3><table>${(c.cyber||[]).map((t,i)=>`<tr title="${esc(catl.find(e=>e.id===t.ref)?.eff||'')}"><td style="width:60%"><input data-c="${i}|name" value="${esc(t.name)}"></td><td style="width:80px"><input data-c="${i}|p" type="number" title="punkty cyberpsychozy" value="${esc(t.p)}"></td><td>${(m=>cmTxt(m)?`<label class="ck cyw" title="Premia liczona automatycznie w walce i rzutach – odznacz, jeśli wszczep jest wyłączony albo uszkodzony"><input type="checkbox" data-coff="${i}" ${t.off?'':'checked'}> ${esc(cmTxt(m))}</label>`:'')(cmOf(t))}</td><td><button class="sm" data-cp="${i}" title="Test cyberpsychozy">test</button></td><td><button class="sm" data-cx="${i}">×</button></td></tr>`).join('')}</table>
 <div class="tools"><button class="sm" id="addCy">+ wszczep</button><button class="sm" data-cat="cyber">+ z katalogu</button></div></div>
 <div class="card" style="grid-column:1/-1" ${(c.items||[]).length?'':'data-empty'}><h3>Ekwipunek</h3><table>${(c.items||[]).map((t,i)=>`<tr><td style="width:40%"><input data-it="${i}|n" value="${esc(t.n)}"></td><td style="width:64px"><input data-it="${i}|q" type="number" min="0" value="${esc(t.q??1)}" title="ilość"></td><td><input data-it="${i}|note" value="${esc(t.note||'')}" placeholder="uwagi"></td><td style="white-space:nowrap">${(e=>e&&(e.fx||e.kind==='drug'))(catl.find(x=>x.id===t.ref))?`<button class="sm pri" data-take="${i}" title="${esc(fxSum(catl.find(x=>x.id===t.ref).fx)||'')}">zażyj</button>`:''}<button class="sm" data-ix="${i}">×</button></td></tr>`).join('')}</table>
 <div class="tools"><button class="sm" id="addIt">+ przedmiot</button><button class="sm" data-cat="">+ z katalogu</button></div></div>
 <div class="card" ${c.gear?'':'data-empty'}><h3>Sprzęt – notatki</h3><textarea data-k="gear">${esc(c.gear)}</textarea></div>
 <div class="card" ${c.notes?'':'data-empty'}><h3>Notatki, fobie, uzależnienia</h3><textarea data-k="notes">${esc(c.notes)}</textarea></div>
 <div class="card" style="grid-column:1/-1"><h3>Znajomi z przeszłości (NPC)</h3><div id="npSheet"></div></div></div>`;
 const info2=`<p class="mut">Właściciel: <b>${esc(c.ownerLogin)}</b> · ${c.game?`gra „${esc(c.gameName)}”, drużyna „${esc(c.groupName||'—')}”`:'nieprzydzielona do żadnej gry'}${editable(c)?'':' · tylko podgląd'}</p>`;
 const ed=editable(c)&&sheetEdit,empt=!(c.talents||[]).length&&!(c.cyber||[]).length&&!(c.items||[]).length;
 $('#editC').classList.toggle('hide',!editable(c));$('#editC').textContent=sheetEdit?'✔ gotowe':'✏ edytuj kartę';$('#editC').classList.toggle('pri',sheetEdit);
 $('#sheet').innerHTML=info2+(editable(c)&&!sheetEdit&&empt?`<p class="mut">Karta w trybie podglądu – kliknij umiejkę, żeby rzucić. Sprzęt i wszczepy kupisz w <a href="#" data-goks>Księdze</a>, a „✏ edytuj kartę” pozwala zmieniać wartości.</p>`:'')
  +`<fieldset class="ro ${ed?'':'view'}" ${editable(c)?'':'disabled'}>`+$('#sheet').innerHTML+'</fieldset>';renderNpSheet()}
/* ---------- karta: broń, którą postać nosi ---------- */
const wOpen=new Set();
function wCard(c){const cb=c.cb||{w:[],sel:0,ar:{}},ws=cb.w||[],sel=+cb.sel||0,cy=cyberCM(c),ar=cb.ar||{};
 const tot=ws.reduce((n,w)=>n+wtOf(w),0),cyl=cmTxt(cy);
 const pips=w=>{const r=relOf(w),m=relM(w);return`<span class="pips" title="niezawodność ${r}/${m}">${'<i class="on"></i>'.repeat(r)}${'<i></i>'.repeat(Math.max(0,m-r))}</span>`};
 const bon=w=>w.k==='melee'?(cy.melee?[`+${cy.melee} ${cy.by.melee}`]:[]):w.k==='gun'?[...((smartOf(w)&&cy.smart>cy.gun)?[`+${cy.smart} ${cy.by.smart}`]:cy.gun?[`+${cy.gun} ${cy.by.gun}`]:[]),...(cy.snipe?[`+${cy.snipe} na dalekim zasięgu z celowaniem (${cy.by.snipe})`]:[])]:[];
 const pl=w=>{const b=w.k==='melee'?cy.melee:w.k==='gun'?Math.max(cy.gun,smartOf(w)?cy.smart:0):0,p=fxPool(c,'Refleks',WSK[w.k],b);return p.dice.join('+')+(p.x?(p.x>0?'+':'')+p.x:'')};
 const row=(w,i)=>{const e=wCat(w),g=w.k==='gun',key=c.id+'|'+i,rel=relOf(w);
  return`<details class="wtile ${sel===i?'sel':''}" data-wk="${esc(key)}" ${wOpen.has(key)?'open':''}><summary>
   <span class="wn">${sel===i?'<span class="chip ok" title="tej broni używasz w walce">w ręku</span> ':''}<b>${esc(w.n)}</b><small class="mut">${esc(WK[w.k]||'')}${smartOf(w)?' · smart':''}</small></span>
   <span data-l="obr.">${esc(w.d)}</span><span data-l="kryt.">${esc(w.c)}</span><span data-l="zasięg">${w.k==='melee'?'wręcz':esc(w.r)+' pól'}</span><span data-l="szybkostrz.">${g?esc(w.rof):'–'}</span>
   <span data-l="amunicja">${g||w.k==='throw'?`<b class="${+w.a?'':'bad'}">${esc(+w.a||0)}</b>/${esc(w.mag||0)}${g?` <small class="mut">+${esc(w.mags||0)} mag.</small>`:''}`:'–'}</span>
   <span data-l="niezawodność">${g?pips(w):'–'}</span><span data-l="waga">${wtOf(w)?esc(kg(wtOf(w))):'–'}</span>
   <span class="wst">${w.jam?'<span class="chip bad">zacięta</span>':''}${g&&rel===0?'<span class="chip bad">zniszczona</span>':''}<button type="button" class="sm pri wgo" data-wa="atk|${i}" title="${g?'Strzelaj – wybierzesz cel i rodzaj strzału':'Atakuj – wybierzesz cel'}">⚔</button></span></summary>
   <div class="wbody"><p>Pula ataku: <b>${esc(pl(w))}</b> <span class="mut">(Refleks + ${esc(WSK[w.k])}${bon(w).length?'; wszczepy: '+esc(bon(w).join(', ')):''}; bez modyfikatorów sytuacji)</span></p>
   ${g?`<p class="mut">Niezawodność ${rel}/${relM(w)}: każdy fumbl przy forsowanym strzale zabiera punkt, przy 0 broń jest zniszczona. Naprawa (test kumulatywny): każdy sukces +1, do maksimum.</p>`:''}
   ${e?.eff?`<p>${esc(e.eff)}</p>`:''}${e?.desc?`<p class="mut">${esc(e.desc)}</p>`:''}
   <div class="tools">${sel!==i?`<button class="sm" data-wa="sel|${i}">✋ weź do ręki</button>`:''}<button class="sm pri" data-wa="atk|${i}">⚔ atakuj</button>
   ${g||w.k==='throw'?`<button class="sm" data-wa="reload|${i}">↻ przeładuj</button>`:''}${w.jam?`<button class="sm" data-wa="jam|${i}">🔧 usuń zacięcie</button>`:''}${g&&rel>0&&rel<relM(w)?`<button class="sm" data-wa="fix|${i}" title="Umysł + Technika, każdy sukces = 1 punkt">🔧 napraw</button>`:''}
   <button class="sm" data-wa="ed|${i}">✏ zmień</button></div></div></details>`};
 return`<div class="card wcard" style="grid-column:1/-1" ${ws.length?'':'data-empty'}><h3>Broń <span class="mut">· dźwigasz ${esc(kg(tot))}</span></h3>
 ${ws.length?`<div class="whead"><span>broń</span><span>obr.</span><span>kryt.</span><span>zasięg</span><span>szybkostrz.</span><span>amunicja</span><span>niezawodność</span><span>waga</span><span></span></div>${ws.map(row).join('')}`:'<p class="mut">Brak broni. Kup ją w katalogu albo dodaj wzorzec.</p>'}
 <p class="mut">Pancerz: ${Object.entries(LOC).map(([k,n])=>`${n} <b>${+ar[k]||0}</b>`).join(' · ')}${cyl?` · Wszczepy w walce: ${esc(cyl)}`:''}</p>
 <div class="tools"><button class="sm" data-wa="ed|-1">🛡 broń i pancerz</button><button class="sm" data-cat="weapon">+ z katalogu</button></div></div>`}
$('#sheet').addEventListener('toggle',e=>{const d=e.target;if(d.matches?.('details.wtile'))d.open?wOpen.add(d.dataset.wk):wOpen.delete(d.dataset.wk)},true);
$('#sheet').addEventListener('click',e=>{const b=e.target.closest('[data-wa]');if(!b||b.closest('fieldset[disabled]'))return;if(b.closest('summary'))e.preventDefault();const c=byId(cur);if(!c)return;
 const[op,s]=b.dataset.wa.split('|'),i=+s;if(op==='ed')return gearDlg(toks.find(t=>t.char===c.id)?.id||null,c.id);
 if(!editable(c))return toast('To nie twoja postać.');
 if(op==='sel')return save({...clone(c),cb:{...(c.cb||{}),sel:i}});
 if(op==='atk'){const tk=toks.find(t=>t.char===c.id);if(!tk)return info('Brak tokenu',GAME?'Postaw najpierw token tej postaci na mapie („Token na mapę” w menu karty), potem wybierz cel.':'Walka działa w grze – wejdź do kampanii i postaw token postaci na mapie.');
  if(+c.cb?.sel!==i)save({...clone(c),cb:{...(c.cb||{}),sel:i}});return shootDlg(c,i,tk)}
 wAct(op,c,toks.find(t=>t.char===c.id)||null,i)});
/* ---------- strzał prosto z karty: cel, rodzaj strzału, okoliczności → rzut w zakładce Walka ze wszystkimi modyfikatorami ----------
   Rodzaje strzału to liczba kości amunicji (zasady walki): pojedynczy 0, krótka seria połowa szybkostrzelności, pełna seria cała,
   ogień zaporowy – pełna seria, a szóstki amunicji trafiają innych w polu celu. Zużycie: suma oczek kości amunicji + 1 nabój. */
async function shootDlg(c,i,tk){const w=(c.cb?.w||[])[i];if(!w)return;const g=w.k==='gun',R=Math.max(0,+w.rof||0),a=+w.a||0;
 const others=toks.filter(t=>t.id!==tk.id&&!ti(t).incap).map(t=>{const d=dist(tk,t);return{t,i:ti(t),d,ok:w.k==='melee'?d<=1:los(tk,t)}}).sort((x,y)=>y.ok-x.ok||(y.i.side==='wróg')-(x.i.side==='wróg')||x.d-y.d);
 if(!others.length)return info('Brak celu','Na mapie nie ma nikogo, w kogo można celować.');
 const tg0=tk.tg&&others.some(o=>o.t.id===tk.tg&&o.ok)?tk.tg:others[0].t.id;
 const half=Math.max(1,Math.ceil(R/2)),bul=n=>n?`ok. ${Math.round(n*3.5+1)} naboi`:'1 nabój';
 const modes=!g?[]:[['single',0,'Pojedynczy','celny strzał, bez kości amunicji',bul(0)],...(R>=2?[['short',half,'Krótka seria',`${half} k6 amunicji – szóstki dodają obrażenia`,bul(half)]]:[]),
  ...(R>=2?[['full',R,'Pełna seria',`${R} k6 amunicji – więcej szóstek, więcej obrażeń`,bul(R)]]:[]),...(R>=3?[['supp',R,'Ogień zaporowy',`${R} k6 amunicji – szóstki trafiają też innych w polu celu`,bul(R)]]:[])];
 $('#dlgT').textContent=`${g?'Strzał':'Atak'}: ${w.n}`;
 $('#dlgB').innerHTML=`<div class="wiz shoot">${g?`<p class="mut">Magazynek <b class="${a?'':'bad'}">${a}/${+w.mag||0}</b>, zapas ${+w.mags||0} · szybkostrzelność ${R}${w.jam?' · <b class="bad">zacięta</b>':''}</p>`:''}
  <label>Cel<select data-sh="tg">${others.map(o=>`<option value="${esc(o.t.id)}" ${o.t.id===tg0?'selected':''}>${esc(o.i.name)} · ${esc(o.i.side)} · ${o.d} pól${o.ok?'':w.k==='melee'?' · za daleko na wręcz':' · za ścianą'}</option>`).join('')}</select></label>
  ${g?`<h4>Rodzaj strzału</h4><div class="shm">${modes.map((m,j)=>`<label class="ck shmo"><input type="radio" name="shm" value="${m[0]}" data-n="${m[1]}" ${j===0?'checked':''} ${a?'':'disabled'}> <b>${m[2]}</b> <span class="mut">– ${esc(m[3])} (${m[4]})</span></label>`).join('')}</div>`:''}
  <h4>Okoliczności</h4><div class="fmods">
   <label class="tgl"><input type="checkbox" data-sh="aim" ${$('#fAim').checked?'checked':''}><span>🎯 ${g?'celował':'przygotowany'}</span></label>
   <label class="tgl"><input type="checkbox" data-sh="mov"><span>🏃 cel w ruchu</span></label>
   <label class="tgl"><input type="checkbox" data-sh="def"><span>😶 cel zaskoczony</span></label></div>
  <p class="mut">Program sam liczy zasięg, osłonę, światło, wszczepy i stan postaci. Wynik pokaże się w zakładce Walka – tam go zastosujesz albo sforsujesz.</p></div>`;
 const ok=$('#dlgF button[value=ok]'),okT=ok.textContent;ok.textContent=g?(a?'🎲 Strzelaj':'↻ Przeładuj'):'🎲 Atakuj';
 dlg.returnValue='';dlg.showModal();
 const r=await new Promise(res=>dlg.onclose=()=>{ok.textContent=okT;if(dlg.returnValue!=='ok')return res(null);const q=k=>$(`#dlgB [data-sh="${k}"]`),m=$('#dlgB input[name=shm]:checked');
  res({tg:q('tg').value,aim:q('aim').checked,mov:q('mov').checked,def:q('def').checked,mode:m?.value||'',n:+(m?.dataset.n||0)})});
 if(!r)return;if(g&&!a)return wAct('reload',c,tk,i);
 FS.a=tk.id;FS.t=r.tg;FS.res=null;putTok(tk.id,{tg:r.tg});tab('fight');renderFight();$('#fW').value=String(i);
 $('#fAim').checked=r.aim;$('#fMov').checked=r.mov;$('#fDef').checked=r.def;$('#fCall').checked=false;
 if(g){$('#fAmmo').value=String(r.n);$('#fSix').value=r.mode==='supp'?'spread':'dmg'}
 renderFight();const why=calc().why;if(why)return info('Nie da się zaatakować',esc(why));
 if(g&&r.n&&+$('#fAmmo').value<r.n)toast(`Za mało naboi na pełną serię – rzucasz ${$('#fAmmo').value} k6 amunicji.`);
 await fightRoll();$('#fRes')?.scrollIntoView({block:'center',behavior:'smooth'})}
/* ---------- kreator postaci krok po kroku + karta w trybie podglądu ----------
   Zasady tworzenia (z zasad grupy) są tylko PODPOWIEDZIĄ – kreator nic nie blokuje (silne i słabe postacie, bossowie):
   cechy standardowo A, B, B, C; 16 podniesień umiejek (D=1 … A=4);
   dwie specjalności zawodowe roli i dwie ogólne, każda na +1. Poniżej tylko nazwy i umiejka, do której się dodają. */
const RINFO={
 Nomada:{lead:'Umysl',sec:'Refleks',spec:[['Drifter','Kierowanie'],['Znajomość pojazdów','Wiedza'],['Tabor rodzinny','Przetrwanie'],['Mechanik plemienia','Technika'],['Człowiek plemienia','Charyzma'],['Człowiek z Badlands','Wytrzymałość'],['Ranger','Przetrwanie']]},
 Solo:{lead:'Refleks',sec:'Cialo',spec:[['Wyczucie zagrożenia','Przetrwanie'],['Wykrycie słabości',''],['Błyskawiczna reakcja','Szybkość'],['Precyzyjny atak','Strzelanie'],['Wyjście z opresji','Sprawność'],['Mistrz taktyki','Wiedza']]},
 Fixer:{lead:'Psyche',sec:'Umysl',spec:[['Układy i klienci','Wiedza'],['Targowanie się','Charyzma'],['Horyzont możliwości','Empatia'],['Wazeliniarz','Charyzma'],['Zaopatrzeniowiec','Wiedza'],['Paser','Przetrwanie'],['Dyktator','Siła Woli']]},
 Technik:{lead:'Umysl',sec:'Refleks',spec:[['Złomiarz','Technika'],['Wytwórca','Technika'],['Wynalazca','Technika'],['Ulepszacz','Technika'],['Serwisant','Technika']]},
 Medtechnik:{lead:'Umysl',sec:'Psyche',spec:[['Diagnosta','Empatia'],['Chirurg','Technika'],['Farmaceuta','Technika'],['Techmed','Technika'],['Neurochirurg','Technika'],['Psychorekonstruktor','Empatia']]},
 Korp:{lead:'Umysl',sec:'Psyche',spec:[['Bestia biznesu',''],['Dyplomata',''],['Technokrata',''],['Zasoby finansowe',''],['Zasoby HR',''],['Zasoby PMC',''],['Zasoby R&D','']]},
 Glina:{lead:'Psyche',sec:'Umysl',spec:[['Karierowicz','Charyzma'],['Zły/dobry glina','Siła Woli'],['Szczur miejski','Przetrwanie'],['Śledczy','Percepcja'],['Wsparcie','Przetrwanie']]},
 Punk:{lead:'Refleks',sec:'Psyche',spec:[['Bestia z Ulicy','Walka Wręcz'],['Człowiek Ulicy','Charyzma'],['Diler','Charyzma'],['Człowiek mafii','Charyzma'],['Siekacz','Walka Wręcz']]},
 Netrunner:{lead:'Umysl',sec:'Refleks',spec:[['Nettechnik','Technika'],['Cybertechnik','Technika'],['Dektechnik','Technika'],['Programista','Technika'],['Interface','']]},
 Rocker:{lead:'Psyche',sec:'Umysl',spec:[['Szarpidrut','Charyzma'],['Bestia sceniczna','Empatia'],['Charyzmatyk','Charyzma'],['Człowiek sceny','Opanowanie'],['Efekciarz','Technika'],['Twórca','Wiedza'],['Konstruktor','Technika']]},
 Inna:{lead:'',sec:'',spec:[]}};
const GSPEC={Atletyka:['Skoczek','Nurek'],Szybkość:['Sprinter'],Wytrzymałość:['Twardziel'],
 Wiedza:['Taktyk','Biolmed','Znajomość Badlands','Znajomość Nomadów','Znajomość przestępczości','Znajomość paserstwa'],Percepcja:['Spostrzegawczy'],
 Przetrwanie:['Bushcraft','Miejski szpicel','Myślistwo','Wędkarstwo'],Technika:['Chemik','Cybernetyk','Mikroelektronik','Mechanik AV','Mechanik samochodowy','Pierwsza pomoc','Prowizorka','Ratownictwo medyczne'],
 Charyzma:['Handlarz','Cwaniak','Dyplomata','Aktorstwo','Grypsera'],Empatia:['Empata','Współczujący'],Opanowanie:['Zimne nerwy','Zabójca'],'Siła Woli':['Przesłuchiwanie','Zastraszanie','Blefowanie'],
 Kierowanie:['Krosowiec'],Sprawność:['Zręczne palce','Skradanie się'],Strzelanie:['Grenadier','Łucznik','Rewolwerowiec','Snajper','Strzelec','Szkolenie plot','Szkolenie ppanc'],'Walka Wręcz':['Aikido','Nożownik','Rozrabiaka']};
const SKPTS=16,lvCost=l=>l?LV.indexOf(l)+1:0;
let WZ=null;
function wizStart(){const b=blank();WZ={step:1,c:{...b,name:'',attr:{Cialo:'',Refleks:'',Umysl:'',Psyche:''}},prof:[],gen:[]};$('#wiz').classList.remove('hide');$('#sheetWrap').classList.add('hide');renderWiz()}
function wizClose(){WZ=null;$('#wiz').classList.add('hide');$('#sheetWrap').classList.remove('hide')}
function wizAttrLeft(){const want={A:1,B:2,C:1},a=WZ.c.attr;for(const v of Object.values(a))if(v&&v in want)want[v]--;return want}
const wizAttrStd=()=>Object.values(wizAttrLeft()).every(v=>v===0);
function wizSkUsed(){return Object.values(WZ.c.skills).reduce((n,l)=>n+lvCost(l),0)}
function wizOk(step){const c=WZ.c;
 if(step===1)return c.name.trim()?'':'Wpisz imię albo ksywę postaci.';
 if(step===2)return Object.values(c.attr).every(Boolean)?'':'Ustaw poziom każdej z czterech cech.';
 return ''}
function renderWiz(){const c=WZ.c,st=WZ.step,R=RINFO[c.role]||RINFO.Inna,steps=['Kim jesteś','Cechy','Umiejętności','Specjalności','Gotowe'];
 let h=`<div class="wzsteps">${steps.map((s,i)=>`<span class="${i+1===st?'on':i+1<st?'done':''}">${i+1}. ${s}</span>`).join('')}</div>`;
 if(st===1)h+=`<h2>Kim jest twoja postać?</h2><div class="row"><div><label>Imię / ksywa</label><input id="wzN" value="${esc(c.name)}" placeholder="np. Kira „Iskra”" autofocus></div>
  <div class="f0"><label>Kolor tokenu</label><input id="wzCol" type="color" value="${esc(c.color)}" style="width:70px;padding:2px"></div></div>
  <p class="mut" style="margin-top:14px">Wybierz rolę. Rola daje specjalności zawodowe i podpowiada, która cecha jest najważniejsza.</p>
  <div class="wztiles">${ROLES.map(r=>{const i=RINFO[r]||{};return`<button type="button" class="wzt ${r===c.role?'on':''}" data-wr="${esc(r)}"><b>${esc(r)}</b>${i.lead?`<small>wiodąca: ${esc(ATTR[i.lead])}<br>druga: ${esc(ATTR[i.sec])}</small>`:'<small>własna rola</small>'}</button>`}).join('')}</div>`;
 if(st===2){const l=wizAttrLeft();h+=`<h2>Cechy</h2><p class="mut">Każda cecha dostaje kość: <b>A</b> (k12, najlepsza), <b>B</b> (k10), <b>C</b> (k8) albo <b>D</b> (k6). Standardowy rozkład to jedna A, dwie B i jedna C, ale możesz ustawić każdą cechę dowolnie (np. za zgodą MG). Postać wyjątkowa – legenda, boss – może mieć cechę na <b>dwie kości</b> (np. AA): rzuca obiema plus umiejętnością.</p>
  <p>Standardowo zostało: ${['A','B','C'].map(v=>`<span class="chip ${l[v]>0?'warn':''}">${v} × ${Math.max(0,l[v])}</span>`).join(' ')} ${R.lead?`<button type="button" class="sm" id="wzAuto">ustaw wg roli (${esc(c.role)})</button>`:''}</p>
  <div class="wzattr">${Object.entries(ATTR).map(([k,n])=>`<div class="wza ${k===R.lead?'lead':''}"><b>${n}</b><small>${SK[k].join(', ')}</small><div class="wzseg">${['A','B','C','D'].map(v=>`<button type="button" class="${(c.attr[k]||'')[0]===v?'on':''}" data-wa="${k}|${v}">${v}</button>`).join('')}</div><label class="wz2">druga kość <select data-wa2="${k}"><option value="">—</option>${['A','B','C','D'].map(v=>`<option ${(c.attr[k]||'')[1]===v?'selected':''}>${v}</option>`).join('')}</select></label>${k===R.lead?'<small class="wzhint">cecha wiodąca roli</small>':k===R.sec?'<small class="wzhint">cecha druga roli</small>':''}</div>`).join('')}</div>${Object.values(c.attr).every(Boolean)&&!wizAttrStd()?`<p class="warn" style="margin-top:10px">Twój rozkład (${Object.entries(ATTR).map(([k,n])=>`${n} ${c.attr[k]}`).join(', ')}) różni się od standardowego – upewnij się, że MG się zgadza.</p>`:''}`}
 if(st===3){const u=wizSkUsed();h+=`<h2>Umiejętności</h2><p class="mut">Standardowo jest <b>${SKPTS}</b> podniesień. Poziom D kosztuje 1, C – 2, B – 3, A – 4. Umiejka bez poziomu też działa (rzucasz samą cechą). Limit nie jest sztywny – doświadczona postać albo boss może mieć więcej, słabsza mniej.</p>
  <p class="wzleft ${u>SKPTS?'warn':''}">${u>SKPTS?`Wydane: <b>${u}</b> – o ${u-SKPTS} ponad standardowe ${SKPTS} (uzgodnij z MG)`:`Zostało: <b>${SKPTS-u}</b> z ${SKPTS}`}</p>
  <div class="sheet">${Object.entries(ATTR).map(([k,n])=>`<div class="attr"><h3>${n} <span class="chip">${esc(c.attr[k]||'–')}</span></h3>${SK[k].map(s=>{const v=c.skills[s]||'';return`<div class="sk wzsk"><span>${s}</span><span class="wzpm"><button type="button" class="sm" data-ws="${esc(s)}|-1" ${v?'':'disabled'}>−</button><b>${v||'–'}</b><button type="button" class="sm" data-ws="${esc(s)}|1" ${v==='A'?'disabled':''}>+</button></span></div>`}).join('')}</div>`).join('')}</div>`}
 if(st===4){h+=`<h2>Specjalności</h2><p class="mut">Specjalność to +1 do rzutu na swoją umiejkę w pasującej sytuacji. Standardowo ${R.spec.length?'<b>2 zawodowe</b> (z roli) i ':''}<b>2 ogólne</b> – możesz wybrać więcej albo mniej.</p>`;
  if(R.spec.length)h+=`<h3>Zawodowe – ${esc(c.role)} <span class="chip ${WZ.prof.length===2?'':'warn'}">wybrane ${WZ.prof.length} (standardowo 2)</span></h3><div class="wztiles">${R.spec.map(([n,s])=>`<button type="button" class="wzt ${WZ.prof.includes(n)?'on':''}" data-wp="${esc(n)}"><b>${esc(n)}</b><small>${s?'+1 do: '+esc(s):'specjalna – opis u MG'}</small></button>`).join('')}</div>`;
  h+=`<h3 style="margin-top:14px">Ogólne <span class="chip ${WZ.gen.length===2?'':'warn'}">wybrane ${WZ.gen.length} (standardowo 2)</span></h3><div class="wzgen">${Object.entries(GSPEC).map(([s,l])=>`<div><small class="mut">${esc(s)}</small>${l.map(n=>`<button type="button" class="sm ${WZ.gen.some(g=>g[0]===n&&g[1]===s)?'on':''}" data-wg="${esc(n)}|${esc(s)}">${esc(n)}</button>`).join('')}</div>`).join('')}</div>`}
 if(st===5){h+=`<h2>${esc(c.name)} – ${esc(c.role)}</h2><div class="wzsum"><p><b>Cechy:</b> ${Object.entries(ATTR).map(([k,n])=>`${n} ${c.attr[k]}`).join(' · ')}</p>
  <p><b>Umiejętności:</b> ${Object.entries(c.skills).filter(([,v])=>v).map(([s,v])=>`${esc(s)} ${v}`).join(', ')||'brak'}${SKPTS-wizSkUsed()>0?` <span class="chip warn">niewydane: ${SKPTS-wizSkUsed()}</span>`:SKPTS-wizSkUsed()<0?` <span class="chip warn">${wizSkUsed()-SKPTS} ponad standard</span>`:''}</p>
  <p><b>Specjalności:</b> ${[...WZ.prof.map(n=>n),...WZ.gen.map(g=>g[0])].map(esc).join(', ')||'brak'}</p>
  <p class="mut">Po utworzeniu postaci kupisz sprzęt i wszczepy w <b>Księdze</b>. Obrażenia, stres i CUF karta policzy sama – a w edycji karty (✏) dopiszesz dodatkowe obrażenia i stres (±), talenty na wyższych poziomach i wszystko inne, czego potrzebuje nietypowa postać.</p></div>`}
 const err=st<5?wizOk(st):'';
 h+=`<div class="tools wznav"><button type="button" id="wzBack">${st===1?'Anuluj':'← Wstecz'}</button>${st<5?`<button type="button" class="pri" id="wzNext" ${err?'disabled':''}>Dalej →</button>`:'<button type="button" class="pri" id="wzDone">Utwórz postać</button>'}<span class="mut">${esc(err)}</span></div>`;
 $('#wiz').innerHTML=h;if(st===1)setTimeout(()=>$('#wzN')?.focus())}
$('#wiz').addEventListener('change',e=>{if(!WZ)return;const k=e.target.dataset?.wa2;if(!k)return;const m=(WZ.c.attr[k]||'')[0];if(!m&&e.target.value)return toast('Najpierw wybierz pierwszą kość (A–D).'),renderWiz();WZ.c.attr[k]=lvNorm(m+e.target.value);renderWiz()});
$('#wiz').addEventListener('input',e=>{if(!WZ)return;if(e.target.id==='wzN'){WZ.c.name=e.target.value;const b=$('#wzNext'),err=wizOk(1);b.disabled=!!err;b.nextElementSibling.textContent=err}if(e.target.id==='wzCol')WZ.c.color=e.target.value});
$('#wiz').addEventListener('click',async e=>{if(!WZ)return;const b=e.target.closest('button');if(!b)return;const d=b.dataset,c=WZ.c;
 if(d.wr){if(c.role!==d.wr){c.role=d.wr;WZ.prof=[]}}
 else if(d.wa){const[k,v]=d.wa.split('|'),cur=c.attr[k]||'';c.attr[k]=cur===v?'':lvNorm(v+cur.slice(1))}
 else if(b.id==='wzAuto'){const R=RINFO[c.role],rest=Object.keys(ATTR).filter(k=>k!==R.lead&&k!==R.sec);c.attr={[R.lead]:'A',[R.sec]:'B',[rest[0]]:'B',[rest[1]]:'C'}}
 else if(d.ws){const[s,dv]=d.ws.split('|'),v=c.skills[s]||'',i=v?LV.indexOf(v):-1,ni=i+(+dv);c.skills[s]=ni<0?'':LV[Math.min(3,ni)]}
 else if(d.wp){const i=WZ.prof.indexOf(d.wp);if(i>=0)WZ.prof.splice(i,1);else WZ.prof.push(d.wp)}
 else if(d.wg){const[n,s]=d.wg.split('|'),i=WZ.gen.findIndex(g=>g[0]===n&&g[1]===s);if(i>=0)WZ.gen.splice(i,1);else WZ.gen.push([n,s])}
 else if(b.id==='wzBack'){if(WZ.step===1)return wizClose();WZ.step--}
 else if(b.id==='wzNext'){if(wizOk(WZ.step))return;WZ.step++}
 else if(b.id==='wzDone'){const R=RINFO[c.role]||RINFO.Inna;
  c.talents=[...WZ.prof.map(n=>({name:n,lvl:1,skill:(R.spec.find(x=>x[0]===n)||[])[1]||''})),...WZ.gen.map(([n,s])=>({name:n,lvl:1,skill:s}))];
  c.skills=Object.fromEntries(Object.entries(c.skills).filter(([,v])=>v));c.name=c.name.trim();
  const id=rid();cur=id;wizClose();await S.put('chars/'+id,c);sheetEdit=false;
  toast(GAME&&!GM?'Postać utworzona. Poproś MG o przydział do drużyny.':'Postać utworzona.');return}
 renderWiz()});
/* karta: tryb podglądu (domyślny) i edycji */
let sheetEdit=false;
$('#editC').onclick=()=>{sheetEdit=!sheetEdit;renderSheet()};

function save(c){if(!editable(byId(c.id))&&byId(c.id))return toast('To nie twoja postać.');S.put('chars/'+c.id,(({id,...r})=>r)(c))}
const clone=c=>JSON.parse(JSON.stringify(c));
$('#sheet').addEventListener('change',e=>{const c=clone(byId(cur));if(!c)return;const t=e.target;
 if(t.dataset.k){const[a,b]=t.dataset.k.split('.');const v=t.type==='number'?+t.value:t.value;if(b)(c[a]??={})[b]=v;else c[a]=v}
 else if(t.dataset.t){const[i,k]=t.dataset.t.split('|');c.talents[i][k]=k==='lvl'?+t.value:t.value}
 else if(t.dataset.c){const[i,k]=t.dataset.c.split('|');c.cyber[i][k]=k==='p'?+t.value:t.value}
 else if(t.dataset.coff!==undefined){const x=c.cyber[+t.dataset.coff];if(t.checked)delete x.off;else x.off=1}
 else if(t.dataset.it){const[i,k]=t.dataset.it.split('|');c.items[i][k]=k==='q'?+t.value:t.value}else return;save(c)});
$('#sheet').addEventListener('click',e=>{const t=e.target,c0=byId(cur);if(t.dataset.goks!==undefined){e.preventDefault();return tab('ks',1)}if(!c0||t.closest('fieldset[disabled]'))return;const c=clone(c0);
 const m=t.closest('[data-m]');if(m&&t.dataset.i){const k=m.dataset.m,i=+t.dataset.i;c[k]=c[k]===i+1?i:i+1;return save(c)}
 if(t.dataset.r){const[a,s]=t.dataset.r.split('|');$('#who').value=c.id;$('#rA').value=a;fillSkills();$('#rS').value=s;talentHint();$('#rL').value='';openTray();$('#roll').focus();return}
 if(t.dataset.cuf!==undefined){const v=+t.dataset.cuf;c.cufPen=v?Math.max(0,(c.cufPen||0)+v):0;return save(c)}
 if(t.id==='addT'){c.talents.push({name:'Talent',lvl:1,skill:''});return save(c)}
 if(t.id==='addCy'){c.cyber.push({name:'Wszczep',p:1});return save(c)}
 if(t.id==='addIt'){c.items=[...(c.items||[]),{n:'Przedmiot',q:1,note:''}];return save(c)}
 if(t.dataset.ix){c.items.splice(+t.dataset.ix,1);return save(c)}
 if(t.dataset.cat!==undefined)return openCat(c.id,t.dataset.cat);
 if(fxClick(t,c))return;
 if(t.dataset.tx){c.talents.splice(+t.dataset.tx,1);return save(c)}
 if(t.dataset.cx){c.cyber.splice(+t.dataset.cx,1);return save(c)}
 if(t.dataset.cp){$('#who').value=c.id;$('#cpP').value=c.cyber[+t.dataset.cp].p;cyberTest(c.cyber[+t.dataset.cp].name)}});
$('#newC').onclick=()=>wizStart();
$('#t-sheet').addEventListener('click',e=>{if(e.target.closest('[data-wizgo]'))wizStart()});
$('#newBlank').onclick=async()=>{const c={...blank(),id:rid()};cur=c.id;sheetEdit=true;await S.put('chars/'+c.id,(({id,...r})=>r)(c));if(GAME&&!GM)toast('Postać utworzona. Poproś MG o przydział do drużyny.')};
$('#delC').onclick=async()=>{const c=byId(cur);if(c&&mineC(c)&&await ask('Usunąć postać?',`„${esc(c.name)}” zostanie skasowana na zawsze.`))S.del('chars/'+c.id)};
$('#tokC').onclick=()=>{const c=byId(cur);if(!c||noTeam())return;if(!inTeam(c))return info('Poza drużyną','Ta postać nie jest przydzielona do tej drużyny.');if(toks.some(t=>t.char===c.id))return info('Token już stoi','Ta postać ma już token na mapie.');
 const id=rid();S.put(tp('toks/')+id,{char:c.id,name:c.name,x:1+toks.length%W,y:1,color:c.color})};

/* ---------- mapa ---------- */
function cells(){const s=map.cells||'';return s.length===W*H?s:'-'.repeat(W*H)}
function renderMap(){const m=$('#map'),box=m.parentElement.clientWidth||700;CS=Math.max(18,Math.min(44,Math.floor(box/W)));
 m.style.width=W*CS+'px';m.style.height=H*CS+'px';const fg=fogShow()?fogs():'';m.classList.toggle('gmfog',GM);m.style.backgroundImage=map.bg?`url("${upUrl(map.bg,map.bgx)}")`:'';m.style.backgroundSize=map.fit==='contain'?'contain':'100% 100%';m.classList.toggle('nogrid',map.grid===0);const cs=cells();
 let h='';for(let i=0;i<W*H;i++)h+=`<div class="c ${cs[i]==='-'?'':cs[i]}${fg&&fg[i]==='0'?' fg':''}" style="left:${i%W*CS}px;top:${Math.floor(i/W)*CS}px;width:${CS}px;height:${CS}px"></div>`;
 const act=ini.list?.[ini.cur]?.id;
 h+=toks.map(t=>{const c=t.char?byId(t.char):null;const name=c?.name||t.name||'?';const mh=c?maxH(c):+t.max||0,dm=c?c.dmg:+t.dmg||0;
  const side=t.side||(t.char?'pc':'wróg'),inc=mh>0&&dm>=mh;
  return`<div class="tok ${act===t.id?'act':''} ${fg&&GM&&fg[t.y*W+t.x]==='0'?'infog':''} ${side==='wróg'?'foe':''} ${inc?'incap':''} ${t.pr?'prone':''} ${FS.t===t.id?'tgt':''}" data-id="${esc(t.id)}" title="${esc(name)}${inc?' – obezwładniony':''}${t.pr?' – leży':''}${t.sup?' – przygwożdżony':''}" style="left:${t.x*CS+2}px;top:${t.y*CS+2}px;width:${CS-4}px;height:${CS-4}px;background:${esc(c?.color||t.color||'#555')}">${esc(name.slice(0,2))}${mh?`<span class="hb"><i style="width:${Math.max(0,100*(mh-dm)/mh)}%"></i></span>`:''}${t.sup?'<span class="tb sup" title="przygwożdżony">!</span>':''}${t.cuf?'<span class="tb cuf" title="czeka na test CUF">?</span>':''}${c?.fx?.length?`<span class="tb drug ${c.fx.some(f=>f.ph==='main')?'':'down'}" title="${esc(c.fx.map(f=>f.n+(f.ph==='down'?' (zjazd)':'')).join(', '))}">⚗</span>`:''}</div>`}).join('');
 const ar=toks.filter(t=>t.tg&&T(t.tg)&&t.tg!==t.id).map(t=>{const o=T(t.tg),c=v=>v*CS+CS/2,fx=c(t.x),fy=c(t.y),tx=c(o.x),ty=c(o.y),L=Math.hypot(tx-fx,ty-fy)||1,k=Math.max(0,L-CS*.45)/L;
  return`<line x1="${fx}" y1="${fy}" x2="${fx+(tx-fx)*k}" y2="${fy+(ty-fy)*k}" class="${(t.side||(t.char?'pc':'wróg'))==='wróg'?'foe':''}" marker-end="url(#ah${(t.side||(t.char?'pc':'wróg'))==='wróg'?'f':''})"/>`}).join('');
 if(ar)h+=`<svg class="arrows" width="${W*CS}" height="${H*CS}"><defs><marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" style="fill:var(--acc2)"/></marker><marker id="ahf" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" style="fill:var(--acc)"/></marker></defs>${ar}</svg>`;
 m.innerHTML=h;m.appendChild(FXL);drawRulers();if(GM){$('#fogT').textContent=map.fog?'🌫 mgła: włączona':'🌫 mgła: wyłączona';$('#fogT').classList.toggle('on',!!map.fog)}$('#sceneT').textContent=map.scene||'Scena';if(document.activeElement!==$('#scene'))$('#scene').value=map.scene||'';
 if(document.activeElement!==$('#fCov'))$('#fCov').value=coverAr();renderFight()}
let drag=null,paint=null;
$('#map').addEventListener('pointerdown',e=>{const t=e.target.closest('.tok'),r=$('#map').getBoundingClientRect();
 if(FS.pick){if(t)fightPick(t.dataset.id);else{FS.pick=null;if(FS.back){FS.back=0;tab('fight')}$('#map').classList.remove('picking')}return}
 if(RUL){const c=cellOf(e,r);rul={x:c.x,y:c.y,x2:c.x,y2:c.y};$('#map').setPointerCapture(e.pointerId);rulers.set(ME.id,{...rul,name:ME.login,gm:GM,t:Date.now()});drawRulers();castRul();return}
 if(!t&&!(GM&&brush)&&e.pointerType!=='mouse'){const x0=e.clientX,y0=e.clientY;lp={x0,y0,tm:setTimeout(()=>{lp=null;doPing((x0-r.left)/CS,(y0-r.top)/CS,false)},600)}}
 if(GM&&fogBrush()){const c=cellOf(e,r);const a=fogs().split('');fogP={a,base:a.slice(),sx:c.x,sy:c.y};paintAt(e,r);$('#map').setPointerCapture(e.pointerId);return}
 if(t&&!(GM&&brush)){drag={el:t,id:t.dataset.id,ox:e.clientX-t.offsetLeft,oy:e.clientY-t.offsetTop};t.classList.add('drag');t.setPointerCapture(e.pointerId);return}
 if(GM&&brush){paint=cells().split('');paintAt(e,r);$('#map').setPointerCapture(e.pointerId)}});
function paintAt(e,r){const x=Math.floor((e.clientX-r.left)/CS),y=Math.floor((e.clientY-r.top)/CS);if(x<0||y<0||x>=W||y>=H)return;
 if(fogP)return fogPaint(x,y,e.shiftKey);if(!paint)return;
 const i=y*W+x;if(paint[i]===brush)return;paint[i]=brush;const el=$('#map').children[i];el.className='c '+(brush==='-'?'':brush)}
$('#map').addEventListener('pointermove',e=>{if(lp&&Math.hypot(e.clientX-lp.x0,e.clientY-lp.y0)>8){clearTimeout(lp.tm);lp=null}
 if(rul){const c=cellOf(e,$('#map').getBoundingClientRect());if(c.x!==rul.x2||c.y!==rul.y2){rul.x2=c.x;rul.y2=c.y;rulers.set(ME.id,{...rul,name:ME.login,gm:GM,t:Date.now()});drawRulers();castRul()}return}
 if(drag){drag.el.style.left=e.clientX-drag.ox+'px';drag.el.style.top=e.clientY-drag.oy+'px'}else if(paint||fogP)paintAt(e,$('#map').getBoundingClientRect())});
$('#map').addEventListener('pointerup',e=>{if(lp){clearTimeout(lp.tm);lp=null}
 if(rul){rul=null;clearTimeout(rulT);rulT=null;const o=rulers.get(ME.id);cast({k:'rul',...o,end:true});endRuler(ME.id);return}
 if(fogP){S.put(tp('table/map'),{...map,fogc:fogP.a.join('')});fogP=null;return}
 if(drag){const t=toks.find(t=>t.id===drag.id);const x=Math.max(0,Math.min(W-1,Math.round((drag.el.offsetLeft-2)/CS))),y=Math.max(0,Math.min(H-1,Math.round((drag.el.offsetTop-2)/CS)));
  drag=null;if(t){const{id,...r}=t;S.put(tp('toks/')+id,{...r,x,y})}else renderMap()}
 if(paint){S.put(tp('table/map'),{...map,cells:paint.join('')});paint=null}});
$('#map').addEventListener('dblclick',async e=>{const t=e.target.closest('.tok');if(!t){if(RUL||(GM&&brush))return;const r=$('#map').getBoundingClientRect();return doPing((e.clientX-r.left)/CS,(e.clientY-r.top)/CS,GM&&e.shiftKey)}const k=toks.find(x=>x.id===t.dataset.id);if(!k)return;
 if(k.char){cur=k.char;$('#pick').value=cur;renderSheet();tab('sheet',1);return}
 const r=await form('Token NPC',[['name','Nazwa',k.name],['dmg','Rany',k.dmg||0],['max','Obrażenia maks.',k.max||3]],'Usuń token');
 if(r==='del')return S.del(tp('toks/')+k.id);if(r){const{id,...o}=k;S.put(tp('toks/')+id,{...o,...r,dmg:+r.dmg,max:+r.max})}});
$$('[data-b]').forEach(b=>b.onclick=()=>{brush=b.dataset.b;$$('[data-b]').forEach(x=>x.classList.toggle('on',x===b));renderMap()});
$('#addTok').onclick=async()=>{const r=await form('Nowy token NPC',[['name','Nazwa','Ochroniarz'],['max','Obrażenia maks.',3]]);if(r&&r!=='del')S.put(tp('toks/')+rid(),{name:r.name,max:+r.max,dmg:0,x:W-2,y:1+toks.length%H,color:'#6b6b8a',side:'wróg',sk:{R:'C',gun:'D',melee:'D',throw:'',cuf:'C'},cb:gearGuess('')})};
$('#clrMap').onclick=async()=>{if(await ask('Wyczyścić teren?','Tokeny zostaną.'))S.put(tp('table/map'),{...map,cells:''})};
$('#scene').onchange=()=>S.put(tp('table/map'),{...map,scene:$('#scene').value});
new ResizeObserver(()=>renderMap()).observe($('.mapwrap'));

/* ---------- mgła wojny, ping, linijka ---------- */
// mgła: map.fog włącza ją dla graczy, map.fogc to pola ('1' odsłonięte, '0' zasłonięte); żetony NPC we mgle serwer ukrywa przed graczami
var fogP=null,RUL=false,rul=null,rulT=null,lp=null;const rulers=new Map();
const FXL=document.createElement('div');FXL.id='mapfx';FXL.innerHTML='<svg id="rsvg"></svg>';
function fogs(){const s=map.fogc||'';return s.length===W*H?s:'0'.repeat(W*H)}
function fogBrush(){return brush==='R'||brush==='F'}
function fogShow(){return!!map.fog||(GM&&fogBrush())}
function cellOf(e,r){return{x:Math.max(0,Math.min(W-1,Math.floor((e.clientX-r.left)/CS))),y:Math.max(0,Math.min(H-1,Math.floor((e.clientY-r.top)/CS)))}}
function fogPaint(x,y,rect){const v=brush==='R'?'1':'0',a=fogP.a;
 if(rect){fogP.a=fogP.base.slice();const x0=Math.min(x,fogP.sx),x1=Math.max(x,fogP.sx),y0=Math.min(y,fogP.sy),y1=Math.max(y,fogP.sy);for(let yy=y0;yy<=y1;yy++)for(let xx=x0;xx<=x1;xx++)fogP.a[yy*W+xx]=v}
 else{const k=+$('#fogSz').value||1,h=k>>1;for(let yy=y-h;yy<=y+h;yy++)for(let xx=x-h;xx<=x+h;xx++)if(xx>=0&&yy>=0&&xx<W&&yy<H)a[yy*W+xx]=v;fogP.base=a.slice()}
 const ch=$('#map').children;for(let i=0;i<W*H;i++)ch[i].classList.toggle('fg',fogP.a[i]==='0')}
const fogPut=(o,msg)=>{if(noTeam())return;S.put(tp('table/map'),{...map,...o});if(msg)toast(msg)};
$('#fogT').onclick=()=>{const on=!map.fog;fogPut({fog:on,fogc:fogs()},on?'Mgła wojny włączona – gracze widzą tylko odsłonięte pola i postacie graczy.':'Mgła wojny wyłączona – gracze widzą całą mapę.')};
$('#fogAll').onclick=()=>fogPut({fogc:'1'.repeat(W*H)},'Odsłonięto całą mapę.');
$('#fogNone').onclick=async()=>{if(await ask('Zasłonić całą mapę?','Wszystkie pola znikną graczom pod mgłą (o ile mgła jest włączona).'))fogPut({fogc:'0'.repeat(W*H)})};
$('#fogPc').onclick=()=>{const a=fogs().split(''),R=3;let n=0;for(const t of toks.filter(t=>t.char||t.side==='pc')){n++;for(let y=t.y-R;y<=t.y+R;y++)for(let x=t.x-R;x<=t.x+R;x++)if(x>=0&&y>=0&&x<W&&y<H)a[y*W+x]='1'}
 if(!n)return toast('Na mapie nie ma żetonów postaci graczy.');fogPut({fogc:a.join('')},'Odsłonięto pola wokół postaci graczy.')};
function cast(o){if(TEAM&&ws&&ws.readyState===1)ws.send(JSON.stringify({op:'cast',team:TEAM,...o}))}
function doPing(x,y,focus){showPing(x,y,ME.login,GM,false);cast({k:'ping',x,y,focus});if(focus)toast('Przyciągnięto widok wszystkich w drużynie do tego miejsca.')}
function showPing(x,y,name,gm,focus){const d=document.createElement('div');d.className='ping'+(gm?' gm':'');d.style.left=x*CS+'px';d.style.top=y*CS+'px';
 d.innerHTML=`<i></i><i></i><b>${esc(gm?'MG':name)}</b>`;FXL.appendChild(d);setTimeout(()=>d.remove(),3300);
 if(focus&&!$('#t-scene').classList.contains('on')){tab('scene');renderMap()}
 if(focus){const w=$('.mapwrap');w.scrollTo({left:x*CS-w.clientWidth/2,top:y*CS-w.clientHeight/2,behavior:'smooth'});const b=w.getBoundingClientRect();if(b.bottom<0||b.top>innerHeight)w.scrollIntoView({behavior:'smooth',block:'center'})}}
$('#rulB').onclick=()=>{RUL=!RUL;$('#rulB').classList.toggle('on',RUL);$('#map').classList.toggle('ruling',RUL);if(RUL)toast('Linijka: przeciągnij po mapie. Widzą ją wszyscy w drużynie.')};
function castRul(){if(rulT)return;rulT=setTimeout(()=>{rulT=null;const o=rulers.get(ME.id);if(o&&rul)cast({k:'rul',...o})},90)}
function endRuler(uid){const o=rulers.get(uid);if(!o)return;o.end=Date.now();setTimeout(()=>{const p=rulers.get(uid);if(p&&p.end&&Date.now()-p.end>=2400){rulers.delete(uid);drawRulers()}},2500)}
function rulTxt(o){const a={x:o.x,y:o.y},b={x:o.x2,y:o.y2},d=dist(a,b),mpc=+map.mpc||0;
 return`${d} ${d===1?'pole':d%10>=2&&d%10<=4&&(d%100<10||d%100>=20)?'pola':'pól'}${mpc?` · ${Math.round(d*mpc*10)/10} m`:''}${d&&!los(a,b)?' · ściana na linii':''}`}
function drawRulers(){const s=FXL.firstChild;if(!s)return;s.setAttribute('width',W*CS);s.setAttribute('height',H*CS);const c=v=>(v+.5)*CS;
 s.innerHTML=[...rulers.entries()].map(([u,o])=>{const x1=c(o.x),y1=c(o.y),x2=c(o.x2),y2=c(o.y2),me=u===ME.id;
  return`<g class="${o.gm?'gm':''} ${o.end?'fade':''}"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/><circle cx="${x1}" cy="${y1}" r="4"/><circle cx="${x2}" cy="${y2}" r="6"/><text x="${x2+10}" y="${y2-10}">${esc(rulTxt(o))}${me?'':' – '+esc(o.gm?'MG':o.name)}</text></g>`}).join('')}
setInterval(()=>{let ch=false;for(const[u,o]of rulers)if(u!==ME?.id&&!o.end&&Date.now()-o.t>6000){rulers.delete(u);ch=true}if(ch)drawRulers()},2000);
function onCast(m){if(m.team!==TEAM)return;
 if(m.k==='ping')return showPing(m.x,m.y,m.name,m.gm,m.focus);
 if(m.k==='rul'){rulers.set(m.uid,{x:m.x,y:m.y,x2:m.x2,y2:m.y2,name:m.name,gm:m.gm,t:Date.now()});drawRulers();if(m.end)endRuler(m.uid)}}

/* ---------- czat drużyny i szepty ---------- */
// czat: g/<drużyna>/chat; szept (to: [uid]) widzą tylko nadawca i adresaci – pilnuje tego serwer
let chat=[],chatOpen=false,chatSig='';const chatNote=new Set(),chatT0=Date.now();
const chatKey=()=>'mn-chat-'+(GAME?.id||'')+'-'+(TEAM||'');
const mName=u=>{const m=members.find(x=>x.id===u);return m?(m.gm?'MG':m.login):'?'};
function chatTargets(){return members.filter(m=>m.id!==ME?.id&&(m.gm||chars.some(c=>c.owner===m.id&&c.group===TEAM)))}
const chatHtml=t=>esc(t).replace(/\n/g,'<br>');
function renderChat(){const l=chat.slice().reverse(),box=$('#chatL'),gmId=members.find(m=>m.gm)?.id;
 let seen=0;try{seen=+localStorage.getItem(chatKey())||0}catch(e){}
 const last=l.length?l[l.length-1].t||0:0;if(chatOpen&&last>seen){seen=last;try{localStorage.setItem(chatKey(),String(seen))}catch(e){}}
 const unread=l.filter(x=>(x.t||0)>seen&&x.uid!==ME?.id).length;$('#chatB .n').textContent=unread?String(unread):'';$('#chatB').classList.toggle('warn',!!unread);
 for(const x of l)if(!chatOpen&&!chatNote.has(x.id)&&x.uid!==ME?.id&&(x.t||0)>chatT0&&(x.t||0)>seen){chatNote.add(x.id);if(x.to?.length)toast(`Szept od ${x.uid===gmId?'MG':x.name}: ${x.text.slice(0,80)}`)}
 const atEnd=box.scrollHeight-box.scrollTop-box.clientHeight<40;
 box.innerHTML=l.map(x=>{const wh=x.to?.length,mine=x.uid===ME?.id,gm=x.uid===gmId;
  const who=`<b>${esc(gm?'MG':x.name||'?')}</b>${x.as&&x.as!==x.name?` <span class="mut">(${esc(x.as)})</span>`:''}`;
  const wl=wh?`<span class="wl">${mine?'szept do '+esc(x.to.map(mName).join(', ')):'szepcze do '+esc(x.to.map(u=>u===ME?.id?'ciebie':mName(u)).join(', '))}</span> `:'';
  return`<div class="cm ${wh?'wh':''} ${gm?'gmm':''} ${x.me?'emote':''}"><span class="ct">${new Date(x.t||0).toLocaleTimeString('pl',{hour:'2-digit',minute:'2-digit'})}</span> ${wl}${x.me?`<span class="tx">* ${who} ${chatHtml(x.text)}</span>`:`${who}: <span class="tx">${chatHtml(x.text)}</span>`}${GM||mine?`<button data-cdel="${esc(x.id)}" title="Usuń wiadomość">×</button>`:''}</div>`}).join('')||'<p class="mut">Brak wiadomości. Napisz pierwszą – zobaczy ją cała drużyna i MG.</p>';
 if(atEnd||chatOpen&&box.dataset.n!==String(l.length))box.scrollTop=box.scrollHeight;box.dataset.n=l.length;
 const tg=chatTargets(),sig=tg.map(m=>m.id+m.login).join();if(sig!==chatSig){chatSig=sig;const v=$('#chatTo').value;
  $('#chatTo').innerHTML='<option value="">do wszystkich w drużynie</option>'+tg.map(m=>`<option value="${esc(m.id)}">szept do: ${esc(m.gm?'MG ('+m.login+')':m.login)}</option>`).join('');$('#chatTo').value=tg.some(m=>m.id===v)?v:''}
 $('#chatT').textContent='Czat: '+(TEAM?team(TEAM).name:'brak drużyny')}
function chatToggle(on){chatOpen=on??!chatOpen;$('#chat').classList.toggle('hide',!chatOpen);if(chatOpen){renderChat();$('#chatL').scrollTop=$('#chatL').scrollHeight;$('#chatIn').focus()}}
function sendChat(){let t=$('#chatIn').value.trim();if(!t||noTeam())return;let to=$('#chatTo').value?[$('#chatTo').value]:[],me=false,mm;
 const tg=chatTargets();
 if((mm=t.match(/^\/(?:w|s|szept)\s+(\S+)\s+([\s\S]+)/i))){const n=mm[1].toLowerCase(),u=tg.find(m=>m.login.toLowerCase()===n||(m.gm&&n==='mg'));if(!u)return toast(`Nikt o nazwie „${mm[1]}” nie widzi czatu tej drużyny.`);to=[u.id];t=mm[2]}
 else if((mm=t.match(/^\/mg\s+([\s\S]+)/i))){const g=tg.find(m=>m.gm);if(!g)return toast('Jesteś MG – wybierz gracza z listy albo użyj /w nick.');to=[g.id];t=mm[1]}
 else if((mm=t.match(/^\/me\s+([\s\S]+)/i))){me=true;t=mm[1]}
 else if(/^\/(w|s|szept|mg|me)\b/i.test(t))return toast('Komendy: /w nick tekst – szept, /mg tekst – szept do MG, /me tekst – akcja postaci.');
 const c=!GM&&byId($('#who').value);
 S.put(tp('chat/')+rid(),{text:t.slice(0,1000),to,me,as:c?.name||'',uid:ME.id,name:ME.login,t:Date.now()});$('#chatIn').value=''}
$('#chatB').onclick=()=>chatToggle();$('#chatX').onclick=()=>chatToggle(false);$('#chatS').onclick=sendChat;
$('#chatIn').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();sendChat()}if(e.key==='Escape'){e.stopPropagation();chatToggle(false)}});
$('#chatL').onclick=async e=>{const b=e.target.closest('[data-cdel]');if(b&&await ask('Usunąć wiadomość?','Zniknie u wszystkich.'))S.del(tp('chat/')+b.dataset.cdel)};
$('#chatClr').onclick=async()=>{if(!GM||noTeam()||!chat.length)return;if(await ask('Wyczyścić czat drużyny?',`Usunie ${chat.length} widocznych dla ciebie wiadomości (cudzych szeptów MG nie widzi i one zostaną).`))chat.forEach(x=>S.del(tp('chat/')+x.id))};

/* ---------- inicjatywa ---------- */
const tokName=id=>{const t=toks.find(t=>t.id===id);return t?(t.char?byId(t.char)?.name:t.name)||'?':'(usunięty)'};
function joinIni(){const l=ini.list||[];if(!GM||!l.length)return;const miss=toks.filter(t=>!ti(t).incap&&!l.some(x=>x.id===t.id));if(!miss.length)return;
 const nl=clone(l);let cur=ini.cur;const cid=l[cur]?.id;miss.forEach(t=>nl.push({id:t.id,card:1+Math.floor(Math.random()*10),alt:null,two:false}));
 nl.sort((a,b)=>a.card-b.card);cur=Math.max(0,nl.findIndex(x=>x.id===cid));S.put(tp('table/init'),{...ini,list:nl,cur})}
function renderIni(){setTimeout(joinIni);const l=ini.list||[],on=!!l.length;
 $('#rnd').textContent=on?'Runda '+ini.round+' · kolejność':'';$('#rnd').hidden=!on;
 ['#next','#iniAtk','#iniEd','#endI'].forEach(s=>$(s).hidden=!on);$('#deal').textContent=on?'Rozdaj od nowa':'🂠 Rozdaj karty i zacznij walkę';$('#deal').className=on?'sm':'pri big';
 const c=l[ini.cur],ct=c&&T(c.id);let nx=null;for(let k=1;k<l.length;k++){const y=l[(ini.cur+k)%l.length];if(T(y.id)&&!ti(T(y.id)).incap){nx=y;break}}
 $('#iniNow').className='ininow'+(on?'':' empty');
 $('#iniNow').innerHTML=on&&c?`<span class="cardv">${esc(c.card)}</span><div><div class="lbl">Runda ${esc(ini.round)} · teraz działa</div><div class="nm">${esc(tokName(c.id))}</div>${ct?.sup?'<span class="chip bad">przygwożdżony – traci turę</span>':''}${nx?`<div class="mut">potem: ${esc(tokName(nx.id))}</div>`:''}</div>`
  :`<h2 style="margin:0">Brak walki</h2><div class="mut">${toks.length?`Na scenie jest ${toks.length} tokenów. Rozdaj karty, żeby ustalić kolejność.`:'Najpierw postaw tokeny na scenie (zakładka „Scena”), potem rozdaj karty.'}</div>`;
 $('#initL').innerHTML=l.map((x,i)=>`<li class="${i===ini.cur?'cur':''} ${T(x.id)&&ti(T(x.id)).incap?'mut':''}"><span class="cardv">${esc(x.card)}</span><span class="who">${esc(tokName(x.id))}${T(x.id)?.sup?' <span class="chip bad">przygwożdżony</span>':''}${T(x.id)&&ti(T(x.id)).incap?' <span class="chip">obezwładniony</span>':''}${x.alt?` <span class="mut">(odrzucona ${esc(x.alt)})</span>`:''}${x.two?' <span class="chip">2 karty</span>':''}</span>
 <label class="iex" style="gap:4px;align-items:center"><input type="checkbox" data-two="${i}" ${x.two?'checked':''} style="width:auto;min-height:0">2 karty</label>
 ${i<l.length-1?`<button class="sm iex" data-sw="${i}">zamień ↓</button>`:''}</li>`).join('');renderMapAct();renderFight()}
function renderMapAct(){const a=ini.list?.[ini.cur]?.id;$$('.tok').forEach(t=>t.classList.toggle('act',t.dataset.id===a))}
function deal(prev){const two=new Set((prev||[]).filter(x=>x.two).map(x=>x.id));let deck=[];const draw=()=>{if(!deck.length)deck=[1,2,3,4,5,6,7,8,9,10].sort(()=>Math.random()-.5);return deck.pop()};
 return toks.filter(t=>!ti(t).incap).map(t=>{const fi=t.char?Math.sign(fxMods(byId(t.char)).INI||0):0;let c=draw(),alt=null;if(two.has(t.id)||fi>0){const c2=draw();alt=Math.max(c,c2);c=Math.min(c,c2)}else if(fi<0){const c2=draw();alt=Math.min(c,c2);c=Math.max(c,c2)}return{id:t.id,card:c,alt,two:two.has(t.id)}}).sort((a,b)=>a.card-b.card)}
$('#deal').onclick=()=>{if(!toks.length)return info('Brak tokenów','Najpierw postaw tokeny na mapie.');S.put(tp('table/init'),{list:deal(ini.list),cur:0,round:1,tally:ini.list?.length?ini.tally||{}:{}})};
$('#next').onclick=()=>{const l=ini.list||[];if(!l.length)return;
 const done=T(l[ini.cur]?.id);if(done?.sup&&ini.round*100+ini.cur+1>+done.sup)putTok(done.id,{sup:0});
 let c=ini.cur,r=ini.round;for(let k=0;k<=l.length;k++){c++;if(c>=l.length){c=0;r++}const t=T(l[c].id);if(t&&!ti(t).incap)break}
 S.put(tp('table/init'),{...ini,cur:c,round:r})};
$('#iniEd').onclick=()=>{const o=$('#initL').classList.toggle('ed');$('#iniEd').classList.toggle('on',o)};
$('#endI').onclick=async()=>{if(!await ask('Zakończyć walkę?','Kolejność, karty inicjatywy i bilans walki zostaną wyczyszczone. Podsumowanie trafi do dziennika rzutów.'))return;
 const sum=tallyTxt(ini.tally);if(sum&&TEAM)log({who:'Walka',kind:'info',label:`Bilans walki (${ini.round||0} rund)`,vals:[],x:0,s:0,f:0,note:sum});S.put(tp('table/init'),{list:[],cur:-1,round:0,tally:{}})};
$('#initL').addEventListener('click',e=>{const t=e.target;const l=clone(ini.list||[]);
 if(t.dataset.sw){const i=+t.dataset.sw;const a=l[i].card;l[i].card=l[i+1].card;l[i+1].card=a;[l[i],l[i+1]]=[l[i+1],l[i]];S.put(tp('table/init'),{...ini,list:l})}
 if(t.dataset.two!==undefined){l[+t.dataset.two].two=t.checked;S.put(tp('table/init'),{...ini,list:l})}});

/* ---------- walka automatyczna ----------
   Własne ujęcie zasad walki (rdzeń YZE / domowe zasady grupy):
   atak = Refleks + Strzelanie / Walka Wręcz / Sprawność, modyfikatory przesuwają poziom kości,
   kości amunicji (k6) nie dają trafień, ale ich szóstki zwiększają obrażenia albo trafiają kolejne cele w polu,
   zużycie amunicji = suma oczek kości amunicji + 1, trafienie → lokacja, pancerz (+osłona), rana krytyczna,
   trafienie z broni palnej albo szóstka przy pudle → test CUF celu (przygwożdżenie). */
const WK={gun:'broń palna',melee:'walka wręcz',throw:'rzucana'};
const WSK={gun:'Strzelanie',melee:'Walka Wręcz',throw:'Sprawność'};
const LOC={l:'nogi',t:'tułów',a:'ręce',h:'głowa'};
const locOf=v=>v===1?'l':v<=4?'t':v===5?'a':'h';
// gotowe wzorce – ogólne kategorie, liczby można zmienić w edytorze
const WPRE={
 'Pistolet':{k:'gun',d:1,c:3,r:4,rof:2,mag:12,light:1,rel:4,wt:1},
 'Ciężki pistolet':{k:'gun',d:2,c:3,r:4,rof:2,mag:8,light:1,rel:4,wt:1.3},
 'Pistolet maszynowy':{k:'gun',d:1,c:3,r:5,rof:5,mag:30,light:1,rel:3,wt:2.5},
 'Strzelba':{k:'gun',d:3,c:2,r:3,rof:2,mag:6,sg:1,rel:4,wt:3.5},
 'Karabin szturmowy':{k:'gun',d:2,c:3,r:10,rof:4,mag:30,rel:4,wt:3.5},
 'Karabin wyborowy':{k:'gun',d:3,c:2,r:20,rof:1,mag:5,rel:5,wt:5},
 'Lekki karabin maszynowy':{k:'gun',d:2,c:3,r:12,rof:6,mag:100,rel:3,wt:8},
 'Nóż':{k:'melee',d:1,c:2,wt:0.3},
 'Pałka / kij':{k:'melee',d:1,c:3,wt:0.8},
 'Ostrze bojowe / wszczepione ostrza':{k:'melee',d:2,c:2,wt:1},
 'Pięści':{k:'melee',d:1,c:4},
 'Nóż do rzucania':{k:'throw',d:1,c:2,r:2,mag:3,wt:0.3}};
const APRE={'brak':{h:0,t:0,a:0,l:0},'Kurtka kevlarowa':{h:0,t:1,a:1,l:0},'Kamizelka kuloodporna':{h:0,t:2,a:0,l:0},'Hełm':{h:1},'Ciężki pancerz':{h:2,t:3,a:2,l:2},'Pancerz podskórny (wszczep)':{h:2,t:2,a:2,l:2}};
const mkW=n=>{const p=WPRE[n];return{n,k:p.k,d:p.d,c:p.c,r:p.r||0,rof:p.rof||0,mag:p.mag||0,a:p.mag||0,mags:p.k==='gun'?2:0,am:0,light:p.light||0,sg:p.sg||0,...(p.k==='gun'?{rel:p.rel||4,relM:p.rel||4}:{}),wt:p.wt||0}};
/* Niezawodność (zasady grupy): fumble przy forsowanym strzale obniżają ją o tyle, ile ich było; przy 0 broń jest zniszczona.
   Naprawa uszkodzonej broni to test kumulatywny (Umysł + Technika, każdy sukces oddaje 1 punkt, do maksimum). Broń bez zapisanej niezawodności bierze ją z katalogu albo wzorca. */
const wCat=w=>(w.ref&&catl.find(e=>e.id===w.ref))||catl.find(e=>e.w&&e.n===w.n)||null;
const relM=w=>w.k!=='gun'?0:+w.relM||+wCat(w)?.w?.rel||WPRE[w.n]?.rel||4;
const relOf=w=>w.k!=='gun'?null:(w.rel===undefined||w.rel===null||w.rel==='')?relM(w):Math.max(0,Math.min(relM(w),+w.rel||0));
const wtOf=w=>w.wt!==undefined&&w.wt!==''&&w.wt!==null?+w.wt||0:+wCat(w)?.w?.wt||WPRE[w.n]?.wt||0;
const smartOf=w=>!!(+w.smart||+wCat(w)?.w?.smart);
const kg=v=>(Math.round(v*10)/10).toLocaleString('pl')+' kg';
/* Wszczepy w walce: premie z pola „cm” pozycji katalogu albo rozpoznane w opisie efektu. Premie tego samego rodzaju się nie sumują
   (liczy się najlepsza), podniesienia cech sumują się i działają na wszystkie rzuty. Każdy wszczep można w karcie wyłączyć. */
const CMA={'ciało':'Cialo','cialo':'Cialo','refleks':'Refleks','umysł':'Umysl','umysl':'Umysl','psyche':'Psyche'};
const NUMW={jeden:1,dwa:2,'1':1,'2':2};
function parseCM(t){t=(t||'').toLowerCase().replace(/−/g,'-');const o={};const n=re=>{const x=t.match(re);return x?+x[1]:0};let v;
 if(v=n(/\+(\d)\s*(?:poziom\S*\s*)?do\s+strzelania\s+broni\S*\s+smart/))o.smart=v;
 else if(v=n(/\+(\d)\s*(?:poziom\S*\s*)?do\s+strzelania/)||n(/celowa\S*\s+z\s+broni\s+palnej\s*\(\+(\d)/))o.gun=v;
 if(v=n(/\+(\d)\s*(?:poziom\S*\s*)?do\s+celowania\s+przy\s+strza\S*\s+snajpersk/))o.snipe=v;
 if(v=n(/\+(\d)\s*(?:poziom\S*\s*)?do\s+walki\s+wr[eę]cz/))o.melee=v;
 if(/usuwa\s+kar\S*\s+za\s+ciemno|widzi\S*\s+w\s+(?:całkowitej\s+)?ciemno/.test(t))o.light=2;else if(/usuwa\s+kar\S*\s*-?\s*1?\s*za\s+p[oó]łmrok/.test(t))o.light=1;
 const at={};for(const m of t.matchAll(/(ciało|cialo|refleks|umysł|umysl|psyche)\s*\+(\d)\s*poziom/g))at[CMA[m[1]]]=+m[2];
 for(const m of t.matchAll(/podnosi\s+(ciało|cialo|refleks|umysł|umysl|psyche)\s+o\s+(jeden|dwa|\d)\s+poziom/g))at[CMA[m[1]]]=NUMW[m[2]]||1;
 if(Object.keys(at).length)o.attr=at;return o}
const cyCat=t=>(t.ref&&catl.find(e=>e.id===t.ref))||catl.find(e=>e.kind==='cyber'&&e.n===t.name)||null;
const cmOf=t=>{const e=cyCat(t);return e?(e.cm||parseCM(e.eff)):{}};
const CML={gun:'strzelanie',smart:'strzelanie bronią smart',snipe:'celowanie snajperskie',melee:'walka wręcz',light:'kara za ciemność'};
const cmTxt=m=>[...Object.entries(CML).filter(([k])=>+m[k]).map(([k,l])=>k==='light'?(m.light>1?'usuwa karę za ciemność':'usuwa karę za półmrok'):`+${m[k]} ${l}`),...Object.entries(m.attr||{}).filter(([,v])=>v).map(([a,v])=>`${ATTR[a]||a} ${v>0?'+':''}${v} poziom`)].join(', ');
function cyberCM(c){const o={gun:0,smart:0,snipe:0,melee:0,light:0,attr:{},by:{}};
 for(const t of c?.cyber||[]){if(t.off)continue;const m=cmOf(t);
  for(const k of Object.keys(CML))if(+m[k]>o[k]){o[k]=+m[k];o.by[k]=t.name}
  for(const[a,v]of Object.entries(m.attr||{}))if(+v)o.attr[a]=(o.attr[a]||0)+(+v)}
 return o}
// wyciąga broń i pancerz z opisu sprzętu NPC (słowa kluczowe)
function gearGuess(txt){txt=(txt||'').toLowerCase();const w=[],ar={h:0,t:0,a:0,l:0};const has=s=>txt.includes(s);
 if(has('maszynowy')&&has('pistolet'))w.push(mkW('Pistolet maszynowy'));
 else if(has('pistolet')||has('rewolwer'))w.push(mkW(has('ciężk')?'Ciężki pistolet':'Pistolet'));
 if(has('karabin szturm')||has('karabinek'))w.push(mkW('Karabin szturmowy'));
 if(has('wyborow')||has('snajp'))w.push(mkW('Karabin wyborowy'));
 if(has('ciężka broń')||has('karabin maszyn'))w.push(mkW('Lekki karabin maszynowy'));
 if(has('strzelb'))w.push(mkW('Strzelba'));
 if(has('ostrz')||has('katan')||has('maczet'))w.push(mkW('Ostrze bojowe / wszczepione ostrza'));
 else if(has('nóż')||has('noz'))w.push(mkW('Nóż'));
 if(has('pałk')||has('kij')||has('paralizator'))w.push(mkW('Pałka / kij'));
 if(!w.some(x=>x.k==='melee'))w.push(mkW('Pięści'));
 const A=n=>Object.assign(ar,APRE[n]);
 if(has('ciężki pancerz'))A('Ciężki pancerz');else if(has('kamizel'))A('Kamizelka kuloodporna');else if(has('lekki pancerz')||has('kurtk'))A('Kurtka kevlarowa');
 if(has('hełm'))ar.h=Math.max(ar.h,1);
 return{w,sel:0,ar}}
const npcCombat=s=>({sk:{R:s.attr.Refleks,gun:s.skills.Strzelanie||'',melee:s.skills['Walka Wręcz']||'',throw:s.skills.Sprawność||'',cuf:cufPool({attr:s.attr,skills:s.skills}).dice.join('')},tier:s.tier,cb:gearGuess(s.gear)});

const T=id=>toks.find(x=>x.id===id);
const cellAt=(x,y)=>cells()[y*W+x];
const dist=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
function los(a,b){let x0=a.x,y0=a.y;const x1=b.x,y1=b.y,dx=Math.abs(x1-x0),dy=-Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1;let e=dx+dy;
 while(!(x0===x1&&y0===y1)){const e2=2*e;if(e2>=dy){e+=dy;x0+=sx}if(e2<=dx){e+=dx;y0+=sy}if(!(x0===x1&&y0===y1)&&cellAt(x0,y0)==='w')return false}return true}
function ti(t){const c=t.char?byId(t.char):null;const mh=c?maxH(c):+t.max||0,dm=c?+c.dmg||0:+t.dmg||0;
 return{t,c,name:c?.name||t.name||'?',mh,dm,incap:mh>0&&dm>=mh,side:t.side||(t.char?'pc':'wróg'),cb:(c?c.cb:t.cb)||{w:[],sel:0,ar:{}},extra:!c&&t.tier==='statysta'}}
const canAct=t=>GM||(!!t?.char&&mineC(byId(t.char)||{}));
function putTok(id,patch){const t=T(id);if(!t)return;const{id:_,...r}=t;S.put(tp('toks/')+id,{...r,...patch})}
function saveCb(t,cb){const c=t.char?byId(t.char):null;if(c){if(!editable(c))return toast('To nie twoja postać.');save({...clone(c),cb})}else putTok(t.id,{cb})}
function atkPool(i,k,mod){const sk=WSK[k];return i.c?fxPool(i.c,'Refleks',sk,mod):pool(i.t.sk?.R||'C',i.t.sk?.[k]||'',mod)}
function cufOf(i){return i.c?cufPool(i.c):parsePool(i.t.sk?.cuf||'C')||{dice:['C'],x:0}}
const sideOf=i=>i.side==='pc'||i.side==='sojusznik'?'A':'B';
const seqNow=()=>ini.list?.length?ini.round*100+ini.cur+1:0;

let FS={a:null,t:null,pick:null,res:null};
function fightPick(id){if(FS.pick==='a'){if(!canAct(T(id)))return toast('Nie możesz atakować tym tokenem.');FS.a=id}else{FS.t=id;if(FS.a&&canAct(T(FS.a)))putTok(FS.a,{tg:id})}
 FS.pick=null;$('#map').classList.remove('picking');FS.res=null;renderMap();toast('Wybrano: '+ti(T(id)).name);if(FS.back){FS.back=0;tab('fight')}}
function calc(){const at=T(FS.a),tt=T(FS.t);if(!at)return{why:'Wybierz atakującego.'};const A=ti(at);const w=A.cb.w?.[+$('#fW').value||0];
 if(!w)return{A,why:'Atakujący nie ma broni – dodaj ją w „Broń i pancerz”.'};if(!tt)return{A,w,why:'Wybierz cel.'};const B=ti(tt);
 if(at.id===tt.id)return{A,w,B,why:'Nie można zaatakować samego siebie.'};
 const r={A,B,w,k:w.k,d:dist(at,tt),mods:[],cov:[],why:''},M=(l,v)=>v&&r.mods.push([l,v]);
 if(A.incap)r.why='Atakujący jest obezwładniony.';else if(at.sup)r.why='Atakujący jest przygwożdżony – traci akcje w tej turze.';
 else if(w.k==='gun'&&relOf(w)===0)r.why='Broń zniszczona (niezawodność 0).';
 else if(w.jam)r.why='Broń się zacięła – usuń zacięcie (wolna akcja, rzut Refleks + Strzelanie).';
 const cy=A.c?cyberCM(A.c):null;r.cy=cy;
 const close=r.d<=1,defl=B.incap||$('#fDef').checked;
 if(w.k==='melee'){if(!close)r.why=r.why||'Za daleko – walka wręcz wymaga pola obok celu.';if(defl)M('cel bezbronny',3);if($('#fCall').checked)M('cios mierzony',-2);if(cy?.melee)M('wszczep: '+cy.by.melee,cy.melee)}
 else{if(!los(at,tt))r.why=r.why||'Ściana zasłania cel – brak linii strzału.';
  if(w.k==='gun'&&!(+w.a>0))r.why=r.why||'Pusty magazynek – przeładuj.';
  if(close){if(defl)M('bezbronny cel tuż obok',3);else M('aktywny cel tuż obok',w.light?-1:-2)}
  else{const R=Math.max(1,+w.r||1),b=r.d<=R?0:r.d<=2*R?-1:r.d<=4*R?-2:r.d<=8*R?-3:null;
   r.band=b===0?'bliski':b===-1?'średni':b===-2?'daleki':b===-3?'ekstremalny':'poza zasięgiem';
   if(b===null)r.why=r.why||`Poza zasięgiem (${r.d} pól, broń ${R}).`;else if(!w.sg)M('zasięg '+r.band,b);
   if(tt.pr)M('cel leży',-1);const cv=cellAt(tt.x,tt.y);
   if(cv==='f'){M('cel w pełnej osłonie',-3);r.cov=['l','t','a','h']}else if(cv==='p')r.cov=['l','t']}
  if(w.k==='gun'&&!$('#fAim').checked)M('bez celowania',w.light?-1:-2);
  if(w.k==='gun'&&cy){const sm=smartOf(w)&&cy.smart>cy.gun;if(sm||cy.gun)M('wszczep: '+(sm?cy.by.smart:cy.by.gun),sm?cy.smart:cy.gun);
   if(cy.snipe&&$('#fAim').checked&&(r.band==='daleki'||r.band==='ekstremalny'))M('wszczep: '+cy.by.snipe,cy.snipe)}
  if($('#fCall').checked)M('strzał mierzony',-2);if($('#fMov').checked)M('cel w ruchu',-1)}
 {const lp=+$('#fLight').value||0,lc=lp<0&&cy?.light?Math.min(0,lp+cy.light):lp;M(lc!==lp?'światło (wszczep: '+cy.by.light+')':'światło',lc)}M('pomocnicy (grupa NPC)',Math.min(3,Math.max(0,+$('#fHelp').value||0)));M('inne',+$('#fMod').value||0);
 r.mod=r.mods.reduce((n,m)=>n+m[1],0);r.maxAmmo=w.k==='gun'?Math.max(0,Math.min(+w.rof||0,(+w.a||0)-1)):0;return r}
const modsTxt=r=>r.mods.length?r.mods.map(([l,v])=>`${l} ${v>0?'+':''}${v}`).join(', '):'bez modyfikatorów';
function renderFight(){if(!$('#t-fight'))return;const ae=document.activeElement;
 const opts=(sel,list,v)=>{const h='<option value="">—</option>'+list.map(t=>`<option value="${esc(t.id)}">${esc(ti(t).name)}${ti(t).incap?' ✖':''}</option>`).join('');if($(sel).innerHTML!==h)$(sel).innerHTML=h;$(sel).value=v||''};
 const mine=toks.filter(canAct);
 if(!FS.a||!T(FS.a)){const act=ini.list?.[ini.cur]?.id;FS.a=mine.some(t=>t.id===act)?act:(mine.find(t=>t.char&&mineC(byId(t.char)||{}))||mine[0])?.id||null}
 if(FS.t&&!T(FS.t))FS.t=null;if(!FS.t&&FS.a)FS.t=T(FS.a)?.tg&&T(T(FS.a).tg)?T(FS.a).tg:null;
 if(ae?.id!=='fA')opts('#fA',mine,FS.a);if(ae?.id!=='fT')opts('#fT',toks,FS.t);
 const A=FS.a?ti(T(FS.a)):null,ws=A?.cb.w||[];const wh=ws.map((w,i)=>`<option value="${i}">${esc(w.n)} (${esc(WK[w.k])}, obr. ${esc(w.d)})</option>`).join('')||'<option value="">brak broni</option>';
 if(ae?.id!=='fW'&&$('#fW').innerHTML!==wh){$('#fW').innerHTML=wh;$('#fW').value=String(Math.min(+A?.cb.sel||0,Math.max(0,ws.length-1)))}
 const r=calc();const w=r.w;
 if(ae?.id!=='fAmmo'){$('#fAmmo').max=r.maxAmmo||0;if(+$('#fAmmo').value>(r.maxAmmo||0))$('#fAmmo').value=r.maxAmmo||0}
 const arT=i=>{const a=i.cb.ar||{};return Object.entries(LOC).map(([k,n])=>`${n} ${+a[k]||0}`).join(' · ')};
 $('#fInfo').innerHTML=[A?`<div><b>${esc(A.name)}</b> ${A.incap?'<span class="chip bad">obezwładniony</span>':''}${A.t.sup?'<span class="chip bad">przygwożdżony</span>':''}${A.t.pr?'<span class="chip">leży</span>':''}
  ${w?` · ${esc(w.n)}: obr. <b>${esc(w.d)}</b>, próg kryt. <b>${esc(w.c)}</b>${w.k!=='melee'?`, zasięg ${esc(w.r)} pól`:''}${w.k==='gun'?`, szybkostrzelność ${esc(w.rof)}, magazynek <b>${esc(w.a)}/${esc(w.mag)}</b>, zapas ${esc(w.mags||0)}, niezawodność <b>${relOf(w)}/${relM(w)}</b>`:''}${smartOf(w)?' <span class="chip">smart</span>':''}${w.jam?' <span class="chip bad">zacięta</span>':''}${w.k==='gun'&&relOf(w)===0?' <span class="chip bad">uszkodzona</span>':''}`:''}</div>`:'',
  r.B?`<div>Cel: <b>${esc(r.B.name)}</b> (${esc(r.B.dm)}/${esc(r.B.mh)} ran) · pancerz: ${arT(r.B)} · odległość ${r.d} pól${r.band?' ('+r.band+')':''}${r.cov?.length?` · osłona chroni: ${r.cov.map(k=>LOC[k]).join(', ')} (+${coverAr()})`:''}</div>`:'',
  r.why?`<div class="bad">${esc(r.why)}</div>`:`<div class="ok">Pula: <b>${atkPool(r.A,r.k,r.mod).dice.join('+')}${atkPool(r.A,r.k,r.mod).x?'+'+atkPool(r.A,r.k,r.mod).x:''}</b> (${esc(WSK[r.k])}; ${esc(modsTxt(r))})${r.k==='gun'?` · kości amunicji: maks. ${r.maxAmmo}`:''}</div>`].join('');
 $('#fAmmoR').hidden=w?.k!=='gun';
 $('#fGo').disabled=!!r.why||!!FS.res||!canAct(T(FS.a));$('#fReload').disabled=!w||w.k==='melee'||!canAct(T(FS.a));
 {const op=w?wOp(w):'reload';$('#fReload').textContent=op==='jam'?'🔧 zacięcie':op==='dead'?'✖ zniszczona':'↻';$('#fReload').title=op==='jam'?'Usuń zacięcie (wolna akcja, Refleks + Strzelanie)':op==='dead'?'Broń zniszczona (niezawodność 0)':'Przeładuj'}
 renderRes();renderFList();renderCuf();renderTally()}
const coverAr=()=>+map.cov||2;
function renderFList(){$('#fList').innerHTML=toks.map(t=>{const i=ti(t);return`<tr class="${i.incap?'mut':''}"><td><span class="dot" style="background:${esc(i.c?.color||t.color||'#555')}"></span> ${esc(i.name)}</td>
 <td>${GM||canAct(t)?`<select data-fs="${esc(t.id)}">${['pc','sojusznik','wróg'].map(s=>`<option ${s===i.side?'selected':''}>${s}</option>`).join('')}</select>`:esc(i.side)}</td>
 <td>${i.mh?`${i.dm}/${i.mh}`:'–'}${i.incap?' ✖':''}${t.pend?.length?` <button class="sm" data-fp="${esc(t.id)}" title="Obrażenia czekają na zapis przez właściciela lub MG">przyjmij ${t.pend.reduce((n,p)=>n+p,0)}</button>`:''}</td>
 <td><label class="ck"><input type="checkbox" data-fpr="${esc(t.id)}" ${t.pr?'checked':''}>leży</label> <label class="ck"><input type="checkbox" data-fsu="${esc(t.id)}" ${t.sup?'checked':''}>przygw.</label></td>
 <td>${t.tg&&T(t.tg)?'→ '+esc(ti(T(t.tg)).name):''}</td><td><button class="sm" data-fg="${esc(t.id)}" title="Broń i pancerz">🛡</button></td></tr>`}).join('')||'<tr><td class="mut">Brak tokenów na mapie.</td></tr>'}
function renderCuf(){const l=toks.filter(t=>t.cuf);$('#fCuf').innerHTML=l.length?'<h3>Test CUF po ostrzale</h3>'+l.map(t=>`<div class="tools" style="margin:4px 0"><b>${esc(ti(t).name)}</b>
 <button class="sm pri" data-fc="${esc(t.id)}" ${canAct(t)?'':'disabled'}>Testuj CUF</button>${GM?`<button class="sm" data-fcf="${esc(t.id)}">przygwożdżony bez rzutu</button>`:''}<button class="sm" data-fcx="${esc(t.id)}" ${canAct(t)?'':'disabled'}>pomiń</button></div>`).join(''):''}
function renderRes(){const x=FS.res;if(!x){$('#fRes').innerHTML='';return}const s=Math.max(0,x.base.s-x.block),six=x.ammo.filter(v=>v.v===6).length;
 $('#fRes').innerHTML=`<div class="dice">${diceHtml(x.base.vals,true)}${x.base.x?`<span class="d s1">${x.base.x>0?'+':''}${x.base.x}</span>`:''}${x.ammo.length?' <span class="mut">amunicja:</span> '+x.ammo.map(v=>`<span class="d ${v.v===6?'s1':v.v===1?'f':''}"><small>k6</small>${v.v}</span>`).join(''):''}</div>
 <div class="res">${s?`<span class="x">${s}</span> sukc. – TRAFIENIE`:'PUDŁO'}${x.block?` (blok zdjął ${x.block})`:''}${six?` · ${six}× szóstka amunicji`:''}${x.base.f?` · ${x.base.f} fumbl${x.base.f===1?'':'e'}`:''}${!s&&x.base.kp?' · KRYTYCZNA PORAŻKA':''}</div>
 <p class="mut">${s?`Obrażenia przed pancerzem: ${x.w.d}+${s-1}${six&&x.six==='dmg'?'+'+six:''}.`:six&&x.k==='gun'?'Szóstka przy pudle – cel i tak testuje CUF.':''}${x.pushed&&x.base.f?` Po forsowaniu: ${x.base.f} fumbl${x.base.f===1?'':'e'}${x.relLoss?` – niezawodność broni −${x.relLoss}`:''}${x.harm?'; '+esc(x.harm):''}.`:''}</p>
 <div class="tools"><button class="pri" id="fApply">Zastosuj</button>${x.pushed?'':'<button id="fPush">Forsuj</button>'}${x.k==='melee'&&!x.blocked&&!x.B.incap?'<button id="fBlock">Cel blokuje</button>':''}<button id="fCancel">Odrzuć</button></div>`}

async function fightRoll(){const r=calc();if(r.why)return toast(r.why);if(noTeam())return;
 const n=r.k==='gun'?Math.max(0,Math.min(r.maxAmmo,+$('#fAmmo').value||0)):0;const p=atkPool(r.A,r.k,r.mod);
 try{const b=await rollPool(p);const am=n?await R(Array(n).fill('D')):{vals:[],token:null};
  const lab=`Atak: ${r.A.name} → ${r.B.name} (${r.w.n})`;
  await log({who:r.A.name,label:lab,vals:b.vals,x:b.x,s:b.s,f:b.f,rt:b.rt,note:modsTxt(r)});
  if(n)await log({who:r.A.name,kind:'ammo',label:'Kości amunicji ×'+n,vals:am.vals,x:0,s:0,f:0,rt:[am.token]});
  FS.res={...r,lab,p,base:b,ammo:am.vals,art:[am.token].filter(Boolean),pushed:false,block:0,blocked:false,six:$('#fSix').value,call:$('#fCall').checked?$('#fLoc').value:'',wi:+$('#fW').value||0};renderFight()}
 catch(e){toast('Rzut się nie udał – brak połączenia z serwerem.')}}
async function fightPush(){const x=FS.res;if(!x||x.pushed)return;const keep=v=>v.v>=6||v.v===1,keepA=v=>v.v===6||v.v===1;
 try{const rb=x.base.vals.filter(v=>!keep(v)),ra=x.ammo.filter(v=>!keepA(v));const r1=rb.length?await R(rb.map(v=>v.l)):{vals:[],token:null},r2=ra.length?await R(ra.map(()=>'D')):{vals:[],token:null};
  let i=0,j=0;const vals=x.base.vals.map(v=>keep(v)?v:r1.vals[i++]),ammo=x.ammo.map(v=>keepA(v)?v:r2.vals[j++]);const sc=score(vals,x.base.x);
  const harm=await pushHarm(x.A.c?.id,'Refleks',sc.f);
  await log({who:x.A.name,label:'Forsowane: '+x.lab,vals,x:x.base.x,...sc,rt:[...x.base.rt,r1.token].filter(Boolean),note:harm+(x.k==='gun'&&sc.f?` Niezawodność broni −${sc.f}.`:'')});
  if(ammo.length)await log({who:x.A.name,kind:'ammo',label:'Forsowane kości amunicji',vals:ammo,x:0,s:0,f:0,rt:[...x.art,r2.token].filter(Boolean)});
  // zasady grupy: fumble przy używaniu broni (po forsowaniu) – o tyle spada niezawodność; przy 0 broń jest zniszczona
  FS.res={...x,base:{...x.base,vals,...sc,rt:[...x.base.rt,r1.token].filter(Boolean)},ammo,art:[...x.art,r2.token].filter(Boolean),pushed:true,bane:sc.f>0,harm:sc.f?harm:'',relLoss:x.k==='gun'?sc.f:0};renderRes()}catch(e){toast('Brak połączenia z serwerem.')}}
async function fightBlock(){const x=FS.res;if(!x||x.blocked)return;const B=ti(T(x.B.t.id)||x.B.t);
 try{const b=await rollPool(atkPool(B,'melee',0));await log({who:B.name,label:'Blok (Walka Wręcz)',vals:b.vals,x:b.x,s:b.s,f:b.f,rt:b.rt,note:'Każdy sukces zdejmuje jeden sukces atakującego.'});
  FS.res={...x,block:b.s,blocked:true};renderRes()}catch(e){toast('Brak połączenia z serwerem.')}}
// jedno trafienie: lokacja, pancerz, osłona, rana krytyczna; zwraca opis
async function hitOne(x,tid,raw){const tt=T(tid);if(!tt)return'';const B=ti(tt),w=x.w;
 const r=await R(['D','D']);const lv=r.vals[0].v,loc=x.call||locOf(lv);const body=+(B.cb.ar||{})[loc]||0;
 const cov=x.k!=='melee'&&x.d>1&&x.cov.includes(loc)?coverAr():0;let eff=body+cov;if(eff>0)eff=Math.max(0,eff+(+w.am||0));
 const full=eff>0&&+w.d<=eff-2;const dmg=full?0:Math.max(0,raw-eff);const vals=[...(x.call?[]:[r.vals[0]])],rt=[r.token];const notes=[];
 notes.push(`${B.name}: ${LOC[loc]}${x.call?' (wybrane)':''}, obrażenia ${raw}${eff?` − pancerz ${eff}${cov?` (w tym osłona ${cov})`:''}`:''} = ${dmg}${full?' (pancerz nie do przebicia)':''}`);
 let ar=null;if(dmg>0&&body>0){vals.push(r.vals[1]);if(r.vals[1].v===6){ar={...(B.cb.ar||{}),[loc]:body-1};notes.push('pancerz na tej lokacji traci 1 punkt')}}
 const crit=dmg>0&&dmg>=+w.c;let patch={};
 if(crit){const n=1+Math.floor((dmg-+w.c)/2),cr=await R(Array(n).fill('B'));vals.push(...cr.vals);rt.push(cr.token);const hi=Math.max(...cr.vals.map(v=>v.v));
  notes.push(`RANA KRYTYCZNA (${LOC[loc]}): k10${n>1?` ×${n}, wyższy`:''} = ${hi} – sprawdź tabelę ran krytycznych`);
  if(loc==='l'){patch.pr=true;notes.push('pada na ziemię')}if(loc==='a')notes.push('upuszcza trzymaną broń')}

 if(B.extra&&(dmg>0||x.k==='gun')){patch={...patch,sup:seqNow()||1,pr:true};notes.push('statysta – od razu przygwożdżony')}
 const cc=B.c&&editable(B.c)?clone(byId(B.c.id)):null;
 if(ar){if(cc)cc.cb={...(cc.cb||{}),ar};else if(B.c)notes.push('(ubytek pancerza zapisze właściciel)');else patch.cb={...B.cb,ar}}
 if(dmg>0){if(B.extra&&crit){patch.dmg=B.mh;notes.push('statysta wyłączony z walki')}
  else if(B.c){if(cc)cc.dmg=Math.min(B.mh,(+cc.dmg||0)+dmg);else{patch.pend=[...(tt.pend||[]),dmg];notes.push('obrażenia czekają na zapis przez gracza lub MG')}}
  else patch.dmg=Math.min(B.mh||99,(+tt.dmg||0)+dmg);
  if(B.dm+dmg>=B.mh&&B.mh)notes.push('OBEZWŁADNIONY')}
 if(cc&&(ar||dmg>0))save(cc);
 if(x.k==='gun'&&!B.extra&&!B.incap)patch.cuf=true;
 if(Object.keys(patch).length)putTok(tid,patch);
 return{vals,rt,note:notes.join('; '),dmg,tid,out:!!(dmg>0&&B.mh&&B.dm<B.mh&&(B.dm+dmg>=B.mh||patch.dmg>=B.mh))}}
async function fightApply(){const x=FS.res;if(!x)return;FS.res=null;const s=Math.max(0,x.base.s-x.block),six=x.ammo.filter(v=>v.v===6).length,w=x.w;const out=[],vals=[],rt=[],hits=[];let spentT=0;
 try{
 // amunicja i stan broni atakującego
 const at=T(x.A.t.id);if(at&&w.k!=='melee'){const A=ti(at),ws=clone(A.cb.w||[]),cw=ws[x.wi];
  if(cw){const spent=w.k==='gun'?(x.ammo.length?x.ammo.reduce((n,v)=>n+v.v,0)+1:1):1;const left=Math.max(0,(+cw.a||0)-spent);
   out.push(w.k==='gun'?`Zużyta amunicja: ${spent}${spent>=(+cw.a||0)?' – magazynek pusty':` (zostało ${left})`}`:`Rzucono 1 (zostało ${left})`);cw.a=left;spentT=Math.min(spent,+w.a||0);
   if(x.relLoss&&cw.k==='gun'){const m=relM(cw),nr=Math.max(0,relOf(cw)-x.relLoss);cw.rel=nr;cw.relM=m;out.push(`Niezawodność ${cw.n}: ${nr}/${m}${nr===0?' – BROŃ ZNISZCZONA':''}`)}saveCb(at,{...A.cb,w:ws})}}
 if(s>0){let main=+w.d+(s-1);const sec=x.six==='spread'&&w.k==='gun'?toks.filter(t=>t.id!==x.B.t.id&&t.id!==x.A.t.id&&t.x===x.B.t.x&&t.y===x.B.t.y&&!ti(t).incap):[];
  const extra={};if(sec.length){for(let i=0;i<six;i++){const t=sec[i%sec.length];extra[t.id]=extra[t.id]===undefined?+w.d:extra[t.id]+1}}else main+=six;
  const h=await hitOne(x,x.B.t.id,main);out.push(h.note);vals.push(...h.vals);rt.push(...h.rt);hits.push(h);
  for(const[id,d0]of Object.entries(extra)){const h2=await hitOne(x,id,d0);out.push('dodatkowe trafienie – '+h2.note);vals.push(...h2.vals);rt.push(...h2.rt);hits.push(h2)}
  const tot=hits.reduce((n,h)=>n+(+h.dmg||0),0);out.push(`Zadane obrażenia: ${tot}`)}
 else{out.unshift('Pudło.');if(w.k==='gun'&&six){const B=ti(T(x.B.t.id)||x.B.t);if(B.extra)putTok(B.t.id,{sup:seqNow()||1,pr:true});else if(!B.incap)putTok(B.t.id,{cuf:true});out.push(`${six}× szóstka – ${B.name} ${B.extra?'przygwożdżony (statysta)':'testuje CUF'}`)}}
 tallyAdd(x,s>0,hits,spentT);
 const e=await log({who:x.A.name,kind:'hit',label:`Wynik: ${x.A.name} → ${x.B.name}`,vals,x:0,s:0,f:0,rt,note:out.join(' · ')});showLast(e)}
 catch(err){toast('Brak połączenia z serwerem.')}renderFight()}
async function fightCuf(id){const t=T(id);if(!t)return;const i=ti(t);let ex=null;
 const al=toks.filter(o=>o.id!==id&&sideOf(ti(o))===sideOf(i)&&!ti(o).incap&&los(o,t));
 const best=al.flatMap(o=>cufOf(ti(o)).dice).sort((a,b)=>SZ[b]-SZ[a])[0];if(best)ex={dice:[best],x:0};
 try{const r=await rollPool(cufOf(i));if(ex){const e2=await rollPool(ex);r.vals.push(...e2.vals);r.rt.push(...e2.rt);Object.assign(r,score(r.vals,r.x))}
  const fail=!r.s;const e=await log({who:i.name,label:'CUF po ostrzale'+(ex?' (+kość sojusznika)':''),vals:r.vals,x:r.x,s:r.s,f:r.f,rt:r.rt,note:fail?'Przygwożdżony: pada, +1 stres, traci akcje w następnej turze, CUF −1 poziom.':'Trzyma nerwy na wodzy.'});showLast(e);
  if(fail){putTok(id,{cuf:false,sup:seqNow()||1,pr:true});if(i.c&&editable(i.c)){const c=clone(byId(i.c.id));c.stress=Math.min(maxS(c),(+c.stress||0)+1);c.cufPen=(+c.cufPen||0)+1;save(c)}}
  else putTok(id,{cuf:false})}catch(e){toast('Brak połączenia z serwerem.')}}
function wOp(w){return w.k==='gun'&&relOf(w)===0?'dead':w.jam?'jam':'reload'}
async function fightReload(){const at=T(FS.a);if(!at)return;const A=ti(at),wi=+$('#fW').value||0,w=(A.cb.w||[])[wi];if(!w||w.k==='melee')return;if(wOp(w)==='dead')return toast('Broń zniszczona (niezawodność 0).');wAct(wOp(w),A.c,at,wi)}
// przeładuj / usuń zacięcie / napraw – dla postaci (c) albo tokenu NPC (t)
async function wAct(op,c,t,wi){c=c?byId(c.id):null;const cb=clone((c?c.cb:t?.cb)||{w:[],sel:0,ar:{}});cb.w=cb.w||[];const w=cb.w[wi];if(!w)return;const who=c?.name||t?.name||'?';
 if(c?!editable(c):!canAct(t))return toast('Tylko właściciel albo MG.');if(noTeam())return;
 const put=()=>c?save({...clone(byId(c.id)),cb}):putTok(t.id,{cb});const P=(a,s,k)=>c?fxPool(c,a,s,0):pool(t?.sk?.R||'C',t?.sk?.[k]||'',0);
 try{let e;
 if(op==='jam'){if(!w.jam)return;const r=await rollPool(P('Refleks','Strzelanie','gun'));if(r.s)delete w.jam;put();
  e=await log({who,kind:'hit',label:'Usuwanie zacięcia: '+w.n,vals:r.vals,x:r.x,s:r.s,f:r.f,rt:r.rt,note:r.s?'Zacięcie usunięte (wolna akcja).':'Nie wyszło – broń dalej zacięta (wolna akcja zużyta).'})}
 else if(op==='fix'){const m=relM(w),cu=relOf(w);if(cu>=m)return toast('Ta broń jest w pełni sprawna.');if(cu===0&&w.k==='gun')return toast('Broń zniszczona (niezawodność 0) – nie da się jej naprawić.');const r=await rollPool(c?fxPool(c,'Umysl','Technika',0):pool('C','',0));
  const nr=Math.min(m,cu+r.s);w.rel=nr;w.relM=m;put();
  e=await log({who,kind:'hit',label:'Naprawa broni: '+w.n,vals:r.vals,x:r.x,s:r.s,f:r.f,rt:r.rt,note:r.s?`Niezawodność ${cu} → ${nr}/${m}.`:'Bez postępu – potrzeba więcej czasu albo części.'})}
 else{if(w.k==='gun'&&w.mags!==undefined&&+w.mags<=0)return info('Brak magazynków','Nie ma zapasowych magazynków – dopisz je w „Broń i pancerz”.');
  if(+w.a>=+w.mag&&+w.mag)return toast('Magazynek jest pełny.');const r=await rollPool(P('Refleks','Strzelanie','gun'));w.a=+w.mag||0;if(w.k==='gun')w.mags=Math.max(0,(+w.mags||0)-1);put();
  e=await log({who,label:'Przeładowanie: '+w.n,vals:r.vals,x:r.x,s:r.s,f:r.f,rt:r.rt,note:r.s?'Udane – szybka akcja.':'Nieudane – zajmuje wolną akcję.'})}
 showLast(e)}catch(err){toast('Brak połączenia z serwerem.')}}
/* bilans walki: kto ile razy atakował, trafił, ile zadał i przyjął obrażeń, ile zużył amunicji */
function tallyAdd(x,hit,hits,am){const tl=clone(ini.tally||{}),z=(id,n)=>tl[id]=tl[id]||{n,sh:0,hit:0,dd:0,dt:0,am:0,ko:0};
 const a=z(x.A.t.id,x.A.name);a.n=x.A.name;a.sh++;if(hit)a.hit++;a.am+=am||0;
 for(const h of hits){const d=+h.dmg||0;a.dd+=d;if(h.out)a.ko++;const tt=T(h.tid);if(tt){const b=z(h.tid,ti(tt).name);b.dt+=d}}
 S.put(tp('table/init'),{...ini,tally:tl})}
function tallyTxt(tl){return Object.values(tl||{}).sort((a,b)=>b.dd-a.dd).map(o=>`${o.n}: ${o.sh?`${o.hit}/${o.sh} trafień, zadał ${o.dd}`:''}${o.dt?`${o.sh?', ':''}przyjął ${o.dt}`:''}${o.ko?`, wyłączył ${o.ko}`:''}${o.am?`, amunicja ${o.am}`:''}`).join(' · ')}
function renderTally(){const el=document.querySelector('#fTally');if(!el)return;const l=Object.values(ini.tally||{}).sort((a,b)=>b.dd-a.dd||b.dt-a.dt);
 el.innerHTML=l.length?`<table class="ftab"><tr><th>Kto</th><th title="trafienia / ataki">trafienia</th><th>zadane obr.</th><th>przyjęte obr.</th><th title="cele obezwładnione tym atakiem">wyłączeni</th><th>amunicja</th></tr>
 ${l.map(o=>`<tr><td>${esc(o.n)}</td><td>${o.sh?`${o.hit}/${o.sh}`:'–'}</td><td><b>${o.dd}</b></td><td>${o.dt}</td><td>${o.ko||''}</td><td>${o.am||''}</td></tr>`).join('')}</table>`:'<p class="mut">Jeszcze nikt nie zaatakował. Po każdym „Zastosuj” wynik dopisze się tutaj.</p>'}
// edytor broni i pancerza (karta postaci albo token NPC)
function gearDlg(id,cid){const t=id?T(id):null;const c0=cid?byId(cid):null;if(!t&&!c0)return;const i=t?ti(t):{c:c0,name:c0.name,cb:c0.cb||{w:[],sel:0,ar:{}}};
 if(i.c?!editable(i.c):!canAct(t))return toast('Tylko właściciel albo MG.');
 const cb=clone(i.cb);cb.w=cb.w||[];cb.ar=cb.ar||{};const sk=t?.sk||{R:'C',gun:'',melee:'',throw:'',cuf:'C'};
 const F=[['n','nazwa','text',130],['k','typ','sel',110],['d','obr.','n'],['c','kryt.','n'],['r','zasięg','n'],['rof','szybkostr.','n'],['mag','magazynek','n'],['a','naboje','n'],['mags','zapas','n'],['am','mod. panc.','n'],['rel','niezaw.','n'],['relM','maks.','n'],['wt','waga kg','dec'],['light','lekka','ck'],['sg','śrut','ck'],['smart','smart','ck']];
 const fv=(w,k)=>k==='rel'?relOf(w)??'':k==='relM'?(w.k==='gun'?relM(w):''):k==='wt'?wtOf(w)||'':k==='smart'?smartOf(w):w[k];
 const row=(w,j)=>`<tr data-wr="${j}">${F.map(([k,,ty,wd])=>`<td>${ty==='sel'?`<select data-wf="${k}">${Object.entries(WK).map(([a,b])=>`<option value="${a}" ${a===w.k?'selected':''}>${b}</option>`).join('')}</select>`:ty==='ck'?`<input type="checkbox" data-wf="${k}" ${fv(w,k)?'checked':''} style="width:auto;min-height:0">`:`<input data-wf="${k}" ${ty==='n'?'type="number"':ty==='dec'?'type="number" step="0.1" min="0"':''} value="${esc(fv(w,k)??'')}" style="width:${wd||58}px">`}</td>`).join('')}<td style="white-space:nowrap"><button type="button" class="sm" data-wdup="${j}" title="Kopia tej broni – zmień nazwę albo liczby">⧉</button>${GM?`<button type="button" class="sm" data-wcat="${j}" title="Zapisz do katalogu gry – potem rozdasz ją innym jednym kliknięciem">📥</button>`:''}<button type="button" class="sm" data-wx="${j}" title="Usuń">×</button></td></tr>`;
 const lv=(k,v,e)=>`<select data-sk="${k}">${e?'<option value="">–</option>':''}${LV.slice().reverse().map(l=>`<option ${l===v?'selected':''}>${l}</option>`).join('')}</select>`;
 const draw=()=>{$('#gW').innerHTML=`<tr>${F.map(f=>`<th>${f[1]}</th>`).join('')}<th></th></tr>`+cb.w.map(row).join('')};
 $('#dlgT').textContent='Broń i pancerz: '+i.name;
 $('#dlgB').innerHTML=`<div class="wiz gearw"><div style="overflow:auto"><table id="gW" class="gtab"></table></div>
  <div class="tools"><select id="gP"><optgroup label="wzorce">${Object.keys(WPRE).map(n=>`<option>${esc(n)}</option>`).join('')}</optgroup>${catl.some(e=>e.w)?`<optgroup label="z katalogu">${catl.filter(e=>e.w).map(e=>`<option value="k:${esc(e.id)}">${esc(e.n)}</option>`).join('')}</optgroup>`:''}</select><button type="button" class="sm" id="gAdd">+ dodaj broń</button></div>
  <p class="mut">Obr. – obrażenia bazowe, kryt. – próg rany krytycznej, zasięg – bliski zasięg w polach mapy (średni ×2, daleki ×4, ekstremalny ×8), szybkostr. – maks. kości amunicji, zapas – pełne magazynki. Niezaw. – niezawodność broni palnej (fumble po forsowaniu ją obniżają, przy 0 broń jest zniszczona), maks. – stan po pełnej naprawie. „Lekka” – pistolet / PM (mniejsze kary), „śrut” – zasięg nie daje kar, „smart” – działa z nią sprzęg broni smart.</p>
  <h4>Pancerz (punkty na lokację)</h4><div class="wattr">${Object.entries(LOC).map(([k,n])=>`<label>${n}<input type="number" min="0" data-ar="${k}" value="${+cb.ar[k]||0}"></label>`).join('')}</div>
  <div class="tools"><select id="gA"><optgroup label="wzorce">${Object.keys(APRE).map(n=>`<option>${esc(n)}</option>`).join('')}</optgroup>${catl.some(e=>e.ar)?`<optgroup label="z katalogu">${catl.filter(e=>e.ar).map(e=>`<option value="k:${esc(e.id)}">${esc(e.n)}</option>`).join('')}</optgroup>`:''}</select><button type="button" class="sm" id="gAA">wstaw pancerz</button></div>
  ${i.c?'':`<h4>Walka NPC</h4><div class="wattr"><label>Refleks${lv('R',sk.R)}</label><label>Strzelanie${lv('gun',sk.gun,1)}</label><label>Walka Wręcz${lv('melee',sk.melee,1)}</label><label>Sprawność${lv('throw',sk.throw,1)}</label><label>Pula CUF<input data-sk="cuf" value="${esc(sk.cuf||'C')}"></label></div>
   <label class="ck"><input type="checkbox" id="gX" ${t.tier==='statysta'?'checked':''}> statysta – każde trafienie od razu przygwożdża, rana krytyczna wyłącza z walki</label>`}</div>`;
 const readW=()=>{cb.w=$$('#gW [data-wr]').map(tr=>{const o={...(cb.w[+tr.dataset.wr]||{})};F.forEach(([k,,ty])=>{const e=tr.querySelector(`[data-wf="${k}"]`);o[k]=ty==='ck'?(e.checked?1:0):ty==='n'?+e.value||0:ty==='dec'?Math.round((parseFloat(String(e.value).replace(',','.'))||0)*10)/10:e.value});
  if(o.k==='gun'){o.relM=Math.max(1,Math.min(10,+o.relM||4));o.rel=Math.max(0,Math.min(o.relM,+o.rel||0))}else{delete o.rel;delete o.relM}if(!o.smart)delete o.smart;return o})};
 draw();$('#dlgB').onclick=e=>{const b=e.target;if(b.id==='gAdd'){readW();const v=$('#gP').value,ce=v.startsWith('k:')&&catl.find(x=>x.id===v.slice(2));cb.w.push(ce?catWeapon(ce):mkW(v));draw()}
  if(b.dataset.wx!==undefined){readW();cb.w.splice(+b.dataset.wx,1);draw()}
  if(b.dataset.wdup!==undefined){readW();const o=clone(cb.w[+b.dataset.wdup]);delete o.ref;o.n=(o.n||'Broń')+' (kopia)';cb.w.splice(+b.dataset.wdup+1,0,o);draw();
   const ni=$(`#gW [data-wr="${+b.dataset.wdup+1}"] [data-wf="n"]`);ni?.focus();ni?.select()}
  if(b.dataset.wcat!==undefined){readW();const w=cb.w[+b.dataset.wcat];const ex=weaponToCat(w);toast(ex?`${w.n}: zaktualizowano w katalogu.`:`${w.n} jest w katalogu (kategoria Broń, cena 0 – uzupełnisz w Katalogu).`)}
  if(b.id==='gAA'){const v=$('#gA').value,p=v.startsWith('k:')?(catl.find(x=>x.id===v.slice(2))?.ar||{}):APRE[v];$$('#dlgB [data-ar]').forEach(e=>{if(p[e.dataset.ar]!==undefined)e.value=p[e.dataset.ar]})}};
 dlg.returnValue='';dlg.showModal();dlg.onclose=()=>{$('#dlgB').onclick=null;if(dlg.returnValue!=='ok')return;readW();
  cb.ar=Object.fromEntries($$('#dlgB [data-ar]').map(e=>[e.dataset.ar,Math.max(0,+e.value||0)]));cb.w.forEach(w=>{if(!WK[w.k])w.k='gun';w.n=w.n||'Broń'});
  if(i.c){const c2=byId(i.c.id);return c2&&save({...clone(c2),cb})}const t2=T(id);if(!t2)return;
  const nsk=Object.fromEntries($$('#dlgB [data-sk]').map(e=>[e.dataset.sk,e.value]));putTok(id,{cb,sk:nsk,tier:$('#gX').checked?'statysta':(t2.tier==='statysta'?'typowy':t2.tier||'')})}}
$('#fA').onchange=()=>{FS.a=$('#fA').value||null;FS.t=null;FS.res=null;renderFight()};
$('#fT').onchange=()=>{FS.t=$('#fT').value||null;FS.res=null;if(FS.a&&FS.t&&canAct(T(FS.a)))putTok(FS.a,{tg:FS.t});renderMap()};
$('#fW').onchange=()=>{const at=T(FS.a);if(at&&canAct(at)){const A=ti(at);if(A.c?editable(A.c):true)saveCb(at,{...A.cb,sel:+$('#fW').value||0})}renderFight()};
['#fAim','#fCall','#fMov','#fDef','#fLight','#fHelp','#fMod','#fLoc','#fSix','#fAmmo'].forEach(s=>$(s).addEventListener('change',()=>renderFight()));
$('#fPA').onclick=()=>{FS.pick='a';FS.back=1;tab('scene');$('#map').classList.add('picking');toast('Kliknij token atakującego na mapie.')};
$('#fPT').onclick=()=>{FS.pick='t';FS.back=1;tab('scene');$('#map').classList.add('picking');toast('Kliknij token celu na mapie.')};
$('#fGo').onclick=fightRoll;$('#fReload').onclick=fightReload;$('#fGear').onclick=()=>FS.a&&gearDlg(FS.a);
$('#fClr').onclick=()=>toks.filter(t=>t.tg&&canAct(t)).forEach(t=>putTok(t.id,{tg:null}));
$('#fRes').addEventListener('click',e=>{const id=e.target.id;if(id==='fApply')fightApply();if(id==='fPush')fightPush();if(id==='fBlock')fightBlock();if(id==='fCancel'){FS.res=null;renderFight()}});
$('#fCuf').addEventListener('click',e=>{const d=e.target.dataset;if(d.fc)fightCuf(d.fc);if(d.fcx)putTok(d.fcx,{cuf:false});
 if(d.fcf){const i=ti(T(d.fcf));putTok(d.fcf,{cuf:false,sup:seqNow()||1,pr:true});log({who:i.name,kind:'hit',label:'Przygwożdżony ogniem (decyzja MG)',vals:[],x:0,s:0,f:0,note:'Pada, traci akcje w następnej turze.'})}});
$('#fList').addEventListener('change',e=>{const d=e.target.dataset;if(d.fs)putTok(d.fs,{side:e.target.value});if(d.fpr)putTok(d.fpr,{pr:e.target.checked});if(d.fsu)putTok(d.fsu,{sup:e.target.checked?seqNow()||1:0})});
$('#fList').addEventListener('click',e=>{const d=e.target.dataset;if(d.fg)gearDlg(d.fg);
 if(d.fp){const t=T(d.fp),i=ti(t);if(!i.c||!editable(i.c))return toast('Obrażenia zapisze właściciel postaci albo MG.');const n=(t.pend||[]).reduce((a,b)=>a+b,0);save({...clone(i.c),dmg:Math.min(i.mh,(+i.c.dmg||0)+n)});putTok(t.id,{pend:[]})}});
$('#fCov')&&($('#fCov').onchange=()=>S.put(tp('table/map'),{...map,cov:Math.max(0,+$('#fCov').value||0)}));

/* ---------- katalog: sprzęt, broń, pancerze, cyborgizacje, dragi, usługi ----------
   Wspólny dla gry, edytuje MG (ręcznie, importem tekstu / JSON, zestawem startowym).
   Gracze przeglądają, kupują (odejmuje kasę) albo dopisują pozycję do karty; broń i pancerz trafiają od razu do walki. */
let catl=[];
const KIND={cyber:'cyberware',weapon:'broń',armor:'pancerz',item:'sprzęt',drug:'dragi / farmaceutyki',service:'usługa',kit:'zestaw'};
// zestaw rozkłada się na pozycje katalogu (z liczbą sztuk); zwykła pozycja to zestaw z jednej sztuki
const kitItems=e=>e.kind==='kit'?(e.kit||[]).map(k=>({e:catl.find(x=>x.id===k.id),q:+k.q||1})).filter(x=>x.e&&x.e.kind!=='kit'):[{e,q:1}];
const kitTxt=e=>kitItems(e).map(x=>`${x.q>1?x.q+'× ':''}${x.e.n}`).join(', ');
let ksel=new Set();
const fmtE=e=>`${(+e.price||0).toLocaleString('pl')} e$${e.unit?' / '+e.unit:''}`;
const TRADE_MAX=[1000,2000,5000,10000,50000,100000];
const tradeIdx=p=>{const i=TRADE_MAX.findIndex(m=>(+p||0)<=m);return i<0?6:i};
const catWeapon=e=>{const w=e.w||{},k=w.k||'melee',rel=+w.rel||4;return{n:e.n,k,d:+w.d||1,c:+w.c||3,r:+w.r||(k==='melee'?0:4),rof:+w.rof||(k==='gun'?1:0),mag:+w.mag||0,a:+w.mag||0,mags:k==='gun'?2:0,am:+w.am||0,light:+w.light||0,sg:+w.sg||0,
 ...(k==='gun'?{rel,relM:rel}:{}),wt:+w.wt||0,...(+w.smart?{smart:1}:{}),ref:e.id}};
// zestaw startowy – ogólne kategorie, własne liczby; MG może wszystko zmienić albo usunąć
const SW=(n,price,o)=>({n,cat:'Broń',kind:'weapon',price,where:'sklep',w:{k:WPRE[n].k,d:WPRE[n].d,c:WPRE[n].c,r:WPRE[n].r||0,rof:WPRE[n].rof||0,mag:WPRE[n].mag||0,am:0,light:WPRE[n].light||0,sg:WPRE[n].sg||0,rel:WPRE[n].rel||0,wt:WPRE[n].wt||0},...o});
const STARTER=[
 SW('Pistolet',400,{eff:'łatwy do ukrycia'}),SW('Ciężki pistolet',700),SW('Pistolet maszynowy',1200),SW('Strzelba',900,{eff:'śrut – zasięg nie daje kar'}),
 SW('Karabin szturmowy',2500),SW('Karabin wyborowy',4000,{eff:'z lunetą'}),SW('Lekki karabin maszynowy',8000,{eff:'ciężki, zwykle z dwójnogiem'}),
 SW('Nóż',50),SW('Pałka / kij',30),SW('Ostrze bojowe / wszczepione ostrza',600,{n:'Ostrze bojowe'}),SW('Nóż do rzucania',60),
 ...[['Magazynek do pistoletu',50],['Magazynek do pistoletu maszynowego',80],['Magazynek do karabinu',100],['Naboje do strzelby (6 szt.)',40]].map(([n,price])=>({n,cat:'Amunicja',kind:'item',price,where:'sklep'})),
 {n:'Kurtka kevlarowa',cat:'Pancerz',kind:'armor',price:400,where:'sklep',ar:{t:1,a:1}},{n:'Kamizelka kuloodporna',cat:'Pancerz',kind:'armor',price:900,where:'sklep',ar:{t:2}},
 {n:'Hełm',cat:'Pancerz',kind:'armor',price:300,where:'sklep',ar:{h:1}},{n:'Ciężki pancerz',cat:'Pancerz',kind:'armor',price:6000,where:'czarny rynek',ar:{h:2,t:3,a:2,l:2},eff:'krępuje ruchy'},
 ...[['Apteczka',100,'opatrunki, środki przeciwbólowe – do pierwszej pomocy'],['Zestaw narzędzi',250,'do napraw i majsterkowania'],['Latarka',20,''],['Telefon',150,'z dostępem do sieci'],
  ['Krótkofalówki (para)',200,'zasięg kilku kilometrów w mieście'],['Lornetka z noktowizją',800,'widzenie w ciemności na dużą odległość'],['Lina z kotwiczką',60,'20 m'],
  ['Elektroniczny wytrych',1500,'pomaga przy zamkach elektronicznych'],['Kabel interfejsu',100,'do podłączenia się do urządzeń'],['Dron zwiadowczy',3000,'mały, z kamerą, kilkanaście minut lotu'],
  ['Maska gazowa',250,'chroni przed dymem i gazem'],['Granat dymny',150,'zasłania linię wzroku w polu wybuchu i obok']].map(([n,price,eff])=>({n,cat:'Sprzęt',kind:'item',price,where:'sklep',eff})),
 ...[['Nocleg w hotelu kapsułowym',30,'noc'],['Wizyta u ulicznego lekarza',200,''],['Fałszywy identyfikator',2500,''],['Przewóz przez miasto bez pytań',300,'']].map(([n,price,unit])=>({n,cat:'Usługi',kind:'service',price,unit}))];

function catFor(){const v=$('#kFor').value;return v?byId(v):null}
function catChars(){return chars.filter(c=>GAME&&c.game===GAME.id&&editable(c))}
function renderCat(){if(!$('#t-cat'))return;
 const cs=catChars(),fv=$('#kFor').value;const fo='<option value="">— wybierz postać —</option>'+cs.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}${mineC(c)?'':' ('+esc(c.ownerLogin)+')'}</option>`).join('');
 if($('#kFor').innerHTML!==fo){$('#kFor').innerHTML=fo;$('#kFor').value=cs.some(c=>c.id===fv)?fv:(cs.find(mineC)&&!GM?cs.find(mineC).id:'')}
 const cats=[...new Set(catl.map(e=>e.cat||'Inne'))].sort((a,b)=>a.localeCompare(b,'pl'));const cv=$('#kC').value;
 const co='<option value="">wszystkie kategorie</option>'+cats.map(c=>`<option>${esc(c)}</option>`).join('');if($('#kC').innerHTML!==co){$('#kC').innerHTML=co;$('#kC').value=cats.includes(cv)?cv:''}
 const q=$('#kQ').value.trim().toLowerCase(),kc=$('#kC').value,kk=$('#kK').value,mx=+$('#kMax').value||0,c=catFor();
 let l=catl.filter(e=>(!kc||e.cat===kc)&&(!kk||e.kind===kk)&&(!mx||(+e.price||0)<=mx)&&(!q||[e.n,e.fam,e.eff,e.req,e.desc,e.cat].join(' ').toLowerCase().includes(q)));
 const so=$('#kS').value;const byN=(a,b)=>(a.n||'').localeCompare(b.n||'','pl');
 l.sort(so==='p'?(a,b)=>(a.price||0)-(b.price||0):so==='pd'?(a,b)=>(b.price||0)-(a.price||0):so==='n'?byN:(a,b)=>(a.cat||'').localeCompare(b.cat||'','pl')||(a.fam||'').localeCompare(b.fam||'','pl')||(a.t||0)-(b.t||0)||byN(a,b));
 $('#kSum').innerHTML=`${l.length} z ${catl.length} pozycji${c?` · <b>${esc(c.name)}</b>: kasa ${(+c.cash||0).toLocaleString('pl')} e$, cyberpsychoza ${(c.cyber||[]).reduce((n,x)=>n+(+x.p||0),0)} pkt`:' · wybierz postać w „Dla postaci”, żeby kupować'}`;
 ksel=new Set([...ksel].filter(id=>catl.some(e=>e.id===id)));
 $('#kSel').innerHTML=GM&&ksel.size?`<b>Zaznaczone: ${ksel.size}</b> <button class="sm pri" data-ks="give">rozdaj zaznaczone</button><button class="sm" data-ks="kit">zapisz jako zestaw</button><button class="sm" data-ks="clr">odznacz</button>`
  :GM?'<span class="mut">Zaznacz pozycje (kwadracik przy nazwie), żeby rozdać je razem albo zapisać jako zestaw, np. start drużyny.</span>':'';
 if(!catl.length){$('#kL').innerHTML=`<p class="mut">${GM?'Katalog jest pusty. Wczytaj „zestaw startowy” albo zaimportuj listę (np. tekst skopiowany z PDF z cyborgizacjami).':'MG nie przygotował jeszcze katalogu.'}</p>`;return}
 const row=e=>{const id=esc(e.id),w=e.w,ar=e.ar,poor=c&&(+c.cash||0)<(+e.price||0);
  return`<div class="kit ${e.hid?'khid':''}"><div class="kh">${GM&&e.kind!=='kit'?`<input type="checkbox" class="ksel" style="width:auto;min-height:0;margin:0 6px 0 0" data-ksel="${id}" ${ksel.has(e.id)?'checked':''} title="Zaznacz – do rozdania razem albo do zestawu">`:''}<b>${esc(e.n)}</b><span class="kp ${poor?'bad':''}">${fmtE(e)}</span>
  <span class="chip">${esc(KIND[e.kind]||e.kind)}</span>${e.where?`<span class="chip">${esc(e.where)}</span>`:''}${e.cp?`<span class="chip warn" title="punkty cyberpsychozy">cbrps ${esc(e.cp)}</span>`:''}
  ${e.slots?`<span class="chip" title="zajmuje gniazd">gn. ${esc(e.slots)}</span>`:''}${e.sl?`<span class="chip" title="gniazda na modyfikacje">+${esc(e.sl)} gniazd</span>`:''}${e.hid?'<span class="chip bad">ukryte</span>':''}${GM&&e.loc?'<span class="chip warn" title="Nie trafia do innych twoich kampanii">tylko ta kampania</span>':''}</div>
  ${w?`<div class="kw">${esc(WK[w.k]||'')}: obr. ${esc(w.d)}, kryt. ${esc(w.c)}${w.am?`, mod. panc. ${w.am>0?'+':''}${esc(w.am)}`:''}${w.k!=='melee'&&w.r?`, zasięg ${esc(w.r)}`:''}${w.rof?`, szybkostr. ${esc(w.rof)}`:''}${w.mag?`, magazynek ${esc(w.mag)}`:''}${w.k==='gun'&&w.rel?`, niezawodność ${esc(w.rel)}`:''}${w.wt?`, ${esc(kg(+w.wt))}`:''}${w.smart?', smart':''}</div>`:''}
  ${e.kind==='kit'?`<div class="kw">zawiera: ${esc(kitTxt(e))||'<i>pusty – edytuj</i>'}</div>`:''}
  ${e.kind==='cyber'&&cmTxt(e.cm||parseCM(e.eff))?`<div class="kw">W walce liczone samo: ${esc(cmTxt(e.cm||parseCM(e.eff)))}</div>`:''}
  ${ar?`<div class="kw">pancerz: ${Object.entries(LOC).map(([k,n])=>`${n} ${+ar[k]||0}`).join(' · ')}</div>`:''}
  ${e.eff?`<div>${esc(e.eff)}</div>`:''}${e.fx?`<div class="kw">⚗ ${esc(fxSum(e.fx))}</div>`:''}${e.req?`<div class="mut">Wymaga: ${esc(e.req)}</div>`:''}
  ${e.desc&&e.kind!=='cyber'||e.desc&&!e.fam?`<details><summary class="mut">opis</summary><div class="kdesc">${esc(e.desc)}</div></details>`:''}
  <div class="tools"><button class="sm pri" data-kb="${id}" ${c?'':'disabled'} title="Odejmuje cenę z kasy postaci">kup</button><button class="sm" data-ka="${id}" ${c?'':'disabled'}>dodaj bez płacenia</button>
  <button class="sm" data-kt="${id}" ${c&&TEAM?'':'disabled'} title="Test dostępności: Umysł + Wiedza, próg z ceny">szukaj u dilera</button>
  ${GM?`<span class="kgm"><button class="sm" data-ke="${id}">edytuj</button><button class="sm" data-kg="${id}" title="Dopisz tę pozycję kilku postaciom naraz">rozdaj</button><button class="sm" data-kc="${id}" title="Nowa pozycja na bazie tej – zmieniasz tylko nazwę i to, co się różni">⧉ na bazie tej</button><button class="sm" data-kh="${id}">${e.hid?'pokaż graczom':'ukryj'}</button><button class="sm" data-kd="${id}">usuń</button></span>`:''}</div></div>`};
 let h='',lc=null,lf=null;const grp=!so;
 for(const e of l){if(grp&&e.cat!==lc){if(lc!==null)h+='</div>';lc=e.cat;lf=null;h+=`<h3 class="kcat">${esc(e.cat||'Inne')}</h3><div>`}
  if(grp&&e.fam&&e.fam!==lf){lf=e.fam;const fd=l.find(x=>x.fam===e.fam&&x.cat===e.cat&&x.desc)?.desc;h+=`<h4 class="kfam">${esc(e.fam)}</h4>${fd?`<details class="kfd"><summary class="mut">opis rodziny</summary><div class="kdesc">${esc(fd)}</div></details>`:''}`}
  else if(grp&&!e.fam)lf=null;h+=row(e)}
 if(grp&&lc!==null)h+='</div>';$('#kL').innerHTML=h}
['#kQ'].forEach(s=>$(s).addEventListener('input',()=>renderCat()));['#kC','#kK','#kS','#kMax','#kFor'].forEach(s=>$(s).addEventListener('change',()=>renderCat()));
function openCat(cid,kind){tab('cat',1);renderCat();if(cid){$('#kFor').value=cid}$('#kK').value=kind||'';renderCat()}
async function addToChar(c,e,buy){if(!c)return info('Wybierz postać','U góry katalogu wybierz postać, dla której kupujesz.');if(!editable(c))return toast('To nie twoja postać.');
 const n=clone(c),pr=+e.price||0;
 if(buy){if((+n.cash||0)<pr&&!await ask('Za mało kasy',`${esc(c.name)} ma ${(+n.cash||0).toLocaleString('pl')} e$, a ${esc(e.n)} kosztuje ${pr.toLocaleString('pl')} e$. Kupić mimo to (kasa na minusie)?`))return;n.cash=(+n.cash||0)-pr}
 const done=new Set(),list=e.list||kitItems(e);if(!list.length)return toast(`${e.n}: zestaw jest pusty.`);
 for(const{e:x,q}of list)for(let k=0;k<q;k++){
 if(x.kind==='cyber'){n.cyber=[...(n.cyber||[]),{name:x.n,p:+x.cp||0,ref:x.id,sl:+x.slots||0}];done.add('wszczep w karcie')}
 else{const it=(n.items||[]).find(i=>i.ref===x.id&&!x.w&&!x.ar);if(it)it.q=(+it.q||1)+1;else n.items=[...(n.items||[]),{n:x.n,q:1,ref:x.id,note:x.eff||''}];done.add('ekwipunek')}
 if(x.w||x.ar){n.cb=n.cb||{w:[],sel:0,ar:{}};n.cb.w=n.cb.w||[];n.cb.ar=n.cb.ar||{};
  if(x.w){n.cb.w.push(catWeapon(x));done.add('broń w walce')}
  if(x.ar){for(const k of Object.keys(LOC))n.cb.ar[k]=Math.max(+n.cb.ar[k]||0,+x.ar[k]||0);done.add('pancerz w walce')}}}
 const cy=list.some(x=>x.e.kind==='cyber');
 save(n);toast(`${c.name}: ${e.n} → ${[...done].join(', ')}${cy?'. Zrób test cyberpsychozy przy wszczepie (karta postaci).':''}`);
 if(TEAM&&inTeam(c))log({who:c.name,kind:'info',label:(buy?'Zakup: ':'Dodano: ')+e.n,vals:[],x:0,s:0,f:0,note:buy?`−${pr.toLocaleString('pl')} e$ (zostało ${(+n.cash).toLocaleString('pl')} e$)`:'bez płacenia'})}
async function catAvail(c,e){if(!c||noTeam())return;const i=tradeIdx(e.price),needS=TRADE[i][1];
 let r;try{r=await rollPool(pool(c.attr.Umysl,c.skills?.Wiedza||'',0))}catch(err){return toast('Brak połączenia z serwerem.')}const net=r.s,late=Math.max(0,needS-net);
 const ev=await log({who:c.name,label:'Szukam: '+e.n,vals:r.vals,x:r.x,s:r.s,f:r.f,rt:r.rt,note:`${TRADE[i][0]} – netto ${net} z ${needS}: dostępne ${AVAIL[Math.min(late,AVAIL.length-1)]}.`});showLast(ev);toast(ev.note)}
function editCat(e,copy){if(e?.kind==='kit'){const o=clone(e);if(copy)o.n+=' (kopia)';return kitEdit(o,copy)}
 const o=e?clone(e):{n:'',cat:$('#kC').value||'Sprzęt',kind:'item',price:0};if(copy){o.n+=' (kopia)'}
 const w=o.w||{},ar=o.ar||{},fx=o.fx||{},f=(k,l,v,ty)=>`<label>${l}<input data-ce="${k}" ${ty?`type="${ty}"`:''} value="${esc(v??'')}"></label>`;
 $('#dlgT').textContent=e&&!copy?'Edycja: '+e.n:'Nowa pozycja katalogu';
 $('#dlgB').innerHTML=`<div class="wiz"><div class="kgrid">${f('n','Nazwa',o.n)}${f('cat','Kategoria',o.cat)}${f('fam','Rodzina / grupa (np. Cyberoko)',o.fam)}
  <label>Rodzaj<select data-ce="kind">${Object.entries(KIND).filter(([k])=>k!=='kit').map(([k,v])=>`<option value="${k}" ${k===o.kind?'selected':''}>${v}</option>`).join('')}</select></label>
  ${f('price','Cena (e$)',o.price,'number')}${f('unit','Za (np. dawka, noc)',o.unit)}${f('where','Gdzie kupić',o.where)}${f('cp','Punkty cyberpsychozy',o.cp,'number')}
  ${f('slots','Zajmuje gniazd',o.slots,'number')}${f('sl','Daje gniazd na modyfikacje',o.sl,'number')}</div>
  ${f('req','Wymaga',o.req)}<label>Efekt / zasady<textarea data-ce="eff" rows="2">${esc(o.eff||'')}</textarea></label><label>Opis<textarea data-ce="desc" rows="3">${esc(o.desc||'')}</textarea></label>
  <label class="ck"><input type="checkbox" data-ce="hasw" ${o.w?'checked':''}> to jest broń (trafi do walki)</label>
  <div class="kgrid"><label>Typ<select data-cw="k">${Object.entries(WK).map(([k,v])=>`<option value="${k}" ${k===w.k?'selected':''}>${v}</option>`).join('')}</select></label>
  ${[['d','Obrażenia'],['c','Próg kryt.'],['r','Zasięg (pola)'],['rof','Szybkostrz.'],['mag','Magazynek'],['am','Mod. pancerza'],['rel','Niezawodność (broń palna, 1–10)'],['wt','Waga (kg)']].map(([k,l])=>`<label>${l}<input type="number" ${k==='wt'?'step="0.1" min="0"':''} data-cw="${k}" value="${esc(w[k]??'')}"></label>`).join('')}
  <label class="ck"><input type="checkbox" data-cw="smart" ${w.smart?'checked':''}> broń smart</label></div>
  <details ${o.cm?'open':''}><summary>Wszczep w walce – premie liczone automatycznie</summary>
  <p class="mut">Puste pola = program odczyta premie z opisu efektu${(()=>{const m=parseCM(o.eff);return cmTxt(m)?` (teraz rozpoznaje: ${esc(cmTxt(m))})`:''})()}. Premie tego samego rodzaju z kilku wszczepów się nie sumują.</p>
  <div class="kgrid">${[['gun','+ do strzelania'],['smart','+ do strzelania bronią smart'],['snipe','+ do celowania na dalekim zasięgu'],['melee','+ do walki wręcz'],['light','zdejmuje karę za ciemność (1 lub 2)']].map(([k,l])=>`<label>${l}<input type="number" min="0" max="2" data-cm="${k}" value="${esc(o.cm?.[k]||'')}"></label>`).join('')}
  <label>Podnosi cechy (np. „Refleks +1”)<input data-cm="attr" value="${esc(Object.entries(o.cm?.attr||{}).map(([a,v])=>`${ATTR[a]} ${v>0?'+':''}${v}`).join(', '))}"></label></div></details>
  <label class="ck"><input type="checkbox" data-ce="hasa" ${o.ar?'checked':''}> chroni jak pancerz (trafi do walki)</label>
  <div class="wattr">${Object.entries(LOC).map(([k,n])=>`<label>${n}<input type="number" min="0" data-ca="${k}" value="${+ar[k]||0}"></label>`).join('')}</div>
  <details ${o.fx?'open':''}><summary>Działanie w grze (dragi, leki) – liczone automatycznie</summary>
  <p class="mut">Czas: np. „20 rund”, „10 min”, „4 h”, „7 d”. Modyfikatory: np. „Refleks +1, Charyzma −1, CUF +1, inicjatywa +1, testy cyberpsychozy +2, test terapii +1”.</p>
  <div class="kgrid">${[['t','Działa przez',durTxt(fx.t)],['m','Modyfikatory',modEdit(fx.m)],['note','Uwagi do działania',fx.note],['dt','Zjazd przez',durTxt(fx.dt)],['dm','Modyfikatory zjazdu',modEdit(fx.dm)],['ds','Stres na start zjazdu',fx.ds||''],['dn','Uwagi do zjazdu',fx.dn],
   ['ad','Uzależnia: sukcesy CUF (0 = nie)',fx.ad||''],['wm','Głód: modyfikatory na poziom',modEdit(fx.wm)],['wn','Głód: uwagi',fx.wn],['heal','Leczy obrażeń',fx.heal||''],['hs','Zdejmuje stresu',fx.hs||''],['g','Wspólna grupa (np. immunosupresanty)',fx.g]]
   .map(([k,l,v])=>`<label>${l}<input data-cf="${k}" value="${esc(v??'')}"></label>`).join('')}</div>
  ${[['purge','przerywa działanie wszystkich dragów i zjazdy (+1 stres)'],['nw','znosi głód (objawy odstawienia)'],['ther','kuracja – test CUF raz dziennie odzyskuje punkt'],['dep','po odstawieniu kara (głód stale, bez poziomów)']].map(([k,l])=>`<label class="ck"><input type="checkbox" data-cf="${k}" ${fx[k]?'checked':''}> ${l}</label>`).join('')}</details>
  <label>Ilustracja w Księdze (z plików MG; wystarczy przy jednej pozycji rodziny)<select data-ce="img">${fileOpts(o.img)}</select></label>
  <label class="ck"><input type="checkbox" data-ce="hid" ${o.hid?'checked':''}> ukryj przed graczami (w tej kampanii)</label>
  <label class="ck"><input type="checkbox" data-ce="loc" ${o.loc?'checked':''}> tylko ta kampania – pozycja nietypowa, nie trafia do innych twoich gier</label>
  <p class="mut">Bez tego zaznaczenia pozycja jest wspólna: zmiana zapisze się we wszystkich twoich kampaniach.</p></div>`;
 dlg.returnValue='';dlg.showModal();if(copy){const ni=$('#dlgB [data-ce="n"]');ni.focus();ni.select()}dlg.onclose=()=>{if(dlg.returnValue!=='ok')return;const g=k=>$(`#dlgB [data-ce="${k}"]`);
  const d={n:g('n').value.trim()||'Pozycja',cat:g('cat').value.trim()||'Inne',fam:g('fam').value.trim(),kind:g('kind').value,price:+g('price').value||0,unit:g('unit').value.trim(),where:g('where').value.trim(),
   cp:+g('cp').value||0,slots:+g('slots').value||0,sl:+g('sl').value||0,req:g('req').value.trim(),eff:g('eff').value.trim(),desc:g('desc').value.trim(),hid:g('hid').checked,img:g('img').value,...(g('loc').checked?{loc:true}:{})};
  if(g('hasw').checked){d.w=Object.fromEntries($$('#dlgB [data-cw]').map(i=>[i.dataset.cw,i.type==='checkbox'?(i.checked?1:0):i.dataset.cw==='k'?i.value:+i.value||0]));if(!d.w.smart)delete d.w.smart}
  {const cm={};for(const i of $$('#dlgB [data-cm]')){const k=i.dataset.cm;if(k==='attr'){const at={};for(const p of i.value.split(/[,;]/)){const m=p.trim().toLowerCase().replace(/−/g,'-').match(/^(\S+)\s*([+-])\s*(\d)/);
     const a=m&&(CMA[m[1]]||Object.keys(ATTR).find(x=>ATTR[x].toLowerCase()===m[1]));if(a)at[a]=(m[2]==='-'?-1:1)*Math.min(2,+m[3])}if(Object.keys(at).length)cm.attr=at}else if(+i.value)cm[k]=Math.max(0,Math.min(2,+i.value))}
   if(Object.keys(cm).length)d.cm=cm}
  if(g('hasa').checked)d.ar=Object.fromEntries($$('#dlgB [data-ca]').map(i=>[i.dataset.ca,+i.value||0]));
  const cf=k=>$(`#dlgB [data-cf="${k}"]`),F={t:parseDur(cf('t').value),m:parseMods(cf('m').value),note:cf('note').value.trim(),dt:parseDur(cf('dt').value),dm:parseMods(cf('dm').value),ds:+cf('ds').value||0,dn:cf('dn').value.trim(),
   ad:+cf('ad').value||0,wm:parseMods(cf('wm').value),wn:cf('wn').value.trim(),heal:+cf('heal').value||0,hs:+cf('hs').value||0,g:cf('g').value.trim()};
  for(const k of['purge','nw','ther','dep'])if(cf(k).checked)F[k]=1;
  const FX={};for(const[k,v]of Object.entries(F))if(v&&!(typeof v==='object'&&!Object.keys(v).length))FX[k]=v;if(Object.keys(FX).length)d.fx=FX;
  S.put('cat/'+(e&&!copy?e.id:rid()),d)}}
// jedna pozycja katalogu dla wielu postaci naraz (np. ta sama broń całej drużynie)
async function giveMany(e){if(!e)return;const cs=catChars();if(!cs.length)return info('Brak postaci','W tej grze nie ma jeszcze postaci.');
 const r=await form('Rozdaj: '+e.n,[['who','Komu dopisać','','checks',cs.map(c=>[c.id,c.name+(mineC(c)?'':' ('+c.ownerLogin+')')])],['buy','Płatność','0','select',[['0','bez płacenia'],['1','odejmij cenę z kasy każdej postaci']]]]);
 if(!r||!r.who.length)return;for(const id of r.who){const c=byId(id);if(c)await addToChar(c,e,r.buy==='1')}
 toast(`${e.n} → ${r.who.length} postaci.`);return true}
const selList=()=>[...ksel].map(id=>catl.find(e=>e.id===id)).filter(Boolean).map(e=>({e,q:1}));
const kitPrice=l=>l.reduce((s,x)=>s+(+x.e.price||0)*x.q,0);
// edytor zestawu: nazwa, cena (domyślnie suma), liczba sztuk każdej pozycji
function kitEdit(o,isNew){const l=(o.kit||[]).map(k=>({...k,e:catl.find(x=>x.id===k.id)})).filter(x=>x.e);
 $('#dlgT').textContent=isNew?'Nowy zestaw':'Zestaw: '+o.n;
 $('#dlgB').innerHTML=`<div class="wiz"><div class="kgrid"><label>Nazwa<input data-kt="n" value="${esc(o.n||'')}" placeholder="np. Start drużyny – Solo"></label><label>Kategoria<input data-kt="cat" value="${esc(o.cat||'Zestawy')}"></label>
  <label>Cena (e$)<input type="number" min="0" data-kt="price" value="${esc(o.price??kitPrice(l))}"><span class="mut" data-kt="sum"></span></label></div>
  <label>Opis<textarea data-kt="desc" rows="2">${esc(o.desc||'')}</textarea></label>
  <h4>Zawartość <span class="mut">(0 sztuk = usuń z zestawu)</span></h4>
  <table class="gtab">${l.map((x,j)=>`<tr><td><input type="number" min="0" max="20" data-kq="${j}" value="${x.q}" style="width:58px"></td><td>${esc(x.e.n)}</td><td class="mut">${esc(KIND[x.e.kind]||'')} · ${fmtE(x.e)}</td></tr>`).join('')||'<tr><td class="mut">Pusty – zaznacz pozycje w katalogu i zapisz jako zestaw.</td></tr>'}</table>
  <label class="ck"><input type="checkbox" data-kt="hid" ${o.hid?'checked':''}> ukryj przed graczami (w tej kampanii)</label>
  <label class="ck"><input type="checkbox" data-kt="loc" ${o.loc?'checked':''}> tylko ta kampania – nie trafia do innych twoich gier</label></div>`;
 const g=k=>$(`#dlgB [data-kt="${k}"]`),cur=()=>l.map((x,j)=>({...x,q:Math.max(0,Math.min(20,+$(`#dlgB [data-kq="${j}"]`).value||0))})).filter(x=>x.q);
 let auto=o.price===undefined||+o.price===kitPrice(l);
 const sum=e=>{if(e?.target===g('price'))auto=false;const t=kitPrice(cur());if(auto&&e)g('price').value=t;g('sum').textContent=`suma pozycji: ${t.toLocaleString('pl')} e$${auto?'':' (cena wpisana ręcznie)'}`};sum();$('#dlgB').oninput=sum;
 dlg.returnValue='';dlg.showModal();g('n').focus();g('n').select();
 return new Promise(r=>dlg.onclose=()=>{$('#dlgB').oninput=null;if(dlg.returnValue!=='ok')return r(null);
  const d={n:g('n').value.trim()||'Zestaw',cat:g('cat').value.trim()||'Zestawy',kind:'kit',price:Math.max(0,+g('price').value||0),desc:g('desc').value.trim(),hid:g('hid').checked,...(g('loc').checked?{loc:true}:{}),kit:cur().map(x=>({id:x.id,q:x.q}))};
  S.put('cat/'+(isNew||!o.id?rid():o.id),d);r(d)})}
// broń z karty postaci do katalogu gry (raz wpisana, potem tylko się ją rozdaje)
function weaponToCat(w){const ex=catl.find(e=>e.w&&e.n===w.n);
 const d={...(ex?(({id,...x})=>x)(ex):{cat:'Broń',kind:'weapon',price:0,where:''}),n:w.n||'Broń',
  w:{k:w.k,d:+w.d||0,c:+w.c||0,r:+w.r||0,rof:+w.rof||0,mag:+w.mag||0,am:+w.am||0,light:+w.light||0,sg:+w.sg||0,rel:w.k==='gun'?relM(w):0,wt:wtOf(w),...(smartOf(w)?{smart:1}:{})}};
 S.put('cat/'+(ex?ex.id:rid()),d);return ex}
function catBulk(list,opt={}){if(!list.length&&!opt.clear&&!opt.clearCat)return;let i=0,first=true;
 // paczki do ~600 kB, żeby zmieścić się w limicie wiadomości
 while(i<list.length||first){const docs={};let size=0;for(;i<list.length&&Object.keys(docs).length<500;i++){const s=JSON.stringify(list[i]).length;if(size+s>600000&&Object.keys(docs).length)break;size+=s;docs[rid()+i]=list[i]}
  send({op:'catBulk',game:GAME?.id,docs,...(first?opt:{})});first=false}}
function importDlg(){$('#dlgT').textContent='Import do katalogu';
 $('#dlgB').innerHTML=`<div class="wiz"><p class="mut">Wklej tekst (np. skopiowany z PDF z cyborgizacjami, dragami albo cennikiem) albo wczytaj plik .txt lub .json (eksport z innej gry). Parser rozpoznaje nagłówki WIELKIMI LITERAMI jako kategorie, krótkie tytuły jako rodziny i linie z ceną „1.000e$” jako pozycje – razem z miejscem, punktami cyberpsychozy, gniazdami, wymaganiami i statystykami broni. Po imporcie wszystko można poprawić.</p>
  <label>Plik<input type="file" id="kiF" accept=".txt,.json,text/plain,application/json"></label>
  <label>Tekst<textarea id="kiT" rows="10" placeholder="NEUROCYBERNETYKA&#10;&#10;Złącze neuralne&#10;Opis…&#10;Dostępne typy:&#10;Type1, 500e$, klinika, 1p cbrps – 5 gniazd na modyfikacje."></textarea></label>
  <div class="kgrid"><label>Domyślna kategoria (gdy brak nagłówka)<input id="kiC" value="Inne"></label>
  <label>Rodzaj<select id="kiK"><option value="auto">rozpoznaj sam</option>${Object.entries(KIND).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label>
  <label>Tryb<select id="kiM"><option value="add">dopisz do katalogu</option><option value="cat">zastąp kategorie, które są w imporcie</option><option value="all">zastąp cały katalog</option></select></label></div>
  <div class="tools"><button type="button" class="sm" id="kiP">podgląd</button></div><div id="kiO" class="mut"></div></div>`;
 const read=()=>{const t=$('#kiT').value.trim();if(!t)return[];if(/^[\[{]/.test(t)){try{const j=JSON.parse(t);return(Array.isArray(j)?j:j.items||[]).filter(x=>x&&typeof x==='object').map(({id,...x})=>x)}catch(e){return null}}
  return CatParse.parse(t,{cat:$('#kiC').value.trim()||'Inne',kind:$('#kiK').value})};
 const prev=()=>{const l=read();$('#kiO').innerHTML=l===null?'<span class="bad">Błędny JSON.</span>':`Rozpoznano <b>${l.length}</b> pozycji w kategoriach: ${esc([...new Set(l.map(e=>e.cat))].join(', ')||'—')}.<br>`+l.slice(0,8).map(e=>`${esc(e.n)} – ${fmtE(e)}${e.cp?`, cbrps ${e.cp}`:''}`).join('<br>')+(l.length>8?'<br>…':'')};
 $('#dlgB').onclick=e=>{if(e.target.id==='kiP')prev()};
 $('#kiF').onchange=async()=>{const f=$('#kiF').files[0];if(!f)return;if(f.size>3e6)return toast('Plik jest za duży (maks. 3 MB).');$('#kiT').value=await f.text();prev()};
 dlg.returnValue='';dlg.showModal();dlg.onclose=()=>{$('#dlgB').onclick=null;if(dlg.returnValue!=='ok')return;const l=read();if(!l||!l.length)return toast('Nic do zaimportowania.');
  const m=$('#kiM').value;if(m==='all')catBulk(l,{clear:true});else if(m==='cat')[...new Set(l.map(e=>e.cat))].forEach(c=>catBulk(l.filter(e=>e.cat===c),{clearCat:c}));else catBulk(l);
  toast(`Importuję ${l.length} pozycji…`)}}
$('#kNew').onclick=()=>editCat(null);$('#kImp').onclick=importDlg;
// pakiety z repozytorium: wczytywane do gier same (public/katalog) i opcjonalne do przejrzenia i dodania ręcznie (public/katalog/opcjonalne)
$('#kPack').onclick=async()=>{const get=async d=>{try{return(await(await fetch(`/katalog/${d}index.json`)).json()).map(x=>({...x,d}))}catch(e){return[]}};
 const idx=[...await get(''),...await get('opcjonalne/')];if(!idx.length)return toast('Nie udało się pobrać listy pakietów.');
 const r=await form('Pakiety katalogu',[['p','Pakiet',idx[0].d+idx[0].file,'select',idx.map(x=>[x.d+x.file,`${x.d?'➕ do dodania: ':''}${x.name} – ${x.n} poz.`])],
  ['m','Co zrobić','view','select',[['view','przejrzyj pozycje'],['add','dodaj do katalogu (pomija pozycje o tej samej nazwie)'],['cat','dodaj, zastępując kategorie z pakietu']]],
  ['i','','<p class="mut">Pakiety oznaczone „➕ do dodania” nie trafiają do kampanii same – możesz je przejrzeć i dodać, jeśli chcesz.</p>','html']]);if(!r)return;
 let j;try{j=await(await fetch('/katalog/'+r.p.split('/').map(encodeURIComponent).join('/'))).json()}catch(e){return toast('Nie udało się pobrać pakietu.')}const l=(j.items||[]).map(({id,old,...x})=>x);
 const have=new Set(catl.map(e=>e.cat+'|'+e.n)),nl=l.filter(e=>!have.has(e.cat+'|'+e.n));
 if(r.m==='view'){const byC={};for(const e of l)((byC[e.cat||'Inne']??={})[e.fam||'']??=[]).push(e);
  const html=Object.entries(byC).map(([c,fs])=>`<h3 style="margin:12px 0 4px">${esc(c)}</h3>`+Object.entries(fs).map(([f,it])=>`${f?`<p class="mut" style="margin:6px 0 2px">${esc(f)}</p>`:''}`+it.map(e=>
   `<div class="kpv"><b>${esc(e.n)}</b>${have.has(e.cat+'|'+e.n)?' <span class="chip">już w katalogu</span>':''}<div>${esc(ksLine(e))}${e.eff?` – ${esc(e.eff)}`:''}</div></div>`).join('')).join('')).join('');
  const a=await form(`${j.name||'Pakiet'} – ${l.length} pozycji`,[['x','',`<div class="kpvl">${html}</div>`,'html'],
   ['a','Dodać do katalogu?','no','select',[['no','nie – tylko przeglądam'],['add',`dodaj brakujące pozycje (${nl.length})`]]]]);
  if(a?.a!=='add')return;r.m='add'}
 if(r.m==='cat')[...new Set(l.map(e=>e.cat))].forEach(c=>catBulk(l.filter(e=>e.cat===c),{clearCat:c}));else{if(!nl.length)return toast('Ten pakiet już jest w katalogu.');catBulk(nl)}
 toast(`Wczytuję pakiet: ${r.m==='cat'?l.length:nl.length} pozycji…`)};
$('#kLib').onclick=()=>send({op:'libList',game:GAME?.id});
async function libDlg(items){const n=items.length,inGame=new Set(catl.map(e=>(e.cat||'Inne')+'|'+e.n)),miss=items.filter(e=>!inGame.has((e.cat||'Inne')+'|'+e.n));
 const r=await form(`Wspólna baza sprzętu – ${n} pozycji`,[['act',`Jedna baza dla wszystkich twoich kampanii – dodanie, zmiana i usunięcie pozycji w katalogu dzieje się wszędzie. Wyjątek: pozycje „tylko ta kampania”. Brakuje w tej grze: ${miss.length}.`,miss.length?'pull':'none','select',
   [['none','— tylko przejrzyj albo usuń zaznaczone —'],['pull',`dociągnij do tej gry brakujące (${miss.length})`]]],
  ['del','Usuń z bazy (w kampaniach zostają jako ich własne)','','checks',items.slice().sort((a,b)=>(a.cat||'').localeCompare(b.cat||'','pl')||a.n.localeCompare(b.n,'pl')).map(e=>[e.id,`${e.n} · ${e.cat}${inGame.has((e.cat||'Inne')+'|'+e.n)?'':' ✚'}`])]]);
 if(!r)return;if(r.act==='pull')send({op:'libPull',game:GAME?.id});if(r.act==='save')send({op:'libSaveAll',game:GAME?.id});
 if(r.del.length&&await ask('Usunąć z bazy?',`${r.del.length} pozycji zniknie ze wspólnej bazy. W kampaniach, które już je mają, zostaną jako „tylko ta kampania”.`))send({op:'libDel',game:GAME?.id,ids:r.del})}
$('#kExp').onclick=()=>{const items=catl.map(({id,...e})=>e);const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({format:'miasto-nocy-katalog',v:1,items},null,1)],{type:'application/json'}));a.download=`katalog-${(GAME?.name||'gra').replace(/[^\wąćęłńóśźż-]+/gi,'_')}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)};
$('#kStart').onclick=()=>{const have=new Set(catl.map(e=>e.cat+'|'+e.n));const l=STARTER.filter(e=>!have.has(e.cat+'|'+e.n));if(!l.length)return toast('Zestaw startowy już jest w katalogu.');catBulk(l);toast(`Dodaję ${l.length} pozycji zestawu startowego.`)};
$('#kDelC').onclick=async()=>{const c=$('#kC').value;if(!c)return info('Wybierz kategorię','Najpierw wybierz kategorię w filtrze.');if(await ask('Usunąć kategorię?',`Wszystkie pozycje z „${esc(c)}” znikną z katalogu (postacie zachowają to, co już mają).`))send({op:'catBulk',game:GAME?.id,clearCat:c,docs:{}})};
$('#kL').addEventListener('change',ev=>{const id=ev.target.dataset.ksel;if(!id)return;ev.target.checked?ksel.add(id):ksel.delete(id);renderCat()});
$('#kSel').addEventListener('click',async ev=>{const a=ev.target.dataset.ks;if(!a)return;const l=selList();
 if(a==='clr'){ksel.clear();return renderCat()}
 if(a==='give'){if(await giveMany({n:l.length===1?l[0].e.n:`${l.length} pozycji`,list:l,price:kitPrice(l)})){ksel.clear();renderCat()}}
 if(a==='kit'){if(await kitEdit({kit:l.map(x=>({id:x.e.id,q:1}))},true)){ksel.clear();renderCat()}}});
$('#kL').addEventListener('click',async ev=>{const b=ev.target.closest('button');if(!b)return;const d=b.dataset,get=id=>catl.find(x=>x.id===id);const c=catFor();
 if(d.kb)return addToChar(c,get(d.kb),true);if(d.ka)return addToChar(c,get(d.ka),false);if(d.kt)return catAvail(c,get(d.kt));
 if(d.ke)return editCat(get(d.ke));if(d.kc)return editCat(get(d.kc),true);if(d.kg)return giveMany(get(d.kg));
 if(d.kh){const e=get(d.kh);const{id,...r}=e;return S.put('cat/'+id,{...r,hid:!e.hid})}
 if(d.kd){const e=get(d.kd);if(await ask('Usunąć pozycję?',e.loc?`„${esc(e.n)}” zniknie z katalogu tej kampanii.`:`„${esc(e.n)}” zniknie z katalogu <b>we wszystkich twoich kampaniach</b> (to pozycja wspólna). Postacie zachowają to, co już mają.`))S.del('cat/'+e.id)}});

/* ---------- Księga: katalog do czytania jak podręcznik ----------
   Ten sam katalog gry, ułożony w rozdziały (kategorie) i strony (rodziny), ze spisem treści i ilustracjami.
   Styl jak w PDF-ach grupy: biała kartka, pismo maszynowe, czerwone nagłówki rozdziałów. */
let ksQ='';
function ksBook(){const vis=catl.filter(e=>GM||!e.hid),q=ksQ.trim().toLowerCase();
 const l=vis.filter(e=>!q||[e.n,e.fam,e.eff,e.req,e.desc,e.cat].join(' ').toLowerCase().includes(q));
 const cats=new Map();for(const e of l){const c=e.cat||'Inne';if(!cats.has(c))cats.set(c,new Map());const f=e.fam||e.n;const m=cats.get(c);if(!m.has(f))m.set(f,[]);m.get(f).push(e)}
 const byT=(a,b)=>(a.t||0)-(b.t||0)||(a.n||'').localeCompare(b.n||'','pl');
 const out=[...cats].sort((a,b)=>a[0].localeCompare(b[0],'pl')).map(([c,m])=>[c,[...m].map(([f,it])=>[f,it.sort(byT)]).sort((a,b)=>(a[1][0].t||0)-(b[1][0].t||0)||a[0].localeCompare(b[0],'pl'))]);
 let pg=2;for(const [,fs] of out)for(const x of fs)x.pg=++pg;return out}
function ksLine(e){const w=e.w,ar=e.ar,bits=[`${(+e.price||0).toLocaleString('pl')}e$${e.unit?'/'+e.unit:''}`];
 if(e.where)bits.push(e.where);if(e.cp)bits.push(`${e.cp}p cbrps`);if(e.slots)bits.push(`zajmuje ${e.slots} gn.`);if(e.sl)bits.push(`${e.sl} gniazd na modyfikacje`);
 let t=bits.join(', ');
 if(w)t+=` – ${WK[w.k]||''}: obr. ${w.d}, kryt. ${w.c}${w.am?`, mod. panc. ${w.am>0?'+':''}${w.am}`:''}${w.k!=='melee'&&w.r?`, zasięg ${w.r}`:''}${w.rof?`, szybkostr. ${w.rof}`:''}${w.mag?`, mag. ${w.mag}`:''}`;
 if(ar)t+=` – pancerz: ${Object.entries(LOC).map(([k,n])=>`${n} ${+ar[k]||0}`).join(', ')}`;
 return t}
function renderKs(){if(!$('#t-ks'))return;
 const cs=catChars(),fv=$('#ksFor').value,fo='<option value="">— wybierz postać —</option>'+cs.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
 if($('#ksFor').innerHTML!==fo){$('#ksFor').innerHTML=fo;$('#ksFor').value=cs.some(c=>c.id===fv)?fv:($('#kFor').value||(!GM&&cs.find(mineC)?.id)||'')}
 const c=$('#ksFor').value?byId($('#ksFor').value):null,book=ksBook();
 if(!catl.length){$('#ksToc').innerHTML='';$('#ksP').innerHTML=`<div class="ksp"><p>${GM?'Katalog jest pusty – Księga powstaje z katalogu gry.':'MG nie przygotował jeszcze katalogu.'}</p></div>`;return}
 const dots=(n,p,cls)=>`<a href="#ks-${p}" data-ksg="${p}" class="${cls}"><span>${esc(n)}</span><i></i><b>${p}</b></a>`;
 $('#ksToc').innerHTML=`<div class="kst">SPIS TREŚCI</div>`+book.map(([cat,fs])=>dots(cat,fs[0].pg,'kstc')+fs.map(x=>dots(x[0],x.pg,'kstf')).join('')).join('')||'<p>Nic nie pasuje do wyszukiwania.</p>';
 let h='';
 for(const [cat,fs] of book){fs.forEach((x,i)=>{const [fam,it]=x,img=it.find(e=>e.img),desc=it.find(e=>e.desc)?.desc||'',req=[...new Set(it.map(e=>e.req).filter(Boolean))];
   h+=`<article class="ksp" id="ks-${x.pg}">${i===0?`<h2 class="ksc">${esc(cat.toUpperCase())}</h2>`:''}<h3>${esc(fam)}</h3>
   ${img?`<img class="ksi" src="${esc(upUrl(img.img,img.ix))}" alt="" loading="lazy">`:''}
   ${desc?`<p class="ksd">${esc(desc)}</p>`:''}${req.length===1?`<p>Wymaga: ${esc(req[0])}.</p>`:''}
   <p class="ksh">${it.length>1?'Dostępne typy:':'Parametry:'}</p>
   ${it.map(e=>`<div class="ksl ${e.hid?'khid':''}"><div><b>${esc(it.length>1&&e.n.startsWith(fam+' ')?e.n.slice(fam.length+1):e.n)}:</b> ${esc(ksLine(e))}${e.eff?` – ${esc(e.eff)}`:''}${req.length>1&&e.req?` <i>(wymaga: ${esc(e.req)})</i>`:''}${e.hid?' <i>[ukryte przed graczami]</i>':''}
     ${it.length>1&&e.desc&&e.desc!==desc?`<div class="ksd2">${esc(e.desc)}</div>`:''}</div>
     <span class="ksb"><button class="sm" data-kb="${esc(e.id)}" ${c?'':'disabled'} title="${c?'Kup dla: '+esc(c.name):'Wybierz postać u góry'}">kup</button><button class="sm" data-ka="${esc(e.id)}" ${c?'':'disabled'}>dodaj</button>${GM?`<button class="sm" data-ke="${esc(e.id)}">edytuj</button>`:''}</span></div>`).join('')}
   <div class="ksn">${x.pg}</div></article>`})}
 $('#ksP').innerHTML=h}
$('#ksQ').addEventListener('input',()=>{ksQ=$('#ksQ').value;renderKs()});
$('#ksFor').addEventListener('change',renderKs);
$('#ksToc').addEventListener('click',e=>{const a=e.target.closest('[data-ksg]');if(!a)return;e.preventDefault();$('#ks-'+a.dataset.ksg)?.scrollIntoView({behavior:'smooth',block:'start'})});
$('#ksP').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;const d=b.dataset,get=id=>catl.find(x=>x.id===id),c=$('#ksFor').value?byId($('#ksFor').value):null;
 if(d.kb)return addToChar(c,get(d.kb),true);if(d.ka)return addToChar(c,get(d.ka),false);if(d.ke)return editCat(get(d.ke))});
$('#ksPrint').onclick=()=>{document.body.classList.add('ksprint');window.print();setTimeout(()=>document.body.classList.remove('ksprint'),500)};

/* ---------- czas gry, dragi i leki ----------
   Zegar gry (MG przesuwa, runda walki = 3 s) liczy działanie dragów i leków zapisanych w karcie postaci (c.fx).
   Pozycja katalogu z polem fx: t – działanie (s), m – modyfikatory, dt/dm/ds – zjazd (czas, modyfikatory, stres na start),
   ad – sukcesy CUF, żeby się nie uzależnić, wm – objawy odstawienia na poziom uzależnienia, heal/hs – leczy obrażenia/stres,
   purge – przerywa dragi, nw – znosi głód, dep – po odstawieniu kara (immunosupresanty), ther – kuracja z testem dnia, g – wspólna grupa.
   Klucze modyfikatorów: cechy (Cialo, Refleks, Umysl, Psyche), nazwy umiejek, CUF, CYB (testy cyberpsychozy), TER (test terapii), INI (karta inicjatywy). */
let clock={s:8*3600};const RND=3;
const pad2=n=>String(n).padStart(2,'0');
const fmtClock=s=>{s=Math.max(0,s|0);return`dzień ${Math.floor(s/86400)+1}, ${pad2(Math.floor(s%86400/3600))}:${pad2(Math.floor(s%3600/60))}`};
const fmtDur=s=>{s=Math.max(0,Math.round(s));if(!s)return'0';if(s<60)return Math.max(1,Math.round(s/RND))+' rund';if(s<3600)return Math.round(s/60)+' min';
 if(s<86400){const h=Math.floor(s/3600),m=Math.round(s%3600/60);return h+' h'+(m?' '+m+' min':'')}const d=Math.floor(s/86400),h=Math.round(s%86400/3600);return d+' d'+(h?' '+h+' h':'')};
const durTxt=s=>!s?'':s%86400===0?s/86400+' d':s%3600===0?s/3600+' h':s%60===0?s/60+' min':Math.round(s/RND)+' rund';
const parseDur=t=>{t=(t||'').trim().toLowerCase().replace(',','.');if(!t)return 0;const m=t.match(/^([\d.]+)\s*(r|run|s|sek|m|min|h|godz|d|dn|dni|dzie|t|tydz)?/);if(!m)return 0;const v=+m[1]||0,u=m[2]||'h';
 return Math.round(v*(u[0]==='r'?RND:u[0]==='s'?1:u[0]==='m'?60:u[0]==='h'||u[0]==='g'?3600:u[0]==='d'?86400:604800))};
const MODL={CUF:'CUF',CYB:'testy cyberpsychozy',TER:'test terapii',INI:'inicjatywa'};
const MODK=(()=>{const o={};for(const[k,v]of Object.entries(ATTR)){o[k.toLowerCase()]=k;o[v.toLowerCase()]=k}Object.values(SK).flat().forEach(s=>o[s.toLowerCase()]=s);
 Object.assign(o,{cuf:'CUF',cyb:'CYB','testy cyberpsychozy':'CYB',cyberpsychoza:'CYB',ter:'TER','test terapii':'TER',terapia:'TER',ini:'INI',inicjatywa:'INI','karta inicjatywy':'INI'});return o})();
const modName=k=>ATTR[k]||MODL[k]||k;
const modTxt=m=>Object.entries(m||{}).filter(([,v])=>v).map(([k,v])=>k==='INI'?(v>0?'2 karty inicjatywy, lepsza':'2 karty inicjatywy, gorsza'):`${v>0?'+':'−'}${Math.abs(v)} ${modName(k)}`).join(', ');
const modEdit=m=>Object.entries(m||{}).filter(([,v])=>v).map(([k,v])=>`${modName(k)} ${v>0?'+':''}${v}`).join(', ');
const parseMods=t=>{const o={};for(const p of(t||'').split(/[,;\n]/)){const m=p.trim().match(/^(.+?)\s*([+\-−])\s*(\d)$/);if(!m)continue;const k=MODK[m[1].trim().toLowerCase()];if(k)o[k]=(m[2]==='+'?1:-1)*+m[3]}return o};
const fxKey=f=>f.k||f.n;
function fxMods(c){const o={};const add=(m,k=1)=>{for(const[a,v]of Object.entries(m||{}))o[a]=(o[a]||0)+v*k};const fx=c?.fx||[];
 for(const f of fx)add(f.ph==='down'?f.dm:f.m);
 const calm=fx.some(f=>f.ph==='main'&&f.nw);
 for(const a of c?.addict||[]){if(!(+a.lvl>0)||fx.some(f=>f.ph==='main'&&fxKey(f)===a.k)||calm&&!a.dep)continue;add(a.wm,a.dep||a.wf?1:+a.lvl)}
 for(const k of Object.keys(o))if(!o[k])delete o[k];return o}
const shiftLv=(l,n)=>{const ln=lvNorm(l)||'C',j=ALAD.indexOf(ln);let r=0;
 if(j>=0){let i=j+(n||0);if(i>7){r=i-7;i=7}if(i<0){r=i;i=0}return[ALAD[i],r]}
 let i=LV.indexOf(ln[0])+(n||0);if(i>3){r=i-3;i=3}if(i<0){r=i;i=0}return[LV[i]+ln.slice(1),r]};
function fxPool(c,a,s,mod=0){const m=fxMods(c);const[al,r]=shiftLv(c?.attr?.[a]||'C',(m[a]||0)+(cyberCM(c).attr[a]||0));return pool(al,s?(c?.skills?.[s]||''):'',mod+r+(s?m[s]||0:0))}
const fxSum=F=>F?[F.t?`działa ${fmtDur(F.t)}${modTxt(F.m)?': '+modTxt(F.m):''}`:'',F.heal?`leczy ${F.heal} obr.`:'',F.hs?`−${F.hs} stres`:'',F.purge?'przerywa działanie dragów i zjazdy, +1 stres':'',
 F.dt?`zjazd ${fmtDur(F.dt)}${modTxt(F.dm)?': '+modTxt(F.dm):''}${F.ds?`, +${F.ds} stres`:''}`:'',F.ad?`uzależnia (CUF${F.adm?` +${F.adm}`:''}, potrzeba ${F.ad} sukc.)${modTxt(F.wm)?' – głód: '+modTxt(F.wm)+(F.wf?'':' na poziom'):''}`:'',
 F.dep&&modTxt(F.wm)?`po odstawieniu: ${modTxt(F.wm)}`:'',F.nw?'znosi głód':'',F.ther?'kuracja: test CUF raz dziennie':''].filter(Boolean).join(' · '):'';
const advClock=ds=>GM&&GAME&&S.put(tp('table/clock'),{s:Math.max(0,(clock.s||0)+ds)});
function renderClock(){if(!$('#clk'))return;$('#clk').textContent='⏱ '+fmtClock(clock.s||0);tickFx();if($('#t-sheet')?.classList.contains('on'))renderSheet()}
$('#clkAdd').onchange=async e=>{const v=e.target.value;e.target.value='';if(!v)return;if(v!=='set')return advClock(+v);
 const r=await form('Czas gry',[['d','Dzień',String(Math.floor((clock.s||0)/86400)+1)],['h','Godzina (gg:mm)',`${pad2(Math.floor((clock.s||0)%86400/3600))}:${pad2(Math.floor((clock.s||0)%3600/60))}`]]);if(!r)return;
 const[h,m]=(r.h||'').split(':').map(Number);const s=(Math.max(1,+r.d||1)-1)*86400+((h||0)%24)*3600+((m||0)%60)*60;
 if(s<(clock.s||0)&&!await ask('Cofnąć czas?','Efekty, które już minęły, nie wrócą.'))return;S.put(tp('table/clock'),{s})};
// MG pilnuje końca działania i zjazdów (tylko jego klient, żeby wpisy się nie dublowały)
const fxDone=new Set();
function tickFx(){if(!GM||!GAME)return;const now=clock.s||0;
 for(const c0 of chars){if(c0.game!==GAME.id||!c0.fx?.some(f=>f.end<=now))continue;const c=clone(c0),msgs=[];let ch=false;
  c.fx=c.fx.flatMap(f=>{if(f.end>now)return[f];const key=c.id+'|'+f.id+'|'+f.ph+'|'+f.end;if(fxDone.has(key))return[f];fxDone.add(key);ch=true;let g=f;
   while(g&&g.end<=now){if(g.ph==='main'&&g.dt>0){msgs.push(`${g.n}: koniec działania – zjazd na ${fmtDur(g.dt)}${modTxt(g.dm)?' ('+modTxt(g.dm)+')':''}${g.ds?`, +${g.ds} stres`:''}${g.dn?'. '+g.dn:''}`);
     if(g.ds)c.stress=Math.min(maxS(c),(+c.stress||0)+g.ds);g={...g,ph:'down',end:g.end+g.dt}}
    else{msgs.push(`${g.n}: ${g.ph==='down'?'zjazd minął':'działanie minęło'}`);g=null}}return g?[g]:[]});
  if(!ch)continue;save(c);if(TEAM)log({who:c.name,kind:'info',label:'Dragi i leki',vals:[],x:0,s:0,f:0,note:msgs.join(' · ')});toast(c.name+': '+msgs.join(' · '))}}
async function takeDrug(cid,e,ix){const c0=byId(cid);if(!c0||!e)return;if(!editable(c0))return toast('To nie twoja postać.');const F=e.fx;
 if(!F){const n=clone(c0);if(ix!=null&&n.items?.[ix]){n.items[ix].q=(+n.items[ix].q||1)-1;if(n.items[ix].q<=0)n.items.splice(ix,1)}save(n);
  if(TEAM&&inTeam(c0))log({who:c0.name,kind:'info',label:'Zażywa: '+e.n,vals:[],x:0,s:0,f:0,note:(e.eff||'')+' (ta pozycja nie ma zapisanego działania – czas i skutki pilnuje MG)'});return}
 if(F.ad&&noTeam())return;const key=F.g||e.n,now=clock.s||0;
 const inBody=(c0.fx||[]).filter(f=>fxKey(f)===key).length,L=+(c0.addict||[]).find(a=>a.k===key&&!a.dep)?.lvl||0;const notes=[];let fail=false;
 if(inBody&&!await ask('Kolejna dawka?',`${esc(c0.name)} ma jeszcze ${esc(e.n)} w organizmie. Kolejna dawka tylko przedłuża działanie, wydłuża zjazd i grozi przedawkowaniem (test CUF z karą −${inBody}).`))return;
 if(F.ad){const r=await doRoll(`CUF – ${e.n}${L?` (uzależnienie ${L})`:''}${inBody?' – kolejna dawka':''}`,cufPool(c0,-L-inBody+(F.adm||0)));if(!r)return;fail=r.s<F.ad;
  notes.push(fail?`za mało sukcesów (${r.s}/${F.ad})`:`bez uzależnienia (${r.s}/${F.ad})`)}
 const c=clone(byId(cid));c.fx=c.fx||[];c.addict=c.addict||[];
 if(ix!=null&&c.items?.[ix]&&c.items[ix].ref===e.id){c.items[ix].q=(+c.items[ix].q||1)-1;if(c.items[ix].q<=0)c.items.splice(ix,1)}
 if(fail){let a=c.addict.find(a=>a.k===key&&!a.dep);if(!a)c.addict.push(a={k:key,n:e.n,lvl:0,wm:F.wm||{},wn:F.wn||'',...(F.wf?{wf:1}:{})});a.lvl++;notes.push(`uzależnienie: poziom ${a.lvl}`);
  if(inBody){const w=F.ad+inBody;c.dmg=Math.min(maxH(c),(+c.dmg||0)+w);notes.push(`PRZEDAWKOWANIE: ${w} obr.`)}}
 if(F.purge){const n=c.fx.length;c.fx=[];c.stress=Math.min(maxS(c),(+c.stress||0)+1);notes.push(n?`przerywa ${n} efekt(y), +1 stres`:'+1 stres')}
 if(F.heal){const h=Math.min(+c.dmg||0,F.heal);c.dmg=(+c.dmg||0)-h;notes.push(`leczy ${h} obr.`)}
 if(F.hs){const h=Math.min(+c.stress||0,F.hs);c.stress=(+c.stress||0)-h;notes.push(`−${h} stres`)}
 if(F.t){const old=c.fx.filter(f=>fxKey(f)===key);c.fx=c.fx.filter(f=>fxKey(f)!==key);
  c.fx.push({id:rid(),k:key,n:e.n,ref:e.id,ph:'main',st:now,end:now+F.t,m:F.m||{},note:F.note||'',dt:(F.dt||0)*(1+old.length),dm:F.dm||{},ds:F.ds||0,dn:F.dn||'',...(F.nw?{nw:1}:{}),...(F.ther?{ther:1}:{})});
  notes.push(`działa ${fmtDur(F.t)}${modTxt(F.m)?' ('+modTxt(F.m)+')':''}${F.note?' – '+F.note:''}`);if(F.dt)notes.push(`potem zjazd ${fmtDur(F.dt*(1+old.length))}${modTxt(F.dm)?' ('+modTxt(F.dm)+')':''}`)}
 if(F.dep){let a=c.addict.find(a=>a.k===key&&a.dep);if(!a)c.addict.push({k:key,n:F.g||e.n,lvl:1,dep:1,wm:F.wm||{},wn:F.wn||''})}
 save(c);const note=notes.join(' · ');toast(`${c.name}: ${e.n} – ${note}`);
 if(TEAM&&inTeam(c))log({who:c.name,kind:'info',label:'Zażywa: '+e.n,vals:[],x:0,s:0,f:0,note})}
async function therapyTest(cid,fid){const c0=byId(cid),f=c0?.fx?.find(x=>x.id===fid);if(!f||noTeam())return;const day=Math.floor((clock.s||0)/86400);
 if(f.last===day)return info('Już dziś','Test terapii robi się raz na dzień gry. MG przesuwa czas zegarem przy scenie.');const m=fxMods(c0);
 const r=await doRoll(`Terapia: ${f.n} (dzień ${day+1})`,cufPool(c0,(m.TER||0)+(m.CYB||0)));if(!r)return;const c=clone(byId(cid)),g=c.fx.find(x=>x.id===fid);if(g)g.last=day;
 if(!r.s){save(c);return toast('Bez postępu – spróbuj jutro.')}
 const opts=[['s','+1 do maks. stresu (odzyskany punkt)'],...(c.addict||[]).filter(a=>+a.lvl>0&&!a.dep).map(a=>['a|'+a.k,`−1 poziom uzależnienia: ${a.n} (${a.lvl})`]),['x','cecha albo fobia – poprawię ręcznie']];
 const o=await form('Udana terapia – co odzyskujesz?',[['w','Wybierz',opts[0][0],'select',opts]]);let note='sukces terapii';
 if(o?.w==='s'){c.stressMod=(+c.stressMod||0)+1;note+=': +1 maks. stresu'}else if(o?.w?.startsWith('a|')){const a=c.addict.find(a=>a.k===o.w.slice(2)&&!a.dep);if(a){a.lvl--;note+=`: uzależnienie od ${a.n} → ${a.lvl}`}}else note+=': cecha / fobia (ręcznie)';
 c.addict=(c.addict||[]).filter(a=>+a.lvl>0);save(c);log({who:c.name,kind:'info',label:'Terapia',vals:[],x:0,s:0,f:0,note})}
function fxCard(c){const now=clock.s||0,m=fxMods(c),fx=c.fx||[],ad=c.addict||[];const calm=fx.some(f=>f.ph==='main'&&f.nw);const ed=editable(c);
 return`<div class="card" style="grid-column:1/-1" ${fx.length||ad.length?'':'data-empty'}><h3>Dragi i leki <span class="mut">· ${esc(fmtClock(now))}</span></h3>
 ${Object.keys(m).length?`<p class="fxnow"><b>Teraz działa na rzuty:</b> ${esc(modTxt(m))} <span class="mut">(liczone automatycznie)</span></p>`:''}
 ${fx.length?`<table>${fx.map(f=>`<tr><td><b>${esc(f.n)}</b> <span class="chip ${f.ph==='down'?'bad':'ok'}">${f.ph==='down'?'zjazd':'działa'}</span> <span class="mut">jeszcze ${esc(fmtDur(f.end-now))}</span>
  <div class="mut">${esc(modTxt(f.ph==='down'?f.dm:f.m)||'bez modyfikatorów')}${(f.ph==='down'?f.dn:f.note)?' · '+esc(f.ph==='down'?f.dn:f.note):''}${f.ph==='main'&&f.dt?` · potem zjazd ${esc(fmtDur(f.dt))}`:''}</div></td>
  <td style="width:150px;text-align:right">${f.ther&&f.ph==='main'?`<button class="sm" data-fth="${esc(f.id)}" title="Test CUF z premią kuracji">test dnia</button>`:''}<button class="sm" data-fxx="${esc(f.id)}" title="Usuń efekt">×</button></td></tr>`).join('')}</table>`:'<p class="mut">Nic nie działa.</p>'}
 ${ad.length?`<h3 style="margin-top:10px">Uzależnienia i zależności</h3><table>${ad.map((a,i)=>{const on=fx.some(f=>f.ph==='main'&&fxKey(f)===a.k);return`<tr><td><b>${esc(a.n)}</b> ${a.dep?'<span class="chip">zależność</span>':`<span class="chip warn">poziom ${esc(a.lvl)}</span>`}
  <div class="mut">${on?'pod wpływem – głód nie działa':calm&&!a.dep?'kuracja odwykowa – głód nie działa':`bez dawki: ${esc(modTxt(Object.fromEntries(Object.entries(a.wm||{}).map(([k,v])=>[k,v*(a.dep||a.wf?1:+a.lvl||1)])))||'—')}`}${a.wn?' · '+esc(a.wn):''}${a.dep?'':' · CUF przy tym dragu −'+esc(a.lvl)}</div></td>
  <td style="width:150px;text-align:right">${a.dep?'':`<button class="sm" data-adl="${i}|1">+</button><button class="sm" data-adl="${i}|-1">−</button>`}<button class="sm" data-adx="${i}">×</button></td></tr>`}).join('')}</table>`:''}
 ${ed?`<div class="tools"><button class="sm" data-cat="drug">+ z katalogu</button></div><p class="mut">Zażywasz przyciskiem „zażyj” w Ekwipunku. Czas przesuwa MG (zegar przy scenie, runda walki to 3 s).</p>`:''}</div>`}
function fxClick(t,c){if(t.dataset.fth)return therapyTest(c.id,t.dataset.fth),true;
 if(t.dataset.fxx){c.fx=(c.fx||[]).filter(f=>f.id!==t.dataset.fxx);save(c);return true}
 if(t.dataset.adl){const[i,v]=t.dataset.adl.split('|').map(Number);const a=c.addict[i];a.lvl=Math.max(0,(+a.lvl||0)+v);c.addict=c.addict.filter(a=>a.dep||a.lvl>0);save(c);return true}
 if(t.dataset.adx){c.addict.splice(+t.dataset.adx,1);save(c);return true}
 if(t.dataset.take!==undefined){const it=c.items?.[+t.dataset.take];const e=it&&catl.find(x=>x.id===it.ref);takeDrug(c.id,e||{n:it?.n||'?',eff:it?.note||''},+t.dataset.take);return true}
 return false}

/* ---------- pliki MG, tła map, biblioteka map i handouty ----------
   MG wgrywa obrazki (serwer sprawdza typ i pokazuje plik tylko tym, którzy mają go widzieć).
   Handout: tytuł, tekst, obrazek; odbiorcy – wszyscy albo wybrani gracze; „pokaż na ekranie” otwiera go od razu u odbiorców. */
let files=[],handl=[],mapsLib=[];
const upUrl=(id,ext)=>id&&GAME?`/up/${encodeURIComponent(GAME.id)}/${encodeURIComponent(id)}.${ext||'png'}`:'';
const fileOf=id=>files.find(f=>f.id===id);
const fmtMB=n=>n<102400?Math.max(1,Math.round(n/1024))+' kB':(n/1048576).toLocaleString('pl',{maximumFractionDigits:1})+' MB';
async function prepImage(f){if(f.type==='image/gif'||f.size<=4*1048576)return f;
 try{const bm=await createImageBitmap(f),k=Math.min(1,4096/Math.max(bm.width,bm.height));const cv=document.createElement('canvas');cv.width=Math.round(bm.width*k);cv.height=Math.round(bm.height*k);
  cv.getContext('2d').drawImage(bm,0,0,cv.width,cv.height);const b=await new Promise(r=>cv.toBlob(r,'image/webp',.85));return b&&b.size<f.size?b:f}catch(e){return f}}
async function uploadImg(f){if(!f)return null;if(!/^image\/(png|jpeg|webp|gif)$/.test(f.type))return toast('Obsługiwane obrazki: PNG, JPG, WEBP, GIF.'),null;
 toast('Wysyłam obrazek…');const b=await prepImage(f);
 try{const r=await fetch(`/api/upload?game=${encodeURIComponent(GAME.id)}&name=${encodeURIComponent((f.name||'obrazek').slice(0,120))}`,{method:'POST',headers:{'Content-Type':b.type||f.type},body:b});
  const j=await r.json().catch(()=>({}));if(!r.ok){toast(j.error||'Nie udało się wysłać pliku.');return null}toast('Obrazek zapisany.');return j}catch(e){toast('Brak połączenia z serwerem.');return null}}
const fileOpts=sel=>'<option value="">— bez obrazka —</option>'+files.slice().sort((a,b)=>(b.t||0)-(a.t||0)).map(f=>`<option value="${esc(f.id)}" ${f.id===sel?'selected':''}>${esc(f.name)} (${fmtMB(f.size)})</option>`).join('');

// ---- tło i rozmiar mapy
const clampI=(v,lo,hi,d)=>Math.max(lo,Math.min(hi,Math.round(+v||d)));
function applyMapSize(){W=clampI(map.w,8,60,24);H=clampI(map.h,6,40,16)}
function resizeCells(s,ow,oh,nw,nh,pad='-'){let o='';for(let y=0;y<nh;y++)for(let x=0;x<nw;x++)o+=x<ow&&y<oh&&s.length===ow*oh?s[y*ow+x]:pad;return o}
async function mapDlg(){$('#dlgT').textContent='Mapa: tło i siatka';
 $('#dlgB').innerHTML=`<div class="wiz"><p class="mut">Wgraj własną mapę (PNG, JPG, WEBP, GIF do 10 MB) albo wybierz wcześniej wgraną. Ustaw liczbę pól tak, żeby siatka pasowała do kratek na obrazku. Gracze widzą tło tylko na mapie swojej drużyny.</p>
 <label>Nowy obrazek<input type="file" id="mdF" accept="image/png,image/jpeg,image/webp,image/gif"></label>
 <label>Albo wybierz z plików<select id="mdS">${fileOpts(map.bg)}</select></label>
 <div class="kgrid"><label>Kolumny (8–60)<input id="mdW" type="number" min="8" max="60" value="${W}"></label><label>Wiersze (6–40)<input id="mdH" type="number" min="6" max="40" value="${H}"></label>
 <label>Dopasowanie<select id="mdFit"><option value="fill" ${map.fit!=='contain'?'selected':''}>rozciągnij na całą siatkę</option><option value="contain" ${map.fit==='contain'?'selected':''}>zachowaj proporcje</option></select></label>
 <label>Metry na pole (linijka; 0 = nie pokazuj)<input id="mdM" type="number" min="0" max="1000" step="0.5" value="${+map.mpc||0}"></label>
 <label>Siatka<select id="mdG"><option value="1" ${map.grid!==0?'selected':''}>widoczna</option><option value="0" ${map.grid===0?'selected':''}>ukryta (tylko osłony)</option></select></label></div>
 <div class="tools"><button type="button" class="sm" id="mdA">dopasuj wiersze do proporcji obrazka</button></div><div id="mdP" class="mdprev"></div></div>`;
 const prev=()=>{const f=fileOf($('#mdS').value);$('#mdP').innerHTML=f?`<img src="${esc(upUrl(f.id,f.ext))}" alt="">`:''};prev();
 $('#mdS').onchange=prev;
 $('#mdF').onchange=async()=>{const j=await uploadImg($('#mdF').files[0]);if(!j)return;files=[...files.filter(f=>f.id!==j.id),{id:j.id,ext:j.ext,size:j.size,name:$('#mdF').files[0].name,t:Date.now()}];$('#mdS').innerHTML=fileOpts(j.id);prev()};
 $('#mdA').onclick=()=>{const im=$('#mdP img');if(!im?.naturalWidth)return toast('Najpierw wybierz obrazek.');$('#mdH').value=clampI(+$('#mdW').value*im.naturalHeight/im.naturalWidth,6,40,16)};
 dlg.returnValue='';dlg.showModal();dlg.onclose=()=>{if(dlg.returnValue!=='ok')return;const f=fileOf($('#mdS').value),nw=clampI($('#mdW').value,8,60,24),nh=clampI($('#mdH').value,6,40,16);
  const m={...map,cells:resizeCells(cells(),W,H,nw,nh),fogc:resizeCells(fogs(),W,H,nw,nh,'0'),mpc:Math.max(0,Math.min(1000,+$('#mdM').value||0)),w:nw,h:nh,fit:$('#mdFit').value,grid:+$('#mdG').value,bg:f?.id||'',bgx:f?.ext||''};S.put(tp('table/map'),m)}}
async function mapsDlg(){const r=await form('Biblioteka map MG',[['act','Co robisz?','save','select',[['save','zapisz obecną mapę jako projekt'],...mapsLib.map(x=>['load|'+x.id,`wczytaj: ${x.name}`]),...mapsLib.map(x=>['del|'+x.id,`usuń z biblioteki: ${x.name}`])]],['name','Nazwa (przy zapisie)',map.scene||'Mapa']]);
 if(!r||r==='del')return;const[a,id]=r.act.split('|');
 if(a==='save'){const{fit,grid,bg,bgx,scene,cov,mpc}=map;return S.put('maps/'+rid(),{name:(r.name||'Mapa').slice(0,80),cells:cells(),w:W,h:H,fit,grid,bg,bgx,scene,cov,mpc:mpc||0,t:Date.now()}).then(()=>toast('Zapisano w bibliotece map.'))}
 const x=mapsLib.find(m=>m.id===id);if(!x)return;
 if(a==='del'){if(await ask('Usunąć projekt mapy?',`„${esc(x.name)}” zniknie z biblioteki (obrazek zostaje w plikach).`))S.del('maps/'+id);return}
 if(await ask('Wczytać mapę?',`„${esc(x.name)}” zastąpi mapę drużyny (osłony, tło, rozmiar). Tokeny zostają.`)){const{id:_,t,name,...m}=x;S.put(tp('table/map'),{...m,scene:m.scene||name,fog:!!map.fog,fogc:''})}}
$('#mapBg').onclick=mapDlg;$('#mapLib').onclick=mapsDlg;

// ---- handouty
const seenKey=()=>'hseen-'+(GAME?.id||''),popKey=()=>'hpop-'+(GAME?.id||'');
const lsGet=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}},lsSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
let hEdit=null,hSig='',hz=70;const hwins=new Map(),hClosed=new Set();
const toTxt=h=>h.to==='all'?'wszyscy':(h.to||[]).map(u=>members.find(m=>m.id===u)?.login||'?').join(', ')||'nikt';
function renderHand(){if(!$('#t-hand'))return;const seen=new Set(lsGet(seenKey(),[]));
 const mine=handl.filter(h=>h.sent).sort((a,b)=>(b.t||0)-(a.t||0)),unread=GM?0:mine.filter(h=>!seen.has(h.id+'|'+h.t)).length;
 $('#tabs [data-t=hand] .lb').innerHTML=(GM?'Handouty':'Teczka')+(unread?` <span class="chip warn">${unread}</span>`:'');
 $('#hGm').classList.toggle('hide',!GM);
 if(GM){const used=files.reduce((n,f)=>n+(+f.size||0),0);
  $('#hFiles').innerHTML=files.length?files.slice().sort((a,b)=>(b.t||0)-(a.t||0)).map(f=>`<figure class="hfile"><img src="${esc(upUrl(f.id,f.ext))}" alt="" loading="lazy"><figcaption>${esc(f.name)}<br><span class="mut">${fmtMB(f.size)}</span></figcaption>
   <div class="tools"><button class="sm" data-fu="${esc(f.id)}" title="Nowy handout z tym obrazkiem">handout</button><button class="sm" data-fd="${esc(f.id)}">usuń</button></div></figure>`).join(''):'<p class="mut">Brak plików.</p>';
  $('#hUse').textContent=`${files.length} plików · ${fmtMB(used)}`;
  const sig=members.map(m=>m.id).join()+'|'+hEdit;if(sig!==hSig){hSig=sig;fillHandForm()}else if(document.activeElement!==$('#hImg')){const v=$('#hImg').value;$('#hImg').innerHTML=fileOpts(v)}}
 const q=($('#hQ').value||'').trim().toLowerCase(),only=$('#hF').value;$('#hFolder .n').textContent=unread?String(unread):'';$('#hFolder').classList.toggle('warn',!!unread);
 const list=(GM?handl.slice().sort((a,b)=>(b.t||0)-(a.t||0)):mine).filter(h=>(!q||[h.title,h.text,h.folder].join(' ').toLowerCase().includes(q))&&(only!=='new'||!seen.has(h.id+'|'+h.t))&&(only!=='draft'||!h.sent));
 const card=h=>{const nw=!GM&&!seen.has(h.id+'|'+h.t);return`<div class="hcard ${h.sent?'':'draft'}" data-hv="${esc(h.id)}" title="Otwórz w oknie">
  ${(h.tpl||'plain')==='plain'?(h.img?`<img src="${esc(upUrl(h.img,h.imgx))}" alt="" loading="lazy">`:`<div class="htxt">${esc((h.text||'').slice(0,220))}</div>`):`<div class="hmini"><div class="hmin">${hHtml(h)}</div></div>`}
  <div class="hmeta"><b>${esc(h.title)}</b>${(h.tpl||'plain')!=='plain'?` <span class="chip">${esc(Handouts.get(h.tpl).name.split(' (')[0])}</span>`:''}${nw?' <span class="chip warn">nowy</span>':''}<div class="mut">${new Date(h.t||0).toLocaleDateString('pl')}${GM?' · '+(h.sent?'dla: '+esc(toTxt(h)):'szkic – gracze nie widzą'):''}</div></div>
  ${GM?`<div class="tools"><button class="sm" data-hp="${esc(h.id)}" title="Otwiera handout od razu u odbiorców">pokaż na ekranie</button><button class="sm" data-hh="${esc(h.id)}" title="Zamyka okno u wszystkich">schowaj</button>
   <button class="sm" data-he="${esc(h.id)}">edytuj</button><button class="sm" data-hc="${esc(h.id)}">kopia</button><button class="sm" data-hs="${esc(h.id)}">${h.sent?'zabierz graczom':'wyślij'}</button><button class="sm" data-hd="${esc(h.id)}">usuń</button></div>`:''}</div>`};
 const fold={};for(const h of list)(fold[h.folder||'Ogólne']??=[]).push(h);
 const names=Object.keys(fold).sort((a,b)=>Math.max(...fold[b].map(h=>h.t||0))-Math.max(...fold[a].map(h=>h.t||0)));
 $('#hList').innerHTML=list.length?names.map(n=>{const nn=GM?0:fold[n].filter(h=>!seen.has(h.id+'|'+h.t)).length;
  return`<details class="hfold" ${hClosed.has(n)?'':'open'} data-fold="${esc(n)}"><summary>📁 ${esc(n)} <span class="mut">(${fold[n].length})</span>${nn?` <span class="chip warn">${nn} nowe</span>`:''}</summary><div class="hlist">${fold[n].map(card).join('')}</div></details>`}).join('')
  :`<p class="mut">${q||only?'Nic nie pasuje do filtra.':GM?'Brak handoutów. Napisz pierwszy powyżej.':'Teczka jest pusta – MG nie dał ci jeszcze żadnego handoutu.'}</p>`;
 $('#hFolds').innerHTML=[...new Set(handl.map(h=>h.folder).filter(Boolean))].map(f=>`<option value="${esc(f)}">`).join('');
 for(const[id,w]of hwins){const h=handl.find(x=>x.id===id);if(!h||!GM&&!h.sent)closeHand(id);else fillWin(w.el,h)}}
function fillHandForm(){hSig=members.map(m=>m.id).join()+'|'+hEdit;const h=hEdit?handl.find(x=>x.id===hEdit)||{}:{};$('#hTitle').value=hEdit?h.title||'':$('#hTitle').value;
 $('#hDir').value=hEdit?h.folder||'':$('#hDir').value;if(hEdit){$('#hTpl').value=h.tpl||'plain';hMetaForm(h.meta||{})}else if(!$('#hMeta').children.length)hMetaForm({});const pl=members.filter(m=>!m.gm),to=hEdit?h.to:($$('#hTo input:checked').map(i=>i.value)||[]);
 $('#hImg').innerHTML=fileOpts(hEdit?h.img:$('#hImg').value);
 $('#hTo').innerHTML=`<label class="ck"><input type="radio" name="hto" value="all" ${!hEdit||to==='all'?'checked':''}> wszyscy gracze</label><label class="ck"><input type="radio" name="hto" value="some" ${hEdit&&to!=='all'?'checked':''}> wybrani:</label>`+
  (pl.map(m=>`<label class="ck"><input type="checkbox" value="${esc(m.id)}" ${Array.isArray(to)&&to.includes(m.id)?'checked':''}> ${esc(m.login)}</label>`).join('')||'<span class="mut">brak graczy w grze</span>');
 if(hEdit)$('#hText').value=h.text||'';$('#hMode').textContent=hEdit?'Edycja handoutu':'Nowy handout';$('#hNew').classList.toggle('hide',!hEdit);hPrev()}
const hUrl=h=>h.img?upUrl(h.img,h.imgx||fileOf(h.img)?.ext):'';
const hHtml=h=>Handouts.render(h,hUrl(h));
function hMetaForm(meta){const t=Handouts.get($('#hTpl').value);$('#hMeta').innerHTML=t.fields.map(([k,l,ph])=>`<label>${esc(l)}<input data-hm="${k}" maxlength="300" placeholder="${esc(ph)}" value="${esc(meta?.[k]||'')}"></label>`).join('')}
function hPrev(){const d=readHandForm();$('#hPrev').innerHTML=d.text.trim()||d.img||d.title!=='Handout'?hHtml(d):'<p class="mut" style="padding:10px">Wpisz tekst albo wybierz obrazek.</p>'}
$('#hTpl').innerHTML=Handouts.list.map(t=>`<option value="${t.id}">${esc(t.name)}</option>`).join('');
$('#hTpl').onchange=()=>{const m=readHandForm().meta;hMetaForm(m);hPrev()};
$('#hForm').addEventListener('input',e=>{if(e.target.matches('#hTitle,#hText,[data-hm]'))hPrev()});
$('#hEx').onclick=async()=>{const ex=Handouts.example($('#hTpl').value);if(!ex)return;if(($('#hText').value.trim()||$('#hTitle').value.trim())&&!await ask('Wstawić przykład?','Tytuł, tekst i pola szablonu zostaną zastąpione przykładem.'))return;
 $('#hTitle').value=ex.title||'';$('#hText').value=ex.text||'';hMetaForm(ex.meta||{});hPrev()};
function readHandForm(){const all=$('#hTo input[name=hto]:checked')?.value!=='some';const to=all?'all':$$('#hTo input[type=checkbox]:checked').map(i=>i.value);
 return{title:$('#hTitle').value.trim()||'Handout',text:$('#hText').value,img:$('#hImg').value,folder:$('#hDir').value.trim(),to,tpl:$('#hTpl').value,meta:Object.fromEntries($$('#hMeta [data-hm]').map(i=>[i.dataset.hm,i.value.trim()]).filter(([,x])=>x))}}
function saveHand(sent,show){const d=readHandForm();if(!d.text.trim()&&!d.img)return info('Pusty handout','Dodaj tekst albo obrazek.');
 if(sent&&d.to!=='all'&&!d.to.length)return info('Brak odbiorców','Zaznacz graczy albo wybierz „wszyscy”.');
 const id=hEdit||rid();S.put('hand/'+id,{...d,sent,pop:show?Date.now():0});toast(sent?(show?'Handout wysłany i pokazany na ekranie.':'Handout wysłany.'):'Zapisano szkic.');
 hEdit=null;$('#hTitle').value='';$('#hText').value='';$('#hImg').value='';$$('#hMeta [data-hm]').forEach(i=>i.value='');fillHandForm()}
$('#hImg').onchange=hPrev;
$('#hUp').onchange=async()=>{const f=$('#hUp').files[0];const j=await uploadImg(f);$('#hUp').value='';if(!j)return;files=[...files.filter(x=>x.id!==j.id),{id:j.id,ext:j.ext,size:j.size,name:f.name,t:Date.now()}];$('#hImg').innerHTML=fileOpts(j.id);hPrev()};
$('#hText').addEventListener('paste',async e=>{const it=[...(e.clipboardData?.items||[])].find(i=>i.type.startsWith('image/'));if(!it)return;e.preventDefault();
 const j=await uploadImg(it.getAsFile());if(!j)return;files=[...files.filter(x=>x.id!==j.id),{id:j.id,ext:j.ext,size:j.size,name:'wklejony obrazek',t:Date.now()}];$('#hImg').innerHTML=fileOpts(j.id);hPrev()});
$('#hSend').onclick=()=>saveHand(true,false);$('#hShow').onclick=()=>saveHand(true,true);$('#hDraft').onclick=()=>saveHand(false,false);
$('#hNew').onclick=()=>{hEdit=null;$('#hTitle').value='';$('#hText').value='';$('#hImg').value='';$$('#hMeta [data-hm]').forEach(i=>i.value='');fillHandForm()};
$('#hTo').addEventListener('change',e=>{if(e.target.type==='checkbox'&&e.target.checked)$('#hTo input[value=some]').checked=true});
$('#t-hand').addEventListener('click',async e=>{const b=e.target.closest('button'),d=b?.dataset||{},get=id=>handl.find(h=>h.id===id);
 if(!b){const c=e.target.closest('[data-hv]');if(c)openHand(c.dataset.hv);return}
 if(d.hp){const h=get(d.hp);if(!h.sent&&!await ask('Wysłać?','To jest szkic – pokazanie go wyśle go do odbiorców.'))return;S.put('hand/'+h.id,{...h,sent:true,pop:Date.now()});return toast('Pokazuję na ekranach odbiorców.')}
 if(d.hh){const h=get(d.hh);S.put('hand/'+h.id,{...h,pop:0});return}
 if(d.he){hEdit=d.he;fillHandForm();$('#hTitle').focus();return}
 if(d.hc){const h=get(d.hc);hEdit=null;$('#hTitle').value=h.title;$('#hText').value=h.text||'';$('#hDir').value=h.folder||'';$('#hTpl').value=h.tpl||'plain';hMetaForm(h.meta||{});fillHandForm();$('#hImg').innerHTML=fileOpts(h.img);hPrev();$('#hTo input[value=some]').checked=true;$$('#hTo input[type=checkbox]').forEach(i=>i.checked=false);toast('Kopia w formularzu – wybierz innego gracza i wyślij.');return}
 if(d.hs){const h=get(d.hs);if(h.sent&&!await ask('Zabrać graczom?','Handout zniknie z teczek odbiorców i wróci do szkiców.'))return;S.put('hand/'+h.id,{...h,sent:!h.sent,pop:0});return}
 if(d.hd){if(await ask('Usunąć handout?','Zniknie także u graczy.'))S.del('hand/'+d.hd);return}
 if(d.fu){hEdit=null;fillHandForm();$('#hImg').innerHTML=fileOpts(d.fu);hPrev();$('#hTitle').focus();return}
 if(d.fd){const n=handl.filter(h=>h.img===d.fd).length+(map.bg===d.fd?1:0)+mapsLib.filter(m=>m.bg===d.fd).length;
  if(await ask('Usunąć plik?',n?`Plik jest używany (${n}×: handouty / mapy) – tam zniknie obrazek.`:'Plik zostanie usunięty z serwera.'))send({op:'fileDel',game:GAME.id,id:d.fd});return}});
// okna handoutów: pływające (można przesuwać, zmieniać rozmiar, otworzyć kilka) albo osobne okno przeglądarki
function fillWin(el,h){el.querySelector('.hwt').textContent=h.title;el.querySelector('.hwi').innerHTML=hHtml(h);el.querySelector('.hwx').classList.add('hide')}
function markSeen(h){if(GM)return;const s=new Set(lsGet(seenKey(),[]));if(s.has(h.id+'|'+h.t))return;s.add(h.id+'|'+h.t);lsSet(seenKey(),[...s].slice(-500));renderHand()}
function openHand(id,pop){const h=handl.find(x=>x.id===id);if(!h)return;let w=hwins.get(id);
 if(!w){const el=document.createElement('div');el.className='hwin';el.dataset.id=id;el.setAttribute('role','dialog');const n=hwins.size%6,vw=innerWidth,vh=innerHeight;
  const big=h.img||(h.tpl&&h.tpl!=='plain');const ww=Math.min(big?780:560,vw-16),hh=Math.min(big?720:Math.max(180,Math.min(460,90+Math.ceil((h.text||'').length/55+(h.text||'').split('\n').length)*26)),vh-16);
  el.style.cssText=`left:${Math.max(8,Math.min(vw-ww-8,(vw-ww)/2+n*30))}px;top:${Math.max(8,Math.min(vh-hh-8,50+n*30))}px;width:${ww}px;height:${hh}px`;
  el.innerHTML=`<div class="hwbar"><b class="hwt"></b><button class="sm" data-hwo title="Otwórz w osobnym oknie przeglądarki, np. na drugim monitorze">↗ osobne okno</button><button class="sm" data-hwx title="Zamknij (Esc)">×</button></div><div class="hwbody"><div class="hwi"></div><div class="hwx"></div></div>`;
  $('#hwins').appendChild(el);w={el};hwins.set(id,w)}
 w.pop=!!pop;fillWin(w.el,h);w.el.style.zIndex=++hz;w.el.classList.remove('flash');void w.el.offsetWidth;w.el.classList.add('flash');markSeen(h)}
function closeHand(id){const w=hwins.get(id);if(!w)return;w.el.remove();hwins.delete(id)}
function popOut(h){const w=window.open('','handout_'+h.id,'width=900,height=760');if(!w)return toast('Przeglądarka zablokowała okno – zezwól na wyskakujące okna dla tej strony.');
 w.document.open();w.document.write(`<!DOCTYPE html><html lang="pl"><head><meta charset="utf-8"><title>${esc(h.title)} – handout</title>${$$('link[rel=stylesheet]').map(l=>`<link rel="stylesheet" href="${esc(l.href)}">`).join('')}<style>body{margin:0;background:#05030b;color:#e8e6ff;font:16px/1.5 system-ui,sans-serif;padding:20px}.tp{max-width:900px;margin:0 auto}</style></head><body>${Handouts.render(h,location.origin+hUrl(h))}</body></html>`);
 w.document.close();w.focus()}
$('#hwins').addEventListener('pointerdown',e=>{const el=e.target.closest('.hwin');if(!el)return;el.style.zIndex=++hz;const bar=e.target.closest('.hwbar');if(!bar||e.target.closest('button'))return;
 e.preventDefault();const sx=e.clientX-el.offsetLeft,sy=e.clientY-el.offsetTop;bar.setPointerCapture(e.pointerId);
 const mv=ev=>{el.style.left=Math.max(-el.offsetWidth+80,Math.min(innerWidth-80,ev.clientX-sx))+'px';el.style.top=Math.max(0,Math.min(innerHeight-40,ev.clientY-sy))+'px'};
 const up=()=>{bar.removeEventListener('pointermove',mv);bar.removeEventListener('pointerup',up)};bar.addEventListener('pointermove',mv);bar.addEventListener('pointerup',up)});
$('#hwins').addEventListener('click',e=>{const el=e.target.closest('.hwin');if(!el)return;const id=el.dataset.id;
 if(e.target.closest('[data-hwx]'))return closeHand(id);if(e.target.closest('[data-hwo]')){const h=handl.find(x=>x.id===id);if(h)popOut(h);return}
 if(e.target.closest('.hwi .tp-fig img'))el.querySelector('.hwi').classList.toggle('zoom')});
document.addEventListener('keydown',e=>{if(e.key!=='Escape'||!hwins.size||dlg.open)return;let top=null;for(const[id,w]of hwins)if(!top||+w.el.style.zIndex>+top[1].el.style.zIndex)top=[id,w];closeHand(top[0])});
$('#hFolder').onclick=()=>tab('hand',1);$('#hQ').addEventListener('input',renderHand);$('#hF').onchange=renderHand;
$('#hList').addEventListener('toggle',e=>{const d=e.target.closest?.('[data-fold]');if(d){d.open?hClosed.delete(d.dataset.fold):hClosed.add(d.dataset.fold)}},true);
// „pokaż na ekranie”: każdy odbiorca otwiera handout raz dla danego pokazania
function popHand(){if(!GAME)return;const seen=lsGet(popKey(),{});let best=null;
 for(const h of handl){if(!h.sent||!h.pop)continue;if((seen[h.id]||0)>=h.pop)continue;if(!best||h.pop>best.pop)best=h}
 for(const h of handl)if(hwins.get(h.id)?.pop&&!h.pop&&!GM)closeHand(h.id);
 if(!best)return;seen[best.id]=best.pop;lsSet(popKey(),seen);if(GM)return;if(Date.now()-best.pop<15*60000){openHand(best.id,true)}}

/* ---------- testy specjalne ---------- */
const need=()=>{const c=byId($('#who').value);if(!c)info('Brak postaci','Wybierz postać w „Gram jako”, u góry strony.');return c};
$('#supR').onclick=()=>{const c=need();if(!c)return;const al=byId($('#ally').value);let ex=null;
 if(al&&al.id!==c.id){const ap=cufPool(al);const best=ap.dice.sort((a,b)=>SZ[b]-SZ[a])[0];if(best)ex={dice:[best],x:0}}
 doRoll('Przygwożdżenie – CUF'+(ex?' (+kość sojusznika)':''),cufPool(c),ex)};
$('#supF').onclick=()=>{const c=need();if(!c||noTeam())return;const n=clone(c);n.stress=Math.min(maxS(n),(n.stress||0)+1);n.cufPen=(n.cufPen||0)+1;save(n);
 log({label:'Przygwożdżony ogniem',vals:[],x:0,s:0,f:0,note:'Pada na ziemię, +1 stres, traci akcje w następnej turze, CUF −1 poziom.'})};
async function cyberTest(name){const c=need();if(!c)return;const p=+$('#cpP').value,m=+$('#cpM').value;
 const e=await doRoll('Cyberpsychoza'+(name?': '+name:''),cufPool(c,m+(fxMods(c).CYB||0)));if(!e)return;const miss=Math.max(0,p-e.s);
 const note=(miss?`Brakuje ${miss}: za każdy punkt −1 do cechy, −1 do stresu albo fobia.`:'Bez negatywnych skutków.')+(e.kp?' Fumbli więcej niż sukcesów: fobia/uzależnienie +1.':'');
 $('#cpOut').textContent=note;S.put(tp('log/')+e.id,{...e,note})}
$('#cpR').onclick=()=>cyberTest('');
$('#nR').onclick=async()=>{const c=need();if(!c||noTeam())return;const dp=parsePool($('#nD').value);if(!dp)return info('Zła pula obrony','Np. „B+1”.');
 try{const a=await rollPool(pool(c.attr.Umysl,'',+$('#nI').value)),dfn=await rollPool(dp);const win=a.s>dfn.s;
 await log({who:'Sprzęg celu',label:'Obrona sprzęgu ('+$('#nD').value.toUpperCase()+')',vals:dfn.vals,x:dfn.x,s:dfn.s,f:dfn.f,rt:dfn.rt});
 const e=await log({label:'Netrunning: przejęcie wszczepu',vals:a.vals,x:a.x,s:a.s,f:a.f,rt:a.rt,note:`Atak ${a.s} vs obrona ${dfn.s} – ${win?'wszczep przejęty (jeden zespół wyłączony)':'obrona wytrzymała'}.`});showLast(e)}catch(err){toast('Brak połączenia z serwerem.')}};
$('#tR').onclick=async()=>{const c=need();if(!c||noTeam())return;const i=+$('#tC').value,needS=TRADE[i][1];
 let r;try{r=await rollPool(pool(c.attr.Umysl,c.skills?.Wiedza||'',+$('#tB').value))}catch(err){return toast('Brak połączenia z serwerem.')}const net=r.s;const late=Math.max(0,needS-net);
 const e=await log({label:'Handel: '+TRADE[i][0],vals:r.vals,x:r.x,s:r.s,f:r.f,rt:r.rt,note:`Netto ${net} z ${needS} – dostępność: ${AVAIL[Math.min(late,AVAIL.length-1)]}.`});showLast(e)};
$('#oR').onclick=async()=>{const c=need();if(!c||noTeam())return;const op=parsePool($('#oP').value);if(!op)return info('Zła pula','Np. „CCC” albo „BBB+1”.');
 let me,th;try{me=await rollPool(trayPool());th=await rollPool(op)}catch(err){return toast('Brak połączenia z serwerem.')}const nm=$('#oN').value||'Przeciwnik';
 await log({who:nm,label:nm+' ('+$('#oP').value.toUpperCase()+')',vals:th.vals,x:th.x,s:th.s,f:th.f,rt:th.rt});
 const e=await log({label:'Obrona przed: '+nm,vals:me.vals,x:me.x,s:me.s,f:me.f,rt:me.rt,note:th.s>me.s?`${nm} wygrywa o ${th.s-me.s} (np. tyle ran).`:`${c.name} się opiera.`});showLast(e)};
$('#repU').onclick=()=>{const c=need();if(!c)return;if((c.repUsed||0)>=(c.rep||0))return $('#repO').textContent='Reputacja na tę sesję wyczerpana.';
 save({...clone(c),repUsed:(c.repUsed||0)+1});$('#rM').value=+$('#rM').value+1;$('#repO').textContent=`Dodano +1 do modyfikatora na tacce (${(c.repUsed||0)+1}/${c.rep}).`};
$('#repN').onclick=()=>chars.filter(c=>GAME&&c.game===GAME.id).forEach(c=>c.repUsed&&save({...clone(c),repUsed:0}));

/* ---------- okna ---------- */
const dlg=$('#dlg');
function ask(t,b){$('#dlgT').textContent=t;$('#dlgB').innerHTML=b;dlg.returnValue='';dlg.showModal();return new Promise(r=>dlg.onclose=()=>r(dlg.returnValue==='ok'))}
function info(t,b){$('#dlgT').textContent=t;$('#dlgB').textContent=b;dlg.returnValue='';dlg.showModal();dlg.onclose=null}
function form(t,f,delLabel){$('#dlgT').textContent=t;const pr=o=>Array.isArray(o)?o:[o,o];
 $('#dlgB').innerHTML=f.map(([k,l,v,ty,os])=>ty==='html'?`<div>${l?`<p class="mut">${esc(l)}</p>`:''}${v}</div>`:ty==='area'?`<label>${esc(l)}<textarea name="${k}">${esc(v)}</textarea></label>`
  :ty==='select'?`<label>${esc(l)}<select name="${k}">${os.map(o=>{const[a,b]=pr(o);return`<option value="${esc(a)}" ${a===v?'selected':''}>${esc(b)}</option>`}).join('')}</select></label>`
  :ty==='checks'?`<fieldset data-ck="${k}" style="border:1px solid var(--line);margin:8px 0"><legend class="mut">${esc(l)}</legend>${os.map(o=>{const[a,b]=pr(o);return`<label style="display:inline-flex;gap:6px;margin-right:12px;color:var(--ink)"><input type="checkbox" value="${esc(a)}" ${(v||[]).includes(a)?'checked':''} style="width:auto;min-height:0">${esc(b)}</label>`}).join('')}</fieldset>`
  :`<label>${esc(l)}<input name="${k}" value="${esc(v)}"></label>`).join('')+(delLabel?`<button value="del" style="margin-top:10px">${esc(delLabel)}</button>`:'');
 dlg.returnValue='';dlg.showModal();return new Promise(r=>dlg.onclose=()=>{const v=dlg.returnValue;if(v==='del')return r('del');if(v!=='ok')return r(null);const o={};
  f.forEach(([k,,,ty])=>{if(ty!=='html')o[k]=ty==='checks'?$$(`#dlgB [data-ck="${k}"] input:checked`).map(i=>i.value):$('#dlgB [name="'+k+'"]').value});r(o)})}

/* ---------- drużyny, świat, kronika ---------- */
function attachGlobal(){gunsub.forEach(f=>f&&f());gunsub=[
 S.col('chars',a=>{chars=a.map(c=>({...c,attr:{...blank().attr,...(c.attr||{})}})).sort((x,y)=>(x.name||'').localeCompare(y.name||''));renderChars();renderAssign();renderAdv();renderStash()}),
 S.col('stash',a=>{stashes=a;renderStash();if(chReady)renderChase()}),
 S.col('members',a=>{members=a;renderMembers();renderInv();renderAssign();renderNotes();renderHand();renderChat()}),
 S.col('groups',a=>{teams=a;if(TEAM&&!a.some(t=>t.id===TEAM)){pickTeam();attach()}renderTeams();renderAssign()}),
 S.col('world',a=>{world=a.sort((x,y)=>(x.title||'').localeCompare(y.title||''));renderWorld();renderAdv();renderCity()}),
 S.col('chron',a=>{chron=a;renderChron();renderCamp()},300),
 S.col('cat',a=>{catl=a;renderCat();renderKs()}),S.col('plot',a=>{plot=a;renderAdv()}),S.col('npcs',a=>{npcs=a;renderAdv()}),S.col('nprop',a=>{nprop=a;renderNprop()}),S.col('city',a=>{city=a;renderCity()}),S.col('pnotes',a=>{pnotes=a;renderNotes()}),
 S.col('hand',a=>{handl=a;renderHand();popHand()}),S.col('files',a=>{files=a;renderHand()}),S.col('maps',a=>{mapsLib=a.sort((x,y)=>(x.name||'').localeCompare(y.name||'','pl'))})]}
function setTeam(id){TEAM=id;bookEdit=null;bookPend=null;try{localStorage.setItem(lsKey(),id)}catch(e){}
 toks=[];logs=[];lastRoll=null;$('#push').disabled=true;$('#last').innerHTML='';attach();renderTeams();renderChars()}
$('#team').onchange=()=>setTeam($('#team').value);
function renderTeams(){const l=teamList();
 $('#team').innerHTML=l.map(t=>`<option value="${esc(t.id)}" ${t.id===TEAM?'selected':''}>${esc(t.name)}</option>`).join('')||'<option value="">— brak —</option>';
 $('#gameN').textContent=GAME?.name||'';$('#gName').value=document.activeElement===$('#gName')?$('#gName').value:(GAME?.name||'');
 const t=team(TEAM);$('#day').textContent=TEAM?'Dzień '+(t.day||'?'):'brak drużyny';$('#day').style.cssText=`border-color:${col(t.color)};color:${col(t.color)}`;
 document.documentElement.style.setProperty('--team',col(t.color));
 const ct=$('#cT').value;$('#cT').innerHTML='<option value="">wszystkie</option><option value="MG">Mistrz Gry</option>'+l.map(t=>`<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('');$('#cT').value=ct;
 renderWorld();renderChron();renderCamp();renderAdv()}
const visible=e=>GM||!(e?.vis||[]).length||e.vis.includes(TEAM);
$('#wK').innerHTML='<option value="">wszystkie</option>'+KINDS.map(k=>`<option>${k}</option>`).join('');
$('#wQ').oninput=$('#wK').onchange=()=>renderWorld();
function renderWorld(){const q=$('#wQ').value.toLowerCase(),k=$('#wK').value;
 const l=world.filter(e=>visible(e)&&(!k||e.kind===k)&&(!q||((e.title||'')+' '+(e.text||'')).toLowerCase().includes(q)));
 $('#wL').innerHTML=l.map(e=>`<article class="card went">
  <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span class="badge">${esc(e.kind)}</span>${e.status?`<span class="badge warn">${esc(e.status)}</span>`:''}</div>
  <h3 style="margin-top:8px;font-size:17px">${esc(e.title)}</h3>
  <p style="white-space:pre-wrap">${esc(e.text)}</p>
  <div class="mut">${(e.vis||[]).length?'Widzą: '+e.vis.map(x=>tchip(x)).join(' '):'Widzą wszystkie drużyny'}${e.lastTeam?' · ostatnio: '+tchip(e.lastTeam):''}</div>
  ${(e.hist||[]).length?`<details><summary>Historia zmian (${e.hist.length})</summary><ul>${e.hist.slice().reverse().map(h=>`<li>${tchip(h.team)} <span class="mut">${fmtT(h.t)}${h.day?' · dzień '+esc(h.day):''}</span><br>${esc(h.text)}</li>`).join('')}</ul></details>`:''}
  <div class="tools"><button class="sm" data-wp="${esc(e.id)}">Zgłoś zmianę</button>${GM?`<button class="sm" data-we="${esc(e.id)}">Edytuj</button>`:''}</div></article>`).join('')
  ||`<p class="mut">${world.length?'Nic nie pasuje do filtra.':'Świat jest jeszcze pusty. MG dodaje wpisy: lokacje, frakcje, NPC, wątki.'}</p>`}
function chronAdd(o){const t=Date.now(),id=t.toString(36)+rid();return S.put('chron/'+id,{t,uid:ME?.id,day:team(o.team).day||'',...o})}
async function editWorld(e){const tl=teamList();
 const r=await form(e?'Edytuj wpis świata':'Nowy wpis świata',[['title','Nazwa',e?.title||''],['kind','Rodzaj',e?.kind||KINDS[0],'select',KINDS],
  ['status','Stan (np. aktywna, zniszczona, pod kontrolą Glin)',e?.status||''],['text','Opis',e?.text||'','area'],
  ['vis','Widoczne tylko dla (nic nie zaznaczone = wszystkie)',e?.vis||[],'checks',tl.map(t=>[t.id,t.name])],
  ['by','Zmianę wywołała',e?.lastTeam||'MG','select',[['MG','Mistrz Gry'],...tl.map(t=>[t.id,t.name])]],
  ['why','Wpis do kroniki',e?'':'Nowy wpis w świecie']],e?'Usuń wpis':null);
 if(!r)return;
 if(r==='del'){if(await ask('Usunąć wpis?',`„${esc(e.title)}” zniknie ze świata. Kronika zostaje.`)){S.del('world/'+e.id);chronAdd({team:'MG',entry:e.id,title:e.title,text:'Wpis usunięty',status:'zatwierdzona',gm:true})}return}
 if(!r.title.trim())return info('Brak nazwy','Wpis świata musi mieć nazwę.');
 const id=e?.id||rid(),prev=e?(({id,...o})=>o)(e):{hist:[]},why=r.why.trim()||'Edycja MG';
 await S.put('world/'+id,{...prev,title:r.title,kind:r.kind,status:r.status,text:r.text,vis:r.vis,lastTeam:r.by,
  hist:[...(prev.hist||[]),{t:Date.now(),team:r.by,text:why,day:team(r.by).day||''}].slice(-60)});
 chronAdd({team:r.by,entry:id,title:r.title,text:why,status:'zatwierdzona',gm:true})}
async function propose(eid){if(noTeam())return;const opts=[['','— nowy element świata —'],...world.filter(visible).map(e=>[e.id,e.title])];
 const r=await form('Zgłoś zmianę w świecie ('+team(TEAM).name+')',[['entry','Czego dotyczy',eid||'','select',opts],['newTitle','Nazwa, jeśli to nowy element',''],['text','Co się zmieniło?','','area']]);
 if(!r||r==='del')return;if(!r.text.trim())return info('Pusto','Opisz, co się zmieniło.');
 const e=world.find(x=>x.id===r.entry);
 await chronAdd({team:TEAM,who:byId($('#who').value)?.name||'',entry:r.entry,title:e?e.title:(r.newTitle.trim()||'Nowy element'),text:r.text,status:'oczekuje'});
 info('Wysłane','Zgłoszenie czeka na decyzję MG w zakładce „Kronika zmian”.')}
$('#wAdd').onclick=()=>editWorld(null);$('#wProp').onclick=()=>propose('');
$('#wL').addEventListener('click',e=>{const t=e.target;if(t.dataset.wp)propose(t.dataset.wp);if(t.dataset.we)editWorld(world.find(w=>w.id===t.dataset.we))});
$('#cT').onchange=$('#cS').onchange=()=>renderChron();
function renderChron(){const ft=$('#cT').value,fs=$('#cS').value;
 const l=chron.filter(c=>(!ft||c.team===ft)&&(!fs||c.status===fs)&&(GM||c.team===TEAM||(c.status==='zatwierdzona'&&visible(world.find(w=>w.id===c.entry)))));
 $('#cL').innerHTML=l.map(c=>`<li><span>${tchip(c.team)}</span><div class="tx"><b>${esc(c.title)}</b> <span class="mut">${fmtT(c.t)}${c.day?' · dzień '+esc(c.day):''}${c.who?' · '+esc(c.who):''}</span><div style="white-space:pre-wrap">${esc(c.text)}</div>${c.reply?`<div class="mut">MG: ${esc(c.reply)}</div>`:''}</div>
  <span class="badge ${c.status==='oczekuje'?'warn':c.status==='zatwierdzona'?'on':''}">${esc(c.status)}</span>
  ${GM&&c.status==='oczekuje'?`<button class="sm pri" data-ok="${esc(c.id)}">Zatwierdź</button><button class="sm" data-no="${esc(c.id)}">Odrzuć</button>`:''}</li>`).join('')||'<li class="mut">Brak wpisów w kronice.</li>';
 const n=chron.filter(c=>c.status==='oczekuje').length;$('#pend').textContent=n+' do zatwierdzenia';$('#pend').classList.toggle('has',n>0)}
$('#pend').onclick=()=>{$('#cS').value='oczekuje';renderChron();tab('chron',1)};
$('#cL').addEventListener('click',async e=>{const t=e.target,c=chron.find(x=>x.id===(t.dataset.ok||t.dataset.no));if(!c||!GM)return;const{id,...o}=c;
 const r=await form(t.dataset.ok?'Zatwierdź zmianę':'Odrzuć zmianę',[['reply','Komentarz MG (opcjonalnie)','']]);if(!r||r==='del')return;
 if(t.dataset.no)return S.put('chron/'+id,{...o,status:'odrzucona',reply:r.reply});
 let eid=c.entry,w=world.find(x=>x.id===eid);if(!w){eid=rid();w={title:c.title,kind:'Wątek',status:'',text:c.text,vis:[],hist:[]}}
 const{id:_x,...wo}=w;
 await S.put('world/'+eid,{...wo,lastTeam:c.team,hist:[...(wo.hist||[]),{t:Date.now(),team:c.team,text:c.text,day:c.day||''}].slice(-60)});
 S.put('chron/'+id,{...o,entry:eid,status:'zatwierdzona',reply:r.reply})});
function renderCamp(){const l=teamList();const ae=document.activeElement;if(ae&&$('#campL').contains(ae)&&ae.tagName==='INPUT')return;
 $('#campL').innerHTML='<tr><th>Kolor</th><th>Nazwa</th><th>Dzień kampanii</th><th>Notatka MG</th><th>Zgłoszenia</th><th></th></tr>'+l.map(t=>{const n=chron.filter(c=>c.team===t.id&&c.status==='oczekuje').length,a=chron.filter(c=>c.team===t.id&&c.status==='zatwierdzona').length;
  const dis=GM?'':'disabled';return`<tr${t.id===TEAM?' style="box-shadow:inset 3px 0 0 var(--acc)"':''}><td><input type="color" data-tm="${esc(t.id)}|color" value="${col(t.color)}" style="width:54px;padding:2px" ${dis}></td>
  <td><input data-tm="${esc(t.id)}|name" value="${esc(t.name)}" ${dis}></td><td style="width:110px"><input data-tm="${esc(t.id)}|day" value="${esc(t.day)}" ${dis}></td>
  <td>${GM?`<input data-tm="${esc(t.id)}|note" value="${esc(t.note)}">`:''}</td><td class="mono">${n} czeka · ${a} przyjęte</td>
  <td style="white-space:nowrap"><button class="sm" data-go="${esc(t.id)}">${t.id===TEAM?'aktywna':'przełącz'}</button>${GM&&l.length>1?`<button class="sm" data-tx2="${esc(t.id)}">usuń</button>`:''}</td></tr>`}).join('')}
$('#campL').addEventListener('change',e=>{const k=e.target.dataset.tm;if(!k||!GM)return;const[id,f]=k.split('|');const t=team(id);const{id:_i,...o}=t;S.put('groups/'+id,{...o,[f]:e.target.value})});
$('#campL').addEventListener('click',async e=>{const t=e.target;if(t.dataset.go)setTeam(t.dataset.go);
 if(t.dataset.tx2&&await ask('Usunąć drużynę?',`„${esc(team(t.dataset.tx2).name)}” zniknie razem z mapą i dziennikiem. Postacie wrócą do graczy jako nieprzydzielone.`))S.del('groups/'+t.dataset.tx2)});
$('#tAdd').onclick=async()=>{const r=await form('Nowa drużyna',[['name','Nazwa','Drużyna '+(teamList().length+1)],['day','Dzień kampanii','1']]);
 if(r&&r!=='del'&&r.name.trim()){const id=rid();await S.put('groups/'+id,{name:r.name,day:r.day,color:COLORS[teamList().length%COLORS.length],note:'',created:Date.now()})}};

/* ---------- zakładki ---------- */
function tab(n,anim){if(anim&&!$('#t-'+n)?.classList.contains('on'))setTimeout(()=>FX.boot($('#t-'+n)));{const hn=({cat:'ks',chron:'world'})[n]||n;$$('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===hn))}$$('section.tab').forEach(s=>s.classList.toggle('on',s.id==='t-'+n))}
$$('#tabs button[data-t]').forEach(b=>b.onclick=()=>{tab(b.dataset.t,1);scrollTo({top:0});if(b.dataset.t==='city')requestAnimationFrame(renderCity);if(b.dataset.t==='scene')requestAnimationFrame(renderMap)});
/* przejścia między połączonymi widokami (Księga ↔ lista, Świat ↔ kronika) */
document.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(!b)return;const n=b.dataset.go;tab(n,1);scrollTo({top:0})});
/* panel kości: wysuwany z prawej, dostępny z każdego widoku */
function openTray(){$('#tray').classList.add('open');document.body.classList.add('trayopen')}
function closeTray(){$('#tray').classList.toggle('open',false);document.body.classList.toggle('trayopen',false)}
$('#trayB').onclick=()=>{openTray();setTimeout(()=>$('#rS').focus(),50)};$('#trayX').onclick=closeTray;
addEventListener('keydown',e=>{const typing=/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||'')||document.querySelector('dialog[open]');
 if(e.key==='Escape'&&$('#tray').classList.contains('open')&&!document.querySelector('dialog[open]'))closeTray();
 else if(!typing&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&(e.key==='r'||e.key==='R')&&!$('#game').classList.contains('hide')){e.preventDefault();$('#tray').classList.contains('open')?closeTray():openTray()}});
/* menu konta: zamyka się po kliknięciu obok */
document.addEventListener('click',e=>{const a=$('#acct');if(a.open&&!a.contains(e.target))a.open=false});
$('#toLobby').addEventListener('click',()=>{$('#acct').open=false});
/* ---------- mapa miasta ----------
   Tło (np. mapę z podręcznika) wgrywa MG – plik trafia tylko do graczy tej gry. Na nim: dzielnice (wielokąty),
   lokacje (pinezki) i znaczniki drużyn. Współrzędne względne 0–1. Gracz widzi znacznik swojej drużyny
   i tylko te dzielnice i lokacje, które MG mu pokazał (pilnuje serwer). */
var city=[];let cityMode='view',cZ=1,cX=0,cY=0,cSel=null,cDraft=null,cFitted=false,cDrag=null,cPan=null,cRaf=0,cQ='';
const CW=1000,cAr=()=>+city.find(x=>x.id==='cfg')?.ar||1.5,cH=()=>CW/cAr(),cCfg=()=>city.find(x=>x.id==='cfg')||{};
/* widoczność lokacji: all – wszystkie drużyny, disc – drużyny, które ją odkryły (vis), gm – tylko MG; unk – „❓ coś tu jest” dla gracza */
const cSee=d=>['all','disc','gm'].includes(d.see)?d.see:d.hid?'gm':(d.vis||[]).length?'disc':'all',cPP=()=>cCfg().pp!==false;
const cMine=x=>!GM&&!!x?.by&&teamList().some(t=>t.id===x.by);
const cUndisc=x=>cSee(x)==='disc'&&!(x.vis||[]).length;
const CDANGER=['spokojna','niespokojna','niebezpieczna','strefa wojny'],CDCOL=['#05d9e8','#f9f002','#ff8a2a','#ff2a6d'];
const CCOLORS=[['#05d9e8','błękit'],['#ff2a6d','róż neonu'],['#f9f002','żółć'],['#39ff88','zieleń'],['#b14cff','fiolet'],['#ff8a2a','pomarańcz'],['#e7f6ff','biel'],['#8f88b3','szarość']];
const CICONS=['📍','🍸','🏢','💊','🔫','🏥','🚓','⚠️','🏠','🛒','⚙️','💀','🔌','🚇','⚡','📜'];
function inPoly(x,y,pts){let o=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const[xi,yi]=pts[i],[xj,yj]=pts[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)o=!o}return o}
const polyArea=p=>Math.abs(p.reduce((s,[x,y],i)=>{const[a,b]=p[(i+1)%p.length];return s+x*b-a*y},0))/2;
const centroid=p=>{let a=0,x=0,y=0;p.forEach(([x0,y0],i)=>{const[x1,y1]=p[(i+1)%p.length],f=x0*y1-x1*y0;a+=f;x+=(x0+x1)*f;y+=(y0+y1)*f});return Math.abs(a)>1e-9?[x/(3*a),y/(3*a)]:[p.reduce((s,q)=>s+q[0],0)/p.length,p.reduce((s,q)=>s+q[1],0)/p.length]};
const cLp=z=>z.lp&&inPoly(z.lp[0],z.lp[1],z.pts)?z.lp:centroid(z.pts);
const zonesAt=(x,y)=>city.filter(z=>z.k==='zone'&&inPoly(x,y,z.pts)).sort((a,b)=>polyArea(a.pts)-polyArea(b.pts));
function cityApply(){const s=$('#cityS');s.style.width=CW+'px';s.style.height=cH()+'px';s.style.transform=`translate(${cX}px,${cY}px) scale(${cZ})`;cityTiles();cityOverlay()}
// kafelki pełnej rozdzielczości: pokazujemy tylko widoczne i tylko wtedy, gdy podgląd byłby już rozmyty
function cityTiles(){const cfg=cCfg(),T=cfg.tiles||[],box=$('#cityTl'),v=$('#cityV');if(!box)return;const key=T.map(t=>t.f).join();
 if(box.dataset.k!==key){box.dataset.k=key;box.innerHTML=T.map((t,i)=>`<img data-i="${i}" alt="" draggable="false" style="left:${t.x*100}%;top:${t.y*100}%;width:${t.w*100}%;height:${t.h*100}%;display:none">`).join('')}
 if(!T.length)return;const nw=$('#cityImg').naturalWidth||1000,need=CW*cZ*(devicePixelRatio||1)>nw*1.2,W=CW*cZ,Hh=cH()*cZ,m=.02;
 const x0=-cX/W-m,x1=(v.clientWidth-cX)/W+m,y0=-cY/Hh-m,y1=(v.clientHeight-cY)/Hh+m;
 box.querySelectorAll('img').forEach(im=>{const t=T[+im.dataset.i],on=need&&t.x<x1&&t.x+t.w>x0&&t.y<y1&&t.y+t.h>y0;if(on&&!im.getAttribute('src'))im.src=upUrl(t.f,t.e);im.style.display=on?'':'none'})}
function cityFit(){const v=$('#cityV');if(!v.clientWidth)return;cZ=Math.min(v.clientWidth/CW,v.clientHeight/cH());cX=(v.clientWidth-CW*cZ)/2;cY=(v.clientHeight-cH()*cZ)/2;cFitted=true;cityApply()}
function cityZoom(f,cx,cy){const v=$('#cityV');cx??=v.clientWidth/2;cy??=v.clientHeight/2;const nz=Math.max(.15,Math.min(12,cZ*f));cX=cx-(cx-cX)*nz/cZ;cY=cy-(cy-cY)*nz/cZ;cZ=nz;cityApply()}
function cityOverlay(){cancelAnimationFrame(cRaf);cRaf=requestAnimationFrame(cityDraw)}
function cityDraw(){const o=$('#cityO');if(!o)return;const H=cH(),s=1/cZ,P=(x,y)=>`${(x*CW).toFixed(1)},${(y*H).toFixed(1)}`;o.setAttribute('viewBox',`0 0 ${CW} ${H}`);
 const showZ=$('#cZones').checked,zones=city.filter(x=>x.k==='zone'),pins=city.filter(x=>x.k==='pin'&&!x.unk),ghosts=city.filter(x=>x.unk),tms=city.filter(x=>x.k==='team');
 const dim=x=>x.hid||(GM&&cUndisc(x));
 let h='';
 if(showZ){h+=zones.map(z=>{const sel=cSel===z.id;return`<g class="cz${sel?' sel':''}${dim(z)?' hidd':''}" data-cs="${esc(z.id)}"><polygon points="${z.pts.map(p=>P(...p)).join(' ')}" style="fill:${z.color}${sel?'44':'22'};stroke:${z.color};stroke-width:${(sel?3:1.6)*s}"/></g>`}).join('');
  // podpis: najwyżej 13 px na ekranie, ale nie szerszy niż dzielnica; za małe chowamy (pojawią się po przybliżeniu)
  h+='<g class="czl">'+zones.map(z=>{const[cx,cy]=cLp(z),fs=Math.min(13*s,Math.sqrt(polyArea(z.pts)*CW*H)*1.6/Math.max(4,(z.name||'').length));return fs*cZ>=8?`<text x="${cx*CW}" y="${cy*H}" style="font-size:${fs}px;stroke-width:${fs/3.2}px">${esc(z.name)}</text>`:''}).join('')+'</g>'}
 if(GM&&cSel&&cityMode==='view'){const z=zones.find(x=>x.id===cSel);if(z&&showZ)h+=z.pts.map((p,i)=>`<circle class="cv" data-cv="${i}" cx="${p[0]*CW}" cy="${p[1]*H}" r="${6*s}" style="stroke-width:${2*s}"/>`).join('')}
 if(cDraft?.length)h+=`<polyline class="cdraft" points="${cDraft.map(p=>P(...p)).join(' ')}" style="stroke-width:${2*s}"/>`+cDraft.map((p,i)=>`<circle class="cv${i?'':' first'}" cx="${p[0]*CW}" cy="${p[1]*H}" r="${(i?5:8)*s}" style="stroke-width:${2*s}"/>`).join('');
 h+=ghosts.map(p=>`<g class="cp cg${cSel===p.id?' sel':''}" data-cs="${esc(p.id)}" transform="translate(${p.x*CW},${p.y*H}) scale(${s})"><circle r="11"/><text class="ci" y="5">❓</text></g>`).join('');
 h+=pins.filter(p=>!p.icon).map(p=>`<g class="ch${cSel===p.id?' sel':''}${dim(p)?' hidd':''}" data-cs="${esc(p.id)}" transform="translate(${p.x*CW},${p.y*H})"><circle r="${Math.max(5.5,9*s)}" style="stroke-width:${3*s}"/><text class="cl" x="${Math.max(7,11*s)}" y="${4*s}" style="font-size:${12*s}px;stroke-width:${4*s}px">${esc((p.code?p.code+' ':'')+p.name)}</text></g>`).join('');
 h+=pins.filter(p=>p.icon).map(p=>`<g class="cp${cSel===p.id?' sel':''}${dim(p)?' hidd':''}${p.by?' cby':''}" data-cs="${esc(p.id)}" transform="translate(${p.x*CW},${p.y*H}) scale(${s})"><circle r="11" style="fill:#07040fdd;stroke:${p.color}"/><text class="ci" y="5">${esc(p.icon||'📍')}</text><text class="cl" x="15" y="5">${esc(p.name)}</text></g>`).join('');
 h+=tms.map(m=>{const t=team(m.team);return`<g class="ct${m.team===TEAM?' mine':''}${cSel===m.id?' sel':''}" data-cs="${esc(m.id)}" transform="translate(${m.x*CW},${m.y*H}) scale(${s})" style="--c:${col(t.color)}"><circle class="pulse" r="14"/><circle r="9"/><text x="0" y="-18">${esc(m.team===TEAM&&!GM?'Tu jesteście':t.name)}</text></g>`}).join('');
 o.innerHTML=h}
function renderCity(){if(!$('#t-city'))return;const cfg=cCfg(),url=cfg.bg?upUrl(cfg.bg,cfg.bgx):'';
 const im=$('#cityImg');if(im.dataset.u!==url){im.dataset.u=url;if(url)im.src=url;else im.removeAttribute('src')}im.classList.toggle('hide',!url);
 $('#cityE').classList.toggle('hide',!!url||city.some(x=>x.k));$('#cityE').innerHTML=GM?'<b>Wgraj mapę miasta</b> przyciskiem „🖼 mapa miasta”, np. stronę z mapą z waszego podręcznika. Obrazek trafi tylko do graczy tej gry.':'MG nie wgrał jeszcze mapy miasta.';
 $('#cityT').textContent=cfg.name||'Mapa miasta';
 // gdzie jesteśmy
 const tl=GM?city.filter(x=>x.k==='team'):city.filter(x=>x.k==='team'&&x.team===TEAM);
 $('#cityWhere').innerHTML=tl.length?tl.map(m=>{const zs=zonesAt(m.x,m.y);return`<span class="cw" style="--c:${col(team(m.team).color)}"><b>${esc(GM?team(m.team).name:'Jesteście')}:</b> ${zs.length?zs.map(z=>esc(z.name)).join(' · '):'poza oznaczonymi dzielnicami'}${m.note?` <span class="mut">– ${esc(m.note)}</span>`:''}</span>`}).join(''):`<span class="mut">${GM?'Żadna drużyna nie ma jeszcze znacznika – użyj „🚩 drużyna”.':'MG nie zaznaczył jeszcze, gdzie jest wasza drużyna.'}</span>`;
 if(GM){const v=$('#cTeam').value;$('#cTeam').innerHTML=teamList().map(t=>`<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('');if(teamList().some(t=>t.id===v))$('#cTeam').value=v;else if(TEAM)$('#cTeam').value=TEAM}
 $$('[data-cm]').forEach(b=>b.classList.toggle('on',b.dataset.cm===cityMode));
 $('#cAddP').classList.toggle('hide',GM||!cPP()||!TEAM);$('#cAddP').classList.toggle('on',!GM&&cityMode==='pin');
 $('#cHint').textContent={view:'Przeciągnij, żeby przesunąć; kółko myszy – przybliżenie. Kliknij dzielnicę lub lokację. Wybraną dzielnicę zmieniasz, przeciągając jej punkty.',pin:'Kliknij miejsce nowej lokacji.',zone:'Klikaj kolejne rogi dzielnicy. Kliknij pierwszy punkt albo Enter, żeby zamknąć; Esc anuluje.',team:'Kliknij, gdzie jest wybrana drużyna.'}[cityMode];
 cityPanel();if($('#t-city').classList.contains('on')&&!cFitted)cityFit();else cityApply()}
const cLabel=x=>(x.code?x.code+' ':'')+(x.name||'');
function cityPanel(){const x=city.find(c=>c.id===cSel),box=$('#cityP');
 const legend=()=>{const q=cQ.trim().toLowerCase(),hit=c=>!q||(cLabel(c)+' '+(c.desc||'')+' '+(c.faction||'')).toLowerCase().includes(q);
  const zs=city.filter(c=>c.k==='zone').sort((a,b)=>(a.name||'').localeCompare(b.name||'')),ps=city.filter(c=>c.k==='pin'&&!c.unk&&hit(c));
  const groups=new Map();for(const p of ps){const z=zonesAt(p.x,p.y)[0],k=z?z.name:'';if(!groups.has(k))groups.set(k,[]);groups.get(k).push(p)}
  const row=p=>`<div class="cli${p.hid?' hid':''}" data-cs="${esc(p.id)}">${cBadge(p)}${p.icon?esc(p.icon)+' ':''}${p.code?`<small>${esc(p.code)}</small> `:''}${esc(p.name)}${(p.log||[]).length?` <small>· ${p.log.length} wpis.</small>`:''}</div>`;
  const byCode=(a,b)=>(a.code||'').localeCompare(b.code||'',undefined,{numeric:true})||(a.name||'').localeCompare(b.name||'');
  return`<input class="csq" id="cQ" placeholder="szukaj lokacji, dzielnicy…" value="${esc(cQ)}">
  ${q?'':`<h3>Dzielnice</h3>${zs.map(z=>`<div class="cli${z.hid?' hid':''}" data-cs="${esc(z.id)}"><i style="background:${z.color}"></i>${cBadge(z)}${esc(z.name)}${z.danger?` <span style="color:${CDCOL[z.danger]}">· ${CDANGER[z.danger]}</span>`:''}</div>`).join('')||'<p class="mut">Brak.</p>'}`}
  ${q?zs.filter(hit).map(z=>`<div class="cli" data-cs="${esc(z.id)}"><i style="background:${z.color}"></i>${esc(z.name)}</div>`).join(''):''}
  <h3>Lokacje${ps.length?` <small class="mut">(${ps.length})</small>`:''}</h3>${[...groups.entries()].sort((a,b)=>(a[0]||'~').localeCompare(b[0]||'~')).map(([k,l])=>`<div class="cgrp">${esc(k||'poza dzielnicami')}</div>${l.sort(byCode).map(row).join('')}`).join('')||'<p class="mut">Brak.</p>'}`};
 if(!x){const f=document.activeElement?.id==='cQ',pos=f?document.activeElement.selectionStart:0;box.innerHTML=legend();if(f){const i=$('#cQ');i.focus();i.setSelectionRange(pos,pos)}return}
 if(x.unk){const zs=zonesAt(x.x,x.y);box.innerHTML=`<button class="sm" data-cback style="float:right">× lista</button><h3>❓ Nieodkryta lokacja</h3>${zs.length?`<p class="mut">${zs.map(z=>esc(z.name)).join(' · ')}</p>`:''}<p>Coś już tu jest, ale wasza drużyna jeszcze tego nie odkryła – inna drużyna albo MG ma tu swoją lokację. Zapytajcie MG albo sprawdźcie to w grze.</p>`;return}
 const w=x.world&&world.find(e=>e.id===x.world),see=cSee(x),tl=teamList();
 let vis='';
 if(GM&&x.k!=='team'){vis=see==='gm'?'<p class="mut">🔒 Ukryte – widzi tylko MG.</p>':see==='all'?'<p class="mut">Widzą wszystkie drużyny.</p>':`<p class="mut">${(x.vis||[]).length?'Odkryły: '+x.vis.map(t=>esc(team(t).name)).join(', '):'🌫 Jeszcze żadna drużyna jej nie odkryła.'}</p>`;
  if(see!=='all'&&tl.length)vis+=`<div class="cdisc"><small class="mut">Odkryte przez:</small> ${tl.map(t=>{const on=see==='disc'&&(x.vis||[]).includes(t.id);return`<button class="sm${on?' on':''}" data-cdisc="${esc(t.id)}" title="${on?'Schowaj przed tą drużyną':'Ta drużyna odkryła lokację'}">${on?'✔':'＋'} ${esc(t.name)}</button>`}).join(' ')}</div>`;
  if((x.kn||[]).length)vis+=`<p class="mut">❓ Wiedzą, że coś tu jest: ${x.kn.map(t=>esc(team(t).name)).join(', ')}</p>`;
  if(x.by)vis+=`<p class="mut">Dodała drużyna ${esc(team(x.by).name)}${x.byn?` (${esc(x.byn)})`:''}.</p>`}
 else if(x.by&&cMine(x))vis=`<p class="mut">Lokację dodała wasza drużyna${x.byn?` (${esc(x.byn)})`:''}. ${see==='all'?'MG pokazał ją wszystkim drużynom.':(x.vis||[]).length>1?'Widzą ją też inne drużyny, które ją odkryły.':'Widzicie ją tylko wy i MG.'}</p>`;
 let h=`<button class="sm" data-cback style="float:right">× lista</button>`;
 if(x.k==='team'){const zs=zonesAt(x.x,x.y);h+=`<h3>${esc(team(x.team).name)}</h3><p>${zs.length?'W dzielnicy: <b>'+zs.map(z=>esc(z.name)).join(' · ')+'</b>':'Poza oznaczonymi dzielnicami.'}</p>${x.note?`<p>${esc(x.note)}</p>`:''}`}
 else{h+=`<h3>${x.k==='pin'&&x.icon?esc(x.icon)+' ':''}${esc(cLabel(x))}</h3>`;
  if(x.k==='zone')h+=`<p>${x.faction?`Kontroluje: <b>${esc(x.faction)}</b><br>`:''}Stan: <b style="color:${CDCOL[x.danger||0]}">${CDANGER[x.danger||0]}</b></p>`;
  if(x.k==='pin'){const zs=zonesAt(x.x,x.y);if(zs.length)h+=`<p class="mut">${zs.map(z=>esc(z.name)).join(' · ')}</p>`}
  if(x.desc)h+=`<p style="white-space:pre-wrap">${esc(x.desc)}</p>`;
  if(x.url)h+=`<p><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">🔗 ${esc(x.url.replace(/^https?:\/\//,'').slice(0,60))}</a></p>`;
  if(w)h+=`<div class="cwl"><b>Ze Świata: ${esc(w.title)}</b>${w.status?` <span class="mut">(${esc(w.status)})</span>`:''}<p style="white-space:pre-wrap">${esc((w.text||'').slice(0,600))}</p></div>`;
  const log=(x.log||[]).map((e,i)=>[e,i]).reverse();
  if(log.length||GM)h+=`<h3>Kronika</h3>${log.map(([e,i])=>`<div class="clog">${GM?`<button class="sm" data-clx="${i}" title="Usuń wpis">×</button>`:''}${e.d?`<b>${esc(e.d)}</b>`:''}<p>${esc(e.text)}</p></div>`).join('')||'<p class="mut">Nic tu się jeszcze nie wydarzyło.</p>'}`;
  h+=vis}
 if(GM)h+=`<div class="tools">${x.k!=='team'?'<button class="sm" data-clog>+ wpis do kroniki</button>':''}<button class="sm" data-ced>Edytuj</button>${x.k!=='team'?`<button class="sm" data-chid>${x.hid?'👁 pokaż graczom':'🔒 ukryj'}</button>`:''}<button class="sm" data-cdl>Usuń</button></div>`;
 else if(cMine(x))h+=`<div class="tools"><button class="sm" data-ced>Edytuj</button>${see==='disc'&&(x.vis||[]).every(t=>t===x.by)?'<button class="sm" data-cdl>Usuń</button>':''}</div>`;
 box.innerHTML=h}
const cBadge=x=>{if(!GM)return'';const s=cSee(x);return s==='gm'?'🔒 ':s==='disc'?(x.vis||[]).length?'👥 ':'🌫 ':''};
const wOpts=()=>[['','— brak —'],...world.map(e=>[e.id,e.title])];
async function cityEdit(x,pos){const tl=teamList(),isZ=(x?.k||pos.k)==='zone',isP=(x?.k||pos.k)==='pin';
 if(!GM)return cityEditP(x,pos);
 if((x?.k||pos.k)==='team'){const r=await form(`Znacznik: ${team(x.team).name}`,[['note','Notatka (np. „w kryjówce pod mostem”)',x.note||'']],'Usuń znacznik');if(!r)return;if(r==='del')return S.del('city/'+x.id);return S.put('city/'+x.id,{...x,note:r.note})}
 const f=[['name','Nazwa',x?.name||''],...(isP?[['code','Kod na mapie (np. A7)',x?.code||''],['icon','Ikona',x?.icon??'📍','select',[...CICONS.map(i=>[i,i]),['','• punkt bez ikony (np. na nadrukowanym znaczniku)']]]]:[]),['color','Kolor',x?.color||(isZ?'#05d9e8':'#f9f002'),'select',CCOLORS],
  ...(isZ?[['faction','Kto kontroluje (gang, korporacja…)',x?.faction||''],['danger','Stan dzielnicy',String(x?.danger||0),'select',CDANGER.map((d,i)=>[String(i),d])]]:[]),
  ['desc','Opis',x?.desc||'','area'],['url','Link (np. do notatek, muzyki, obrazka)',x?.url||''],['world','Powiąż z wpisem Świata',x?.world||'','select',wOpts()],
  ['see','Kto widzi',x?cSee(x):'all','select',[['all','wszystkie drużyny'],['disc','tylko drużyny, które ją odkryły (zaznaczone poniżej)'],['gm','🔒 tylko MG']]],
  ['vis','Odkryły (przy „tylko drużyny, które ją odkryły”; nic nie zaznaczone = jeszcze nikt)',x?.vis||[],'checks',tl.map(t=>[t.id,t.name])],
  ...(isP?[['kn','Wiedzą, że coś tu jest – widzą ❓ zamiast lokacji',x?.kn||[],'checks',tl.map(t=>[t.id,t.name])]]:[])];
 const r=await form(x?(isZ?'Edytuj dzielnicę':'Edytuj lokację'):(isZ?'Nowa dzielnica':'Nowa lokacja'),f,x?(isZ?'Usuń dzielnicę':'Usuń lokację'):null);
 if(!r)return false;if(r==='del'){if(await ask('Usunąć?',`„${esc(x.name)}” zniknie z mapy.`)){S.del('city/'+x.id);cSel=null}return}
 if(!r.name.trim())return info('Brak nazwy','Podaj nazwę.'),false;
 if(r.url&&!/^https?:\/\/\S+$/.test(r.url.trim()))return info('Zły link','Link musi zaczynać się od http:// albo https://.'),false;
 const id=x?.id||rid();await S.put('city/'+id,{...(x||pos),...r,name:r.name.trim(),url:(r.url||'').trim(),hid:r.see==='gm',kn:r.kn||x?.kn||[],danger:+r.danger||0});cSel=id;renderCity();return true}
/* gracz: lokacja jego drużyny – widzi ją drużyna i MG; serwer sprawdza, czy w tym miejscu nie ma już nieodkrytej lokacji */
async function cityEditP(x,pos){if(x&&!cMine(x))return false;
 const r=await form(x?'Edytuj lokację drużyny':'Nowa lokacja drużyny',[['name','Nazwa',x?.name||''],['icon','Ikona',x?.icon??'📍','select',CICONS.map(i=>[i,i])],['color','Kolor',x?.color||'#f9f002','select',CCOLORS],
  ['desc','Opis (co to za miejsce, kto tu bywa)',x?.desc||'','area'],['url','Link (opcjonalnie)',x?.url||'']],x&&cSee(x)==='disc'&&(x.vis||[]).every(t=>t===x.by)?'Usuń lokację':null);
 if(!r)return false;if(r==='del'){if(await ask('Usunąć?',`„${esc(x.name)}” zniknie z mapy.`)){S.del('city/'+x.id);cSel=null;renderCity()}return false}
 if(!r.name.trim())return info('Brak nazwy','Podaj nazwę.'),false;
 if(r.url&&!/^https?:\/\/\S+$/.test(r.url.trim()))return info('Zły link','Link musi zaczynać się od http:// albo https://.'),false;
 const id=x?.id||rid();await S.put('city/'+id,{...(x||{k:'pin',x:pos.x,y:pos.y,see:'disc',vis:[TEAM],by:TEAM,byn:ME?.login||''}),name:r.name.trim(),icon:r.icon,color:r.color,desc:r.desc,url:(r.url||'').trim(),k:'pin'});cSel=id;renderCity();return true}
/* zasady mapy: lokacje graczy i ❓ */
async function cityRules(){const c=cCfg();
 const r=await form('Zasady mapy miasta',[['pp','Gracze mogą dodawać lokacje swojej drużyny',c.pp===false?'0':'1','select',[['1','tak'],['0','nie']]],
  ['ghost','Kiedy drużyna widzi ❓ w miejscu lokacji, której jeszcze nie odkryła',c.ghost||'hit','select',[['hit','gdy chce postawić swoją lokację w tym samym miejscu'],['all','zawsze – każda nieodkryta lokacja (poza „tylko MG”) to ❓ na mapie'],['off','nigdy – lokacje graczy mogą się nakładać']]],
  ['rad','Co znaczy „to samo miejsce” – promień w % szerokości mapy (np. 1,5)',String(c.rad||1.5)]]);
 if(!r||r==='del')return;S.put('city/cfg',{...c,pp:r.pp==='1',ghost:r.ghost,rad:+String(r.rad).replace(',','.')||1.5});toast('Zapisano zasady mapy.')}
/* kopiowanie mapy z innej kampanii prowadzonej przez tego samego MG */
var cityGamesCb=null;
async function cityCopyDlg(){const src=await new Promise(ok=>{cityGamesCb=ok;send({op:'cityGames',game:GAME?.id});setTimeout(()=>{if(cityGamesCb===ok){cityGamesCb=null;ok([])}},5000)});
 if(!src.length)return info('Brak innych kampanii','Mapę można skopiować z innej kampanii, którą prowadzisz. Załóż ją w lobby i wróć tutaj.');
 const r=await form('Kopiuj mapę z innej kampanii',[['from','Z kampanii',src[0].id,'select',src.map(x=>[x.id,`${x.name} (${x.n} na mapie)`])],
  ['mode','Jak',`merge`,'select',[['merge','uzupełnij – dodaj nowe, zaktualizuj wspólne; tutejsze odkrycia i kronika zostają'],['replace','zastąp – usuń tutejsze dzielnice i lokacje, wstaw tamte']]],
  ['bg','Obrazek mapy','1','select',[['1','skopiuj też obrazek mapy i kafelki'],['0','tylko dzielnice i lokacje']]],
  ['disc','Co widzą drużyny tej kampanii','keep','select',[['keep','jak w tamtej: publiczne zostają publiczne, odkrywane – jeszcze nieodkryte, tylko MG – tylko MG'],['undisc','wszystko nieodkryte (poza „tylko MG”) – odkrywasz drużynom ręcznie'],['all','wszystko widoczne (poza „tylko MG”)']]],
  ['log','Kronika miejsc (co się tam wydarzyło)','0','select',[['0','nie kopiuj – nowa kampania, nowa historia'],['1','skopiuj']]],
  ['pl','Lokacje dodane przez drużyny tamtej kampanii','0','select',[['0','pomiń'],['1','skopiuj jako nieodkryte']]]]);
 if(!r||r==='del')return;
 if(r.mode==='replace'&&!await ask('Zastąpić mapę?','Tutejsze dzielnice i lokacje (z kroniką i odkryciami) zostaną usunięte. Znaczniki drużyn zostają.'))return;
 send({op:'cityFrom',from:r.from,mode:r.mode,bg:r.bg==='1',disc:r.disc,log:r.log==='1',pl:r.pl==='1'});toast('Kopiuję mapę…')}
async function cityBgDlg(){const cfg=cCfg();$('#dlgT').textContent='Mapa miasta';
 $('#dlgB').innerHTML=`<div class="wiz"><p class="mut">Wgraj obrazek mapy miasta (PNG, JPG, WEBP do 10 MB; duże pliki przeglądarka zmniejszy do 4096 px). Obrazek leży na serwerze tej gry i dostają go tylko jej gracze – nie trafia do repozytorium programu. Używaj map, do których macie prawo, np. z własnego podręcznika.</p>
 <label>Nazwa miasta (nagłówek zakładki)<input id="cbN" value="${esc(cfg.name||'')}" maxlength="80"></label>
 <label>Nowy obrazek<input type="file" id="cbF" accept="image/png,image/jpeg,image/webp,image/gif"></label>
 <label>Albo wybierz z plików MG<select id="cbS">${fileOpts(cfg.bg)}</select></label><div id="cbP" class="mdprev"></div></div>`;
 const prev=()=>{const f=fileOf($('#cbS').value);$('#cbP').innerHTML=f?`<img src="${esc(upUrl(f.id,f.ext))}" alt="">`:''};prev();$('#cbS').onchange=prev;
 $('#cbF').onchange=async()=>{const j=await uploadImg($('#cbF').files[0]);if(!j)return;files=[...files.filter(f=>f.id!==j.id),{id:j.id,ext:j.ext,size:j.size,name:$('#cbF').files[0].name,t:Date.now()}];$('#cbS').innerHTML=fileOpts(j.id);prev()};
 dlg.returnValue='';dlg.showModal();dlg.onclose=async()=>{if(dlg.returnValue!=='ok')return;const f=fileOf($('#cbS').value);let ar=cfg.ar||1.5;
  if(f){try{const im=new Image();im.src=upUrl(f.id,f.ext);await im.decode();ar=im.naturalWidth/im.naturalHeight}catch(e){}}
  await S.put('city/cfg',{bg:f?.id||'',bgx:f?.ext||'',ar,name:$('#cbN').value.trim()});cFitted=false;renderCity()}}
/* Pakiet mapy: pakiet.json + obrazki (podgląd i kafelki w pełnej rozdzielczości). MG wgrywa go u siebie,
   więc mapa z podręcznika trafia tylko na serwer jego gry. Ponowny import aktualizuje te same dzielnice i lokacje,
   a kronikę, linki i powiązania ze Światem dopisane przez MG zostawia. */
async function upRaw(f){const r=await fetch(`/api/upload?game=${encodeURIComponent(GAME.id)}&name=${encodeURIComponent(f.name.slice(0,120))}`,{method:'POST',headers:{'Content-Type':f.type||'image/jpeg'},body:f});
 const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||'Nie udało się wysłać pliku '+f.name);files=[...files.filter(x=>x.id!==j.id),{id:j.id,ext:j.ext,size:j.size,name:f.name,t:Date.now()}];return j}
async function cityPackDlg(){$('#dlgT').textContent='Importuj pakiet mapy miasta';
 $('#dlgB').innerHTML=`<div class="wiz"><p class="mut">Otwórz folder pakietu i zaznacz <b>wszystkie</b> pliki (Ctrl+A): <b>pakiet.json</b> i obrazki. Obrazki trafią tylko na serwer tej gry. Ponowny import aktualizuje dzielnice i lokacje z pakietu, a Twoje wpisy w kronice, linki i powiązania zostają.</p>
 <label>Pliki pakietu<input type="file" id="cpF" multiple accept=".json,application/json,image/png,image/jpeg,image/webp"></label>
 <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="cpZ" checked style="width:auto"> gracze widzą dzielnice</label>
 <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="cpV" checked style="width:auto"> gracze widzą nowe lokacje z pakietu (bez zaznaczenia – nieodkryte, odkrywasz drużynom)</label>
 <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="cpR" checked style="width:auto"> usuń dzielnice i lokacje z poprzedniego pakietu, których nie ma w nowym (twoje własne i lokacje drużyn zostają)</label>
 <p id="cpI" class="mut"></p>
 <p class="mut">Pakiet wgrany na serwer przez administratora wczytasz bez wybierania plików: <button type="button" class="sm" id="cpS">📥 użyj pakietu z serwera</button></p></div>`;
 let pk=null,fl=[];
 $('#cpF').onchange=async()=>{fl=[...$('#cpF').files];pk=null;const jf=fl.find(f=>/\.json$/i.test(f.name));
  try{pk=jf&&JSON.parse(await jf.text())}catch(e){}
  if(!pk||!Array.isArray(pk.zones||[])){$('#cpI').textContent='Brak poprawnego pliku pakiet.json wśród zaznaczonych.';pk=null;return}
  const need=[pk.overview,...(pk.tiles||[]).map(t=>t.file)].filter(Boolean),miss=need.filter(n=>!fl.some(f=>f.name===n));
  $('#cpI').innerHTML=`<b>${esc(pk.name||'Mapa')}</b>: ${(pk.zones||[]).length} dzielnic, ${(pk.pins||[]).length} lokacji, ${need.length} obrazków.`+(miss.length?`<br><span style="color:#ff2a6d">Brakuje ${miss.length} obrazków (np. ${esc(miss[0])}) – zaznacz wszystkie pliki z folderu.</span>`:'');if(miss.length)pk=null};
 $('#cpS').onclick=()=>{const rp=$('#cpR').checked,dv=$('#cpV').checked;dlg.onclose=null;dlg.close();send({op:'cityServerPack',game:GAME?.id,replace:rp,disc:dv?'all':'undisc'});toast('Wczytuję mapę z serwera…')};
 dlg.returnValue='';dlg.showModal();dlg.onclose=async()=>{if(dlg.returnValue!=='ok'||!pk)return;const showZ=$('#cpZ').checked,showP=$('#cpV').checked,repl=$('#cpR').checked;
  try{const byName=n=>fl.find(f=>f.name===n),up={},need=[pk.overview,...(pk.tiles||[]).map(t=>t.file)].filter(Boolean);let i=0;
   for(const n of need){toast(`Wysyłam mapę… ${++i}/${need.length}`);up[n]=await upRaw(byName(n))}
   const ov=up[pk.overview];
   await S.put('city/cfg',{name:pk.name||'Mapa miasta',bg:ov?.id||'',bgx:ov?.ext||'',ar:+pk.ar||1,tw:+pk.tw||0,tiles:(pk.tiles||[]).map(t=>({f:up[t.file].id,e:up[t.file].ext,x:t.x,y:t.y,w:t.w,h:t.h}))});
   const keep=o=>o?{log:o.log,url:o.url,world:o.world,vis:o.vis,see:cSee(o),kn:o.kn}:{},ids=new Set();
   for(const z of pk.zones||[]){const id='pz-'+String(z.id).replace(/[^\w-]/g,'').slice(0,20),o=city.find(c=>c.id===id);
    ids.add(id);await S.put('city/'+id,{k:'zone',name:z.name,desc:z.desc||'',faction:z.faction||'',color:z.color||'#05d9e8',danger:+z.danger||0,pts:z.pts,lp:z.lp||null,hid:o?o.hid:!showZ,...keep(o)})}
   for(const p of pk.pins||[]){const id='pp-'+String(p.id).replace(/[^\w-]/g,'').slice(0,20),o=city.find(c=>c.id===id);
    ids.add(id);await S.put('city/'+id,{k:'pin',name:p.name,code:p.code||'',desc:p.desc||'',x:p.x,y:p.y,icon:p.icon??'',color:p.color||'#f9f002',...(o?{hid:o.hid}:showP?{see:'all'}:{see:'disc',vis:[]}),...keep(o)})}
   let rm=0;if(repl)for(const c of city.slice())if(/^p[zp]-/.test(c.id)&&!ids.has(c.id)&&!c.by){S.del('city/'+c.id);rm++}
   cFitted=false;cSel=null;renderCity();info('Mapa zaimportowana',`${pk.name||'Mapa'}: ${(pk.zones||[]).length} dzielnic i ${(pk.pins||[]).length} lokacji${rm?`, usunięto ${rm} z poprzedniego pakietu`:''}. Lokacje są klikalnymi punktami na znacznikach mapy – w panelu po prawej masz wyszukiwarkę.`)}
  catch(e){info('Import przerwany',e.message||String(e))}}}
function cPos(e){const r=$('#cityS').getBoundingClientRect();return[Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))]}
function cityFinish(){const pts=cDraft;cDraft=null;cityOverlay();if(!pts||pts.length<3)return toast('Dzielnica potrzebuje co najmniej 3 punktów.');cityEdit(null,{k:'zone',pts})}
$('#cityV').addEventListener('wheel',e=>{e.preventDefault();const r=$('#cityV').getBoundingClientRect();cityZoom(e.deltaY<0?1.2:1/1.2,e.clientX-r.left,e.clientY-r.top)},{passive:false});
$('#cityV').addEventListener('pointerdown',e=>{if(e.button>0)return;const v=$('#cityV');
 const cv=e.target.closest('[data-cv]'),g=e.target.closest('[data-cs]'),it=g&&city.find(x=>x.id===g.dataset.cs);
 if(GM&&cityMode==='view'&&cv){cDrag={k:'v',i:+cv.dataset.cv,z:city.find(x=>x.id===cSel)};v.setPointerCapture(e.pointerId);return}
 if(GM&&cityMode==='view'&&it&&it.k!=='zone'){cDrag={k:'p',it,x0:e.clientX,y0:e.clientY,moved:false};v.setPointerCapture(e.pointerId);return}
 cPan={x0:e.clientX,y0:e.clientY,cx:cX,cy:cY,moved:false,g};v.setPointerCapture(e.pointerId)});
$('#cityV').addEventListener('pointermove',e=>{
 if(cDrag?.k==='v'){const[x,y]=cPos(e);cDrag.z.pts[cDrag.i]=[x,y];cityOverlay();return}
 if(cDrag?.k==='p'){if(Math.hypot(e.clientX-cDrag.x0,e.clientY-cDrag.y0)>4)cDrag.moved=true;if(cDrag.moved){const[x,y]=cPos(e);cDrag.it.x=x;cDrag.it.y=y;cityOverlay()}return}
 if(cPan){const dx=e.clientX-cPan.x0,dy=e.clientY-cPan.y0;if(Math.hypot(dx,dy)>4)cPan.moved=true;if(cPan.moved){cX=cPan.cx+dx;cY=cPan.cy+dy;cityApply()}}});
$('#cityV').addEventListener('pointerup',e=>{
 if(cDrag?.k==='v'){const z=cDrag.z;cDrag=null;S.put('city/'+z.id,z);return}
 if(cDrag?.k==='p'){const d=cDrag;cDrag=null;if(d.moved)return S.put('city/'+d.it.id,d.it);cSel=d.it.id;return renderCity()}
 const p=cPan;cPan=null;if(!p||p.moved)return;
 const [x,y]=cPos(e);
 if((GM||cPP())&&cityMode==='pin')return cityEdit(null,{k:'pin',x,y}).then(ok=>{if(ok||!GM)cityMode='view',renderCity()});
 if(GM&&cityMode==='team'){const t=$('#cTeam').value;if(!t)return toast('Najpierw dodaj drużynę.');const ex=city.find(m=>m.k==='team'&&m.team===t);S.put('city/'+(ex?.id||'tm-'+t),{...(ex||{}),k:'team',team:t,x,y});toast(`Przesunięto znacznik: ${team(t).name}.`);return}
 if(GM&&cityMode==='zone'){if(cDraft?.length>2){const r=$('#cityS').getBoundingClientRect(),f=cDraft[0];if(Math.hypot((f[0]-x)*r.width,(f[1]-y)*r.height)<12)return cityFinish()}(cDraft??=[]).push([x,y]);return cityOverlay()}
 cSel=p.g?.dataset.cs||null;renderCity()});
$('#cityV').addEventListener('dblclick',e=>{const g=e.target.closest('[data-cs]'),x=g&&city.find(c=>c.id===g.dataset.cs);if(x&&(GM||cMine(x))&&cityMode==='view')cityEdit(x)});
document.addEventListener('keydown',e=>{if(!$('#t-city')?.classList.contains('on')||!cDraft||dlg.open||/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||''))return;if(e.key==='Enter'){e.preventDefault();setTimeout(cityFinish)}if(e.key==='Escape'){cDraft=null;cityOverlay()}if(e.key==='Backspace'){cDraft.pop();cityOverlay()}});
$$('[data-cm]').forEach(b=>b.onclick=()=>{cityMode=b.dataset.cm;if(cityMode!=='zone')cDraft=null;renderCity()});
$('#cBg').onclick=cityBgDlg;$('#cRules').onclick=cityRules;$('#cCopy').onclick=cityCopyDlg;
$('#cAddP').onclick=()=>{cityMode=cityMode==='pin'?'view':'pin';if(cityMode==='pin')toast('Kliknij na mapie miejsce nowej lokacji waszej drużyny.');renderCity()};$('#cPack').onclick=cityPackDlg;$('#cZones').onchange=cityOverlay;$('#czIn').onclick=()=>cityZoom(1.3);$('#czOut').onclick=()=>cityZoom(1/1.3);$('#czFit').onclick=cityFit;
$('#cityP').addEventListener('input',e=>{if(e.target.id==='cQ'){cQ=e.target.value;cityPanel()}});
$('#cityP').addEventListener('click',e=>{const c=e.target.closest('[data-cs]');if(c){cSel=c.dataset.cs;const x=city.find(q=>q.id===cSel);
  if(x){const[cx,cy]=x.k==='zone'?cLp(x):[x.x,x.y],v=$('#cityV');if(x.k==='pin'&&cZ<2.5)cZ=Math.min(12,Math.max(cZ,(v.clientWidth/CW)*4));cX=v.clientWidth/2-cx*CW*cZ;cY=v.clientHeight/2-cy*cH()*cZ}return renderCity()}
 if(e.target.closest('[data-cback]')){cSel=null;return renderCity()}
 const x=city.find(q=>q.id===cSel);if(!x)return;if(e.target.closest('[data-ced]'))cityEdit(x);
 if(e.target.closest('[data-chid]')){const sg=cSee(x)==='gm',see=sg?((x.vis||[]).length?'disc':'all'):'gm';S.put('city/'+x.id,{...x,see,hid:see==='gm'})}
 const dc=e.target.closest('[data-cdisc]');if(dc&&GM){const t=dc.dataset.cdisc,was=cSee(x)==='disc'?x.vis||[]:[],vis=was.includes(t)?was.filter(v=>v!==t):[...was,t];S.put('city/'+x.id,{...x,see:'disc',hid:false,vis,kn:(x.kn||[]).filter(v=>v!==t)})}
 if(e.target.closest('[data-clog]'))form(`Kronika: ${cLabel(x)}`,[['d','Kiedy (data w świecie gry, np. „12.03.2045, noc”)',''],['text','Co się tu wydarzyło','','area']]).then(r=>{if(r&&r!=='del'&&r.text.trim())S.put('city/'+x.id,{...x,log:[...(x.log||[]),{d:r.d.trim(),text:r.text.trim(),t:Date.now()}]})});
 const lx=e.target.closest('[data-clx]');if(lx)ask('Usunąć wpis z kroniki?','Wpis zniknie także u graczy.').then(o=>{if(o)S.put('city/'+x.id,{...x,log:(x.log||[]).filter((_,i)=>i!==+lx.dataset.clx)})});
 if(e.target.closest('[data-cdl]'))ask('Usunąć z mapy?',`„${esc(x.name||team(x.team).name)}” zniknie z mapy miasta.`).then(o=>{if(o){S.del('city/'+x.id);cSel=null;renderCity()}})});
new ResizeObserver(()=>{if($('#t-city').classList.contains('on')){if(!cFitted)cityFit();else cityApply()}}).observe($('#cityV'));

function roleUI(){$$('.gmonly').forEach(e=>e.classList.toggle('hide',!GM));if(!GM&&$('#t-adv').classList.contains('on'))tab('sheet');$('#role').textContent=GM?'Mistrz Gry':'gracz';$('#role').className='badge'+(GM?' gm':'');
 $('#userN').textContent=ME?.login||'';$('#acctN').textContent=ME?.login||'menu'}

/* ---------- ekrany: logowanie, lobby, gra ---------- */
let lastScreen='';
function showScreen(n){if(n!==lastScreen){lastScreen=n;setTimeout(()=>FX.boot($('#'+n)))}$('#auth').classList.toggle('hide',n!=='auth');$('#lobby').classList.toggle('hide',n!=='lobby');$('#game').classList.toggle('hide',n!=='game');
 document.body.classList.toggle('lob',n!=='game');if(n!=='auth')setTimeout(()=>window.Samouczek?.hint(),1500);$('#userN').classList.toggle('hide',n==='auth');$('#logout').classList.toggle('hide',n==='auth');
 const sh=$('#t-sheet');if(n==='lobby'){$('#lobbySheet').append(sh);sh.classList.add('on')}else if(n==='game'&&sh.parentElement.id==='lobbySheet'){$('#t-init').before(sh);tab('sheet')}}
let ACC=null;
const MSG={'blad-google-anulowano':'Logowanie przez Google zostało przerwane.','blad-google-stan':'Sesja logowania wygasła – spróbuj jeszcze raz.',
 'blad-google-blad':'Google nie potwierdził logowania. Spróbuj ponownie.','blad-google-email':'Adres e-mail konta Google nie jest potwierdzony.',
 'blad-google-zajete':'To konto Google jest już połączone z innym kontem w grze.','blad-google-wylaczone':'Logowanie przez Google nie jest włączone na tym serwerze.',
 'blad-google-email-zajety':'Konto z tym adresem e-mail już istnieje. Zaloguj się e-mailem i hasłem, a potem połącz Google w karcie „Konto”.',
 'blad-za-duzo':'Za dużo prób. Odczekaj kilka minut.','blad-niepotwierdzone':'Najpierw potwierdź adres e-mail konta – kliknij link z listu.','konto-polaczone':'Konto Google zostało połączone.'};
const post=(u,b)=>fetch(u,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b||{})}).then(async r=>({ok:r.ok,j:await r.json().catch(()=>({}))}));
let MAILON=false,sentTo='',resetT='';
// widoki ekranu wejścia: login, register, forgot (prośba o link), sent (sprawdź skrzynkę), reset (nowe hasło z linku)
function atab(n){$$('.atabs button').forEach(b=>{const on=b.dataset.a===n;b.classList.toggle('on',on);b.setAttribute('aria-selected',on)});
 $('#authMain').classList.toggle('hide',n==='sent'||n==='reset');$('.atabs').classList.toggle('hide',n==='forgot');
 for(const [id,v] of [['#loginF','login'],['#regF','register'],['#forgotF','forgot'],['#sentBox','sent'],['#resetF','reset']])$(id).classList.toggle('hide',n!==v);
 $('#authE').textContent=''}
function showSent(email,verify){sentTo=email;$('#sentT').innerHTML=verify?`Wysłaliśmy link aktywacyjny na <b>${esc(email)}</b>. Kliknij go, żeby potwierdzić adres – wtedy konto zacznie działać.`
 :`Jeśli konto z adresem <b>${esc(email)}</b> istnieje, wysłaliśmy na nie link do ustawienia nowego hasła. Link działa 30 minut.`;
 $('#resendB').dataset.k=verify?'verify':'forgot';atab('sent')}
$$('.atabs button').forEach(b=>b.onclick=()=>{const was=b.classList.contains('on');atab(b.dataset.a);if(!was)FX.boot($(b.dataset.a==='login'?'#loginF':'#regF'))});
async function showAuth(){showScreen('auth');$('#mode').textContent='niezalogowany';$('#mode').className='badge';
 const j=await fetch('/api/me').then(r=>r.json()).catch(()=>null);if(!j)return $('#authE').textContent='Serwer nie odpowiada.';
 if(j.user&&!resetT)return connect();
 window.mnAdmin?.('',j.announce);const rc=!!j.regClosed;$$('.atabs [data-a=register]').forEach(b=>b.classList.toggle('hide',rc));
 $$('.codeL').forEach(e=>e.classList.toggle('hide',!j.needCode));$('#gBtn').classList.toggle('hide',!j.googleOn);$('#gOr').classList.toggle('hide',!j.googleOn);
 MAILON=!!j.mailOn;$('#forgotB').classList.toggle('hide',!MAILON);if(resetT)atab('reset');
 const pend=j.pending;if(pend){$('#authMain').classList.add('hide');$('#sentBox').classList.add('hide');$('#resetF').classList.add('hide')}$('#finF').classList.toggle('hide',!pend);
 if(pend){$('#finE').textContent=pend.email;if(!$('#finF').login.value)$('#finF').login.value=pend.suggest}}
async function authSubmit(f,url,body){$('#authE').textContent='';const btn=f.querySelector('button.pri');btn.disabled=true;
 try{const r=await post(url,body);
  if(!r.ok){$('#authE').textContent=r.j.error||'Błąd';if(r.j.unverified){sentTo=body.email;$('#authE').insertAdjacentHTML('beforeend',' <button type="button" class="sm" id="reVer">Wyślij link ponownie</button>')}return}
  if(r.j.verify){f.reset();return showSent(r.j.email,true)}
  f.reset();ACC=r.j.user;connect()}
 catch(err){$('#authE').textContent='Serwer nie odpowiada.'}finally{btn.disabled=false}}
$('#loginF').addEventListener('submit',e=>{e.preventDefault();const f=e.target;authSubmit(f,'/api/login',{email:f.email.value,pass:f.pass.value})});
$('#regF').addEventListener('submit',e=>{e.preventDefault();const f=e.target;if(f.pass.value!==f.pass2.value)return $('#authE').textContent='Hasła się różnią.';
 authSubmit(f,'/api/register',{email:f.email.value,login:f.login.value,pass:f.pass.value,pass2:f.pass2.value,code:f.code.value})});
$('#finF').addEventListener('submit',e=>{e.preventDefault();const f=e.target;authSubmit(f,'/api/google/finish',{login:f.login.value,code:f.code.value})});
$('#authE').addEventListener('click',async e=>{if(e.target.id!=='reVer')return;await post('/api/verify/resend',{email:sentTo}).catch(()=>{});showSent(sentTo,true)});
$('#forgotB').onclick=()=>{const em=$('#loginF').email.value;atab('forgot');if(em)$('#forgotF').email.value=em};
$$('#auth .back').forEach(b=>b.onclick=()=>{resetT='';atab('login')});
$('#forgotF').addEventListener('submit',async e=>{e.preventDefault();const f=e.target,em=f.email.value.trim();
 const r=await post('/api/forgot',{email:em}).catch(()=>null);if(!r)return $('#authE').textContent='Serwer nie odpowiada.';
 if(!r.ok)return $('#authE').textContent=r.j.error||'Błąd';f.reset();showSent(em,false)});
$('#resendB').onclick=async()=>{const k=$('#resendB').dataset.k;const r=await post(k==='verify'?'/api/verify/resend':'/api/forgot',{email:sentTo}).catch(()=>null);
 toast(r?.ok?'Wysłano ponownie (najwyżej raz na minutę).':(r?.j.error||'Serwer nie odpowiada.'))};
$('#resetF').addEventListener('submit',async e=>{e.preventDefault();const f=e.target;if(f.pass.value!==f.pass2.value)return $('#authE').textContent='Hasła się różnią.';
 const r=await post('/api/reset',{t:resetT,pass:f.pass.value,pass2:f.pass2.value}).catch(()=>null);
 if(!r)return $('#authE').textContent='Serwer nie odpowiada.';if(!r.ok)return $('#authE').textContent=r.j.error||'Błąd';
 resetT='';f.reset();ACC=r.j.user;toast('Nowe hasło zapisane. Inne urządzenia zostały wylogowane.');connect()});
async function verifyLink(t){const r=await post('/api/verify',{t}).catch(()=>null);
 if(r?.ok){ACC=r.j.user;toast('Adres e-mail potwierdzony.');return connect()}
 const msg=r?.j.error||'Serwer nie odpowiada.';toast(msg);await showAuth();$('#authE').textContent=msg}
$('#finX').onclick=async()=>{await post('/api/google/cancel').catch(()=>{});$('#finF').reset();showAuth()};
$('#logout').onclick=async()=>{if(DEMO)return demoOut();await post('/api/logout').catch(()=>{});wantGame=null;ACC=null;if(ws){ws.onclose=null;ws.close()}cache={};atab('login');showAuth()};
async function loadAccount(){if(DEMO)return;const j=await fetch('/api/me').then(r=>r.json()).catch(()=>null);if(j?.user){ACC=j.user;ACC.googleOn=j.googleOn}renderAccount()}
function renderAccount(){if(!ACC)return;const pf=$('#profF');if(!pf.contains(document.activeElement)){pf.login.value=ACC.login;pf.email.value=ACC.email||''}$('#profOld').classList.toggle('hide',!ACC.hasPass);
 $('#newEm').classList.toggle('hide',!ACC.newEmail);$('#newEm').innerHTML=ACC.newEmail?`Nowy adres <b>${esc(ACC.newEmail)}</b> czeka na potwierdzenie – kliknij link, który na niego wysłaliśmy. Do tego czasu działa stary adres.`:'';
 $('#aG').innerHTML=ACC.google?`<p>Połączone z Google: <b>${esc(ACC.googleEmail)}</b></p>${ACC.hasPass&&ACC.email?'<button class="sm" id="gUn">Odłącz Google</button>':'<p class="mut">Logujesz się tylko przez Google. Ustaw hasło poniżej, jeśli chcesz logować się też e-mailem.</p>'}`
  :ACC.googleOn?'<a class="gbtn" href="/auth/google?mode=link"><span class="g">G</span>Połącz z kontem Google</a><p class="mut">Potem zalogujesz się jednym kliknięciem.</p>':'';
 $('#pwT').textContent=ACC.hasPass?'Zmień hasło':'Ustaw hasło';$('#pwOld').classList.toggle('hide',!ACC.hasPass);$('#pwF').old.required=ACC.hasPass}
$('#profF').addEventListener('submit',async e=>{e.preventDefault();const f=e.target;
 const r=await post('/api/profile',{login:f.login.value.trim(),email:f.email.value.trim(),old:f.old.value}).catch(()=>null);
 toast(r?.ok?(r.j.user.newEmail&&r.j.user.newEmail!==ACC.newEmail?'Zapisano. Potwierdź nowy adres linkiem z listu.':'Dane konta zapisane.'):(r?.j.error||'Nie udało się zapisać.'));if(r?.ok){f.old.value='';ACC={...ACC,...r.j.user};f.email.value=ACC.email||'';renderAccount();$('#userN').textContent=ACC.login}});
$('#aG').addEventListener('click',async e=>{if(e.target.id!=='gUn')return;if(!await ask('Odłączyć Google?','Będziesz logować się tylko e-mailem i hasłem.'))return;
 const r=await post('/api/google/unlink');toast(r.ok?'Google odłączone.':(r.j.error||'Nie udało się.'));if(r.ok){ACC={...ACC,...r.j.user};renderAccount()}});
$('#pwF').addEventListener('submit',async e=>{e.preventDefault();const f=e.target;if(f.pass.value!==f.pass2.value)return toast('Nowe hasła się różnią.');
 const r=await post('/api/password',{old:f.old.value,pass:f.pass.value}).catch(()=>null);
 toast(r?.ok?'Hasło zapisane.':(r?.j.error||'Nie udało się zapisać hasła.'));if(r?.ok){f.reset();ACC={...ACC,...r.j.user};renderAccount()}});
$('#toLobby').onclick=()=>{wantGame=null;send({op:'lobby'})};
$('#newG').addEventListener('submit',e=>{e.preventDefault();const n=$('#newGn').value.trim();if(n&&send({op:'gameCreate',name:n}))$('#newGn').value=''});
let invites=[];
function renderLobby(){if(GAME)return;
 $('#invG').innerHTML=invites.map(g=>`<li><div class="grow"><b>✉ Zaproszenie: ${esc(g.name)}</b><div class="mut">MG ${esc(g.gmLogin)} zaprasza cię do gry</div></div><button class="sm pri" data-inv="${esc(g.id)}" data-yes="1">Dołącz</button><button class="sm" data-inv="${esc(g.id)}">Odrzuć</button></li>`).join('');
 $('#gamesL').innerHTML=games.map(g=>`<li><div class="grow"><b>${esc(g.name)}</b><div class="mut">${g.gm?'Prowadzisz jako MG':'MG: '+esc(g.gmLogin)} · ${g.players} graczy · ${g.groups} drużyn</div></div><button class="sm ${g.gm?'pri':''}" data-open="${esc(g.id)}">Wejdź</button></li>`).join('')||'<li class="mut">Nie masz jeszcze gier. Załóż własną albo poproś MG o zaproszenie – pojawi się tutaj.</li>';
 const mine=chars.filter(mineC);
 $('#charsL').innerHTML=mine.map(c=>`<li><span class="tok" style="position:static;width:30px;height:30px;background:${col(c.color)}">${esc((c.name||'?').slice(0,2))}</span><div class="grow"><b>${esc(c.name)}</b> <span class="mut">${esc(c.role)}</span><div class="mut">${c.game?`gra „${esc(c.gameName)}” · ${esc(c.groupName||'—')}`:'wolna – czeka na przydział'}</div></div><button class="sm" data-edit="${esc(c.id)}">Karta</button></li>`).join('')||'<li class="mut">Nie masz postaci. Utwórz ją przyciskiem „nowa postać” w karcie poniżej.</li>'}
$('#invG').addEventListener('click',e=>{const b=e.target.closest('[data-inv]');if(b)send({op:'inviteAnswer',game:b.dataset.inv,yes:!!b.dataset.yes})});
$('#gamesL').addEventListener('click',e=>{const g=e.target.dataset.open;if(g){wantGame=g;send({op:'open',game:g})}});
$('#charsL').addEventListener('click',e=>{const id=e.target.dataset.edit;if(id){cur=id;$('#pick').value=id;renderSheet();$('#lobbySheet').scrollIntoView({behavior:'smooth'})}});

/* ---------- panel MG: gracze i przydział ---------- */
let members=[];
function renderMembers(){$('#memL').innerHTML=members.map(m=>`<li><div class="grow"><b>${esc(m.login)}</b> ${m.gm?'<span class="chip" style="--c:#f9f002">MG</span>':''}<div class="mut">${chars.filter(c=>c.owner===m.id).length} postaci widocznych</div></div>${m.gm?'':`<button class="sm" data-rm="${esc(m.id)}">Usuń z gry</button>`}</li>`).join('')}
let srvUsers=[],usersAsked=null;
function renderInv(){if(!GM||!GAME){$('#invL').innerHTML='';return}
 if(usersAsked!==GAME.id){usersAsked=GAME.id;srvUsers=[];send({op:'usersList',game:GAME.id})}
 const q=$('#invQ').value.trim().toLowerCase(),l=srvUsers.filter(u=>!u.member&&(!q||u.login.toLowerCase().includes(q)));
 l.sort((a,b)=>(b.invited-a.invited)||(b.online-a.online)||a.login.localeCompare(b.login));
 $('#invL').innerHTML=l.map(u=>`<li><div class="grow"><span class="on ${u.online?'y':''}" title="${u.online?'teraz online':'offline'}"></span><b>${esc(u.login)}</b>${u.invited?' <span class="chip">zaproszony – czeka</span>':''}</div>${u.invited?`<button class="sm" data-uninv="${esc(u.id)}">Cofnij</button>`:`<button class="sm pri" data-invu="${esc(u.id)}">Zaproś</button>`}</li>`).join('')||`<li class="mut">${srvUsers.length?'Brak pasujących graczy.':'Nikt poza graczami tej gry nie ma jeszcze konta na serwerze.'}</li>`}
$('#invQ').addEventListener('input',renderInv);$('#invR').onclick=()=>GAME&&send({op:'usersList',game:GAME.id});
$('#invL').addEventListener('click',e=>{const d=e.target.dataset;if(d.invu)send({op:'invite',game:GAME?.id,user:d.invu});if(d.uninv)send({op:'inviteDel',game:GAME?.id,user:d.uninv})});
$('#memL').addEventListener('click',async e=>{const u=e.target.dataset.rm;if(u&&await ask('Usunąć gracza z gry?','Jego postacie wrócą do niego jako nieprzydzielone.'))send({op:'memberDel',game:GAME?.id,user:u})});
function renderAssign(){if(!GM||!GAME){$('#asgL').innerHTML='';return}const tl=teamList();
 $('#asgL').innerHTML='<tr><th>Postać</th><th>Gracz</th><th>Rola</th><th>Drużyna</th></tr>'+chars.map(c=>`<tr><td><b>${esc(c.name)}</b></td><td>${c.game&&c.game!==GAME.id?esc(c.ownerLogin):`<select data-own="${esc(c.id)}" title="Kto gra tą postacią – właściciel może ją edytować">${(members.some(m=>m.id===c.owner)?members:[...members,{id:c.owner,login:c.ownerLogin}]).map(m=>`<option value="${esc(m.id)}" ${m.id===c.owner?'selected':''}>${esc(m.login)}${m.gm?' (MG)':''}</option>`).join('')}</select>`}</td><td>${esc(c.role)}</td>
  <td>${c.game&&c.game!==GAME.id?`<span class="mut">w innej grze („${esc(c.gameName)}”)</span>`:`<select data-asg="${esc(c.id)}"><option value="">— nieprzydzielona —</option>${tl.map(t=>`<option value="${esc(t.id)}" ${c.game===GAME.id&&c.group===t.id?'selected':''}>${esc(t.name)}</option>`).join('')}</select>`}</td></tr>`).join('')
  +(chars.length?'':'<tr><td colspan="4" class="mut">Brak postaci. Zaproś graczy – ich postacie pojawią się tutaj.</td></tr>')}
$('#asgL').addEventListener('change',async e=>{const d=e.target.dataset;if(d.asg)send({op:'assign',game:GAME?.id,char:d.asg,group:e.target.value});
 if(d.own){const c=chars.find(x=>x.id===d.own),m=members.find(x=>x.id===e.target.value);if(!c||!m)return;
  if(!await ask('Przekazać postać?',`<b>${esc(c.name)}</b> dostaje <b>${esc(m.login)}</b>${m.gm?'':' – od teraz to ten gracz edytuje kartę (MG dalej może ją zmieniać w swojej grze)'}.`)){renderAssign();return}
  send({op:'charOwner',game:GAME?.id,char:c.id,user:m.id})}});
$('#gName').addEventListener('change',()=>{const n=$('#gName').value.trim();if(n)send({op:'gameRename',game:GAME?.id,name:n})});
$('#gDel').onclick=async()=>{if(await ask('Usunąć całą grę?',`„${esc(GAME?.name)}”: drużyny, mapy, świat i kronika znikną na zawsze. Postacie wrócą do graczy.`))send({op:'gameDelete',game:GAME?.id})};

/* ---------- Przygoda: notatnik MG (drzewo wydarzeń, NPC, relacje) – serwer nie wysyła tego graczom ---------- */
let plot=[],npcs=[],advView='tree';
const PKINDS=['Akt','Scena','Wydarzenie','Wątek','Trop'],PSTAT=['planowane','w toku','rozegrane','pominięte'];
const ATT={'-3':['wrogi','#ff2a6d'],'-2':['nieprzyjazny','#ff6b8b'],'-1':['nieufny','#f9a03f'],'0':['obojętny','#8f88b3'],'1':['życzliwy','#9ff7ff'],'2':['przyjazny','#05d9e8'],'3':['oddany','#3dff9e']};
const NSTAT=['żyje','ranny','zaginiony','martwy','nieznany'];
const attL=v=>ATT[String(v??0)]||ATT['0'];
const advClosed=new Set(JSON.parse(localStorage.getItem('advClosed')||'[]'));
const saveClosed=()=>localStorage.setItem('advClosed',JSON.stringify([...advClosed].slice(-500)));
const kids=pid=>plot.filter(n=>(n.parent||'')===(pid||'')).sort((a,b)=>(a.o??0)-(b.o??0)||(a.t||0)-(b.t||0));
const strip=({id,...o})=>o;
const putPlot=n=>S.put('plot/'+n.id,strip(n)),putNpc=n=>S.put('npcs/'+n.id,strip(n));
const descOf=id=>{const out=new Set();const walk=p=>kids(p).forEach(k=>{out.add(k.id);walk(k.id)});walk(id);return out};
const gameChars=()=>chars.filter(c=>c.game===GAME?.id);
// cel relacji: g:<drużyna> albo c:<postać>
const targets=()=>[...teamList().map(t=>({k:'g:'+t.id,html:tchip(t.id),name:t.name})),
 ...gameChars().map(c=>({k:'c:'+c.id,html:`<b>${esc(c.name||'bez imienia')}</b>${c.group?' '+tchip(c.group):''}`,name:c.name||'bez imienia'}))];
const tgtHtml=k=>{const t=targets().find(x=>x.k===k);return t?t.html:'<span class="mut">(nieobecny)</span>'};
function attMeter(v,known){v=+v||0;const[l,c]=attL(v);
 return`<span class="ameter" style="--c:${c}" title="${esc(l)}">${[-3,-2,-1,1,2,3].map(i=>`<i class="${(i<0?v<=i:v>=i)?'f':''}"></i>`).join('')}</span><span class="attv${known?'':' mut'}" style="color:${known?c:''}">${esc(l)}</span>`}

function advTab(v){advView=v;$$('#advTabs button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));
 for(const x of ['tree','npc','rel'])$('#adv-'+x).classList.toggle('hide',x!==v);FX.boot($('#adv-'+v));renderAdv()}
$$('#advTabs button').forEach(b=>b.onclick=()=>advTab(b.dataset.v));
function renderAdv(){if(!GM)return;if(advView==='tree')renderPlot();else if(advView==='npc')renderNpcs();else renderRel();
 $('#pT').innerHTML=(v=>'<option value="">wszystkie drużyny</option>'+teamList().map(t=>`<option value="${esc(t.id)}" ${t.id===v?'selected':''}>${esc(t.name)}</option>`).join(''))($('#pT').value)}

/* ---- drzewo wydarzeń ---- */
function attChangesFor(sid){const o=[];for(const n of npcs)for(const h of n.hist||[])if(h.scene===sid)o.push({n,h});return o.sort((a,b)=>a.h.t-b.h.t)}
function renderPlot(){const q=$('#pQ').value.toLowerCase(),ft=$('#pT').value,fs=$('#pS').value,filt=!!(q||ft||fs);
 const hit=n=>(!q||[n.title,n.where,n.result,n.note,...(n.points||[]).map(p=>p.text)].join(' ').toLowerCase().includes(q))&&(!ft||n.team===ft)&&(!fs||n.status===fs);
 if(advMode==='map'){renderGraph(filt?hit:null);const n=plot.length,r=plot.filter(x=>x.status==='rozegrane').length;
  $('#pSum').textContent=n?`${n} punktów · rozegrane ${r} · w toku ${plot.filter(x=>x.status==='w toku').length}`:'';return}
 const show=new Set();if(filt){const byId=Object.fromEntries(plot.map(n=>[n.id,n]));for(const n of plot)if(hit(n))for(let x=n;x&&!show.has(x.id);x=byId[x.parent])show.add(x.id)}
 const node=(n,d)=>{if(filt&&!show.has(n.id))return'';const ch=kids(n.id),closed=advClosed.has(n.id)&&!filt,pts=n.points||[],done=pts.filter(p=>p.done).length;
  const ac=attChangesFor(n.id),np=(n.npcs||[]).map(id=>npcs.find(x=>x.id===id)).filter(Boolean);
  return`<li class="pn st${PSTAT.indexOf(n.status||'planowane')}${filt&&hit(n)?' hit':''}" data-id="${esc(n.id)}">
  <div class="pnh"><button class="tg" data-tog="${esc(n.id)}" aria-label="${closed?'Rozwiń':'Zwiń'}" ${ch.length||pts.length||n.result||ac.length?'':'disabled'}>${closed?'▸':'▾'}</button>
   <span class="badge kd">${esc(n.kind||'Scena')}</span><b class="pt">${esc(n.title||'bez nazwy')}</b>
   <span class="meta">${n.team?tchip(n.team):''}${n.day?`<span class="chip" style="--c:#f9f002">dzień ${esc(n.day)}</span>`:''}${n.where?`<span class="chip" style="--c:#9ff7ff">⌖ ${esc(n.where)}</span>`:''}${pts.length?`<span class="mut">${done}/${pts.length}</span>`:''}</span>
   <button class="sm stb" data-st="${esc(n.id)}" title="Kliknij, by zmienić stan">${esc(n.status||'planowane')}</button>
   <span class="ptools"><button class="sm" data-add="${esc(n.id)}" title="Dodaj podpunkt">+</button><button class="sm" data-ed="${esc(n.id)}" title="Edytuj">✎</button><button class="sm" data-pub="${esc(n.id)}" title="Pokaż graczom (wpis w Świecie)">👁</button>
   <button class="sm" data-mv="up|${esc(n.id)}" title="W górę">↑</button><button class="sm" data-mv="down|${esc(n.id)}" title="W dół">↓</button>
   <button class="sm" data-mv="out|${esc(n.id)}" title="Poziom wyżej" ${n.parent?'':'disabled'}>⇤</button><button class="sm" data-mv="in|${esc(n.id)}" title="Pod poprzedni punkt">⇥</button></span></div>
  ${closed?'':`<div class="pnb">
   ${pts.length?`<ul class="pts">${pts.map((p,i)=>`<li><label><input type="checkbox" data-pt="${esc(n.id)}|${i}" ${p.done?'checked':''}> <span>${esc(p.text)}</span></label></li>`).join('')}</ul>`:''}
   ${n.result?`<div class="pres"><span class="lbl">Rezultat</span> ${esc(n.result)}</div>`:''}
   ${n.note?`<div class="mut" style="white-space:pre-wrap">${esc(n.note)}</div>`:''}
   ${np.length?`<div class="mut">NPC: ${np.map(x=>`<button class="lnk" data-gonpc="${esc(x.id)}">${esc(x.name)}</button>`).join(', ')}</div>`:''}
   ${ac.length?`<ul class="acl">${ac.map(({n:x,h})=>`<li><b>${esc(x.name)}</b> → ${tgtHtml(h.target)}: <span style="color:${attL(h.from)[1]}">${attL(h.from)[0]}</span> → <span style="color:${attL(h.to)[1]}">${attL(h.to)[0]}</span>${h.why?` <span class="mut">– ${esc(h.why)}</span>`:''}</li>`).join('')}</ul>`:''}
  </div>${ch.length?`<ul class="tree">${ch.map(k=>node(k,d+1)).join('')}</ul>`:''}`}</li>`};
 $('#pL').innerHTML=kids('').map(n=>node(n,0)).join('')||`<li class="mut">${plot.length?'Nic nie pasuje do filtra.':'Pusto. Zacznij od „+ akt / wątek”, potem dodawaj sceny jako podpunkty (+). Strzałki ⇥ ⇤ zmieniają poziom w drzewie.'}</li>`;
 const n=plot.length,r=plot.filter(x=>x.status==='rozegrane').length;$('#pSum').textContent=n?`${n} punktów · rozegrane ${r} · w toku ${plot.filter(x=>x.status==='w toku').length}`:''}
const indented=(skip)=>{const o=[['','— najwyższy poziom —']];const walk=(p,d)=>kids(p).forEach(n=>{if(skip.has(n.id))return;o.push([n.id,'  '.repeat(d)+(d?'└ ':'')+(n.title||'bez nazwy')]);walk(n.id,d+1)});walk('',0);return o};
async function editPlot(n,parent){const isNew=!n,base=n||{id:rid(),parent:parent||'',kind:parent?'Scena':'Akt',status:'planowane',points:[],npcs:[],team:plot.find(x=>x.id===parent)?.team||''};
 const skip=isNew?new Set():new Set([base.id,...descOf(base.id)]);
 const r=await form(isNew?'Nowy punkt przygody':'Edytuj: '+(n.title||''),[['title','Tytuł',base.title||''],['kind','Rodzaj',base.kind,'select',PKINDS],
  ['status','Stan',base.status||'planowane','select',PSTAT],['parent','Należy do',base.parent||'','select',indented(skip)],
  ['team','Drużyna',base.team||'','select',[['','wszystkie / żadna'],...teamList().map(t=>[t.id,t.name])]],['day','Dzień kampanii',base.day||''],
  ['where','Gdzie (lokacja)',base.where||''],
  ['points','Punkty – jeden w linii (co ma się wydarzyć, tropy, wyzwania)',(base.points||[]).map(p=>p.text).join('\n'),'area'],
  ['result','Rezultat – co bohaterowie faktycznie zrobili',base.result||'','area'],['note','Notatki MG',base.note||'','area'],
  ['npcs','NPC w tej scenie',base.npcs||[],'checks',npcs.map(x=>[x.id,x.name])]],isNew?null:'Usuń punkt');
 if(!r)return;
 if(r==='del'){const ch=kids(base.id);if(!await ask('Usunąć punkt?',`„${esc(base.title)}” zniknie.${ch.length?` Jego ${ch.length} podpunkt(y) przejdą poziom wyżej.`:''}`))return;
  for(const k of ch)await putPlot({...k,parent:base.parent||''});return S.del('plot/'+base.id)}
 if(!r.title.trim())return info('Brak tytułu','Punkt przygody musi mieć tytuł.');
 const old=Object.fromEntries((base.points||[]).map(p=>[p.text,p.done]));
 const points=r.points.split('\n').map(s=>s.replace(/^\s*[-*•]\s*/,'').trim()).filter(Boolean).slice(0,60).map(text=>({text,done:!!old[text]}));
 const sib=kids(r.parent).filter(x=>x.id!==base.id);
 await putPlot({...base,title:r.title.trim(),kind:r.kind,status:r.status,parent:r.parent,team:r.team,day:r.day,where:r.where.trim(),points,result:r.result,note:r.note,npcs:r.npcs,
  o:(r.parent!==(base.parent||'')||isNew)?(sib.length?Math.max(...sib.map(x=>x.o??0))+10:0):(base.o??0),t:base.t||Date.now()});
 if(r.parent)advClosed.delete(r.parent),saveClosed()}
async function movePlot(dir,id){const n=plot.find(x=>x.id===id);if(!n)return;const sib=kids(n.parent),i=sib.findIndex(x=>x.id===id);
 const renum=async a=>{for(let j=0;j<a.length;j++){const was=plot.find(x=>x.id===a[j].id);if(!was||was.o!==j*10||(was.parent||'')!==(a[j].parent||''))await putPlot({...a[j],o:j*10})}};
 if(dir==='up'&&i>0){[sib[i-1],sib[i]]=[sib[i],sib[i-1]];return renum(sib)}
 if(dir==='down'&&i<sib.length-1){[sib[i+1],sib[i]]=[sib[i],sib[i+1]];return renum(sib)}
 if(dir==='in'&&i>0){const np=sib[i-1],ch=kids(np.id);advClosed.delete(np.id);saveClosed();return putPlot({...n,parent:np.id,o:ch.length?Math.max(...ch.map(x=>x.o??0))+10:0})}
 if(dir==='out'&&n.parent){const p=plot.find(x=>x.id===n.parent),gs=kids(p?.parent||'').filter(x=>x.id!==id),k=gs.findIndex(x=>x.id===p?.id);
  gs.splice(k+1,0,{...n,parent:p?.parent||''});return renum(gs)}}
$('#pL').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.tog){advClosed.has(d.tog)?advClosed.delete(d.tog):advClosed.add(d.tog);saveClosed();return renderPlot()}
 if(d.add)return editPlot(null,d.add);
 if(d.ed)return editPlot(plot.find(x=>x.id===d.ed));
 if(d.pub)return showToPlayers('plot',plot.find(x=>x.id===d.pub));
 if(d.st){const n=plot.find(x=>x.id===d.st);return putPlot({...n,status:PSTAT[(PSTAT.indexOf(n.status||'planowane')+1)%PSTAT.length]})}
 if(d.mv){const[dir,id]=d.mv.split('|');return movePlot(dir,id)}
 if(d.gonpc){advTab('npc');setTimeout(()=>{const el=$(`#nL [data-npc="${CSS.escape(d.gonpc)}"]`);if(el){el.scrollIntoView({block:'center'});el.classList.add('flash');setTimeout(()=>el.classList.remove('flash'),1500)}})}});
$('#pL').addEventListener('change',e=>{const v=e.target.dataset.pt;if(!v)return;const[id,i]=v.split('|'),n=plot.find(x=>x.id===id);if(!n)return;
 const points=(n.points||[]).map((p,j)=>j===+i?{...p,done:e.target.checked}:p);putPlot({...n,points})});
$('#pAdd').onclick=()=>editPlot(null,'');
$('#pOpen').onclick=()=>{advClosed.clear();saveClosed();renderPlot()};
$('#pClose').onclick=()=>{plot.forEach(n=>{if(kids(n.id).length)advClosed.add(n.id)});saveClosed();renderPlot()};
$('#pQ').oninput=$('#pT').onchange=$('#pS').onchange=()=>renderPlot();
$('#pS').innerHTML='<option value="">każdy stan</option>'+PSTAT.map(s=>`<option>${s}</option>`).join('');

/* ---- NPC ---- */
function renderNpcs(){const q=$('#nQ').value.toLowerCase();$('#npL').innerHTML=npGmHtml();
 const l=npcs.filter(n=>!q||[n.name,n.role,n.faction,n.where,n.desc].join(' ').toLowerCase().includes(q)).sort((a,b)=>(a.name||'').localeCompare(b.name||''));
 const tg=targets();
 $('#nL').innerHTML=l.map(n=>{const att=n.att||{},scenes=plot.filter(p=>(p.npcs||[]).includes(n.id)||attChangesFor(p.id).some(x=>x.n.id===n.id));
  return`<article class="card npc" data-npc="${esc(n.id)}">
  <div class="nh"><h3>${esc(n.name)}</h3><span class="badge ${n.status==='martwy'?'gm':n.status==='żyje'?'on':''}">${esc(n.status||'żyje')}</span></div>
  <div class="mut">${[n.role,n.faction,n.where&&'⌖ '+n.where].filter(Boolean).map(esc).join(' · ')}</div>
  ${n.src?`<div class="mut">✦ z przeszłości postaci <b>${esc(npChar({char:n.src.char}))}</b> – propozycja gracza ${esc(n.src.by||'?')}</div>`:''}
  ${n.desc?`<p style="white-space:pre-wrap">${esc(n.desc)}</p>`:''}
  ${n.secret?`<details><summary>Sekrety i plany</summary><p style="white-space:pre-wrap">${esc(n.secret)}</p></details>`:''}
  ${sheetHtml(n)}
  <h4>Stosunek do bohaterów</h4>
  <table class="rel">${tg.map(t=>`<tr><td>${t.html}</td><td>${attMeter(att[t.k],t.k in att)}</td><td class="f0"><button class="sm" data-att="${esc(n.id)}|${t.k}|-1" aria-label="Gorzej">−</button><button class="sm" data-att="${esc(n.id)}|${t.k}|1" aria-label="Lepiej">+</button></td></tr>`).join('')||'<tr><td class="mut">Brak drużyn i postaci w grze.</td></tr>'}</table>
  ${(n.hist||[]).length?`<details><summary>Historia relacji (${n.hist.length})</summary><ul>${n.hist.slice().reverse().map(h=>`<li>${tgtHtml(h.target)} <span style="color:${attL(h.from)[1]}">${attL(h.from)[0]}</span> → <span style="color:${attL(h.to)[1]}">${attL(h.to)[0]}</span> <span class="mut">${fmtT(h.t)}${h.day?' · dzień '+esc(h.day):''}</span>${h.why?`<br>${esc(h.why)}`:''}${h.scene&&plot.find(p=>p.id===h.scene)?`<br><span class="mut">scena: ${esc(plot.find(p=>p.id===h.scene).title)}</span>`:''}</li>`).join('')}</ul></details>`:''}
  ${scenes.length?`<div class="mut" style="margin-top:6px">Występuje: ${scenes.map(p=>esc(p.title)).join(', ')}</div>`:''}
  <div class="tools"><button class="sm" data-ned="${esc(n.id)}">Edytuj</button><button class="sm" data-npub="${esc(n.id)}">${n.worldId&&world.some(w=>w.id===n.worldId)?'👁 Zaktualizuj wpis dla graczy':'👁 Pokaż graczom'}</button></div></article>`}).join('')
  ||`<p class="mut">${npcs.length?'Nic nie pasuje.':'Brak NPC. Dodaj głównych bohaterów niezależnych – potem śledź, jak zmienia się ich stosunek do drużyn i postaci.'}</p>`}
async function editNpc(n){const b=n||{id:rid(),att:{},hist:[],status:'żyje'};
 const r=await form(n?'Edytuj NPC':'Nowy NPC',[['name','Imię / ksywa',b.name||''],['role','Kim jest (rola)',b.role||''],['faction','Frakcja',b.faction||''],
  ['where','Gdzie bywa',b.where||''],['status','Stan',b.status||'żyje','select',NSTAT],['desc','Opis, wygląd, sposób bycia',b.desc||'','area'],
  ['secret','Sekrety i plany (tylko MG)',b.secret||'','area']],n?'Usuń NPC':null);
 if(!r)return;
 if(r==='del'){if(await ask('Usunąć NPC?',`„${esc(b.name)}” zniknie razem z historią relacji.`))S.del('npcs/'+b.id);return}
 if(!r.name.trim())return info('Brak imienia','NPC musi mieć imię albo ksywę.');
 await putNpc({...b,...r,name:r.name.trim()})}
async function changeAtt(nid,k,delta){const n=npcs.find(x=>x.id===nid);if(!n)return;const from=+(n.att||{})[k]||0,to=delta==null?from:Math.max(-3,Math.min(3,from+delta));
 const t=targets().find(x=>x.k===k),tm=k.startsWith('g:')?k.slice(2):gameChars().find(c=>'c:'+c.id===k)?.group,live=plot.filter(p=>p.status==='w toku').pop();
 const r=await form(`${n.name} → ${t?t.name:'?'}`,[['to','Stosunek',String(to),'select',[3,2,1,0,-1,-2,-3].map(v=>[String(v),`${v>0?'+':''}${v} ${attL(v)[0]}`])],
  ['why','Dlaczego? (co zrobili bohaterowie)',''],['scene','W której scenie',live?.id||'','select',[['','—'],...indented(new Set()).slice(1)]],['day','Dzień kampanii',tm?team(tm).day||'':'']]);
 if(!r||r==='del')return;const nv=+r.to;if(nv===from&&!r.why.trim()&&k in (n.att||{}))return;
 await putNpc({...n,att:{...(n.att||{}),[k]:nv},hist:[...(n.hist||[]),{t:Date.now(),target:k,from,to:nv,why:r.why.trim(),scene:r.scene,day:r.day}].slice(-200)})}
$('#nL').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 if(b.dataset.ned)return editNpc(npcs.find(x=>x.id===b.dataset.ned));
 if(b.dataset.npub)return showToPlayers('npc',npcs.find(x=>x.id===b.dataset.npub));
 if(b.dataset.att){const[id,k,d]=b.dataset.att.split('|');changeAtt(id,k,+d)}});
$('#nAdd').onclick=()=>editNpc(null);$('#nQ').oninput=()=>renderNpcs();
/* ---------- propozycje NPC od graczy ----------
   Gracz na karcie postaci opisuje znajomego z jej przeszłości (siostra, dawny wspólnik, fixer).
   Propozycja trafia do MG (zakładka Przygoda → NPC); przyjęta staje się zwykłym NPC w kartotece
   z ustawionym stosunkiem do tej postaci. Gracz widzi tylko swoje propozycje (pilnuje serwer). */
var nprop=[];const npSeen=new Map();
const NP_ATT=[3,2,1,0,-1,-2,-3].map(v=>[String(v),`${v>0?'+':''}${v} ${attL(v)[0]}`]);
function npChar(p){const c=chars.find(x=>x.id===p.char);return c?c.name:'(postać usunięta)'}
function renderNprop(){
 const pend=nprop.filter(p=>p.status==='oczekuje').length;
 $('#npend').textContent=pend+(pend===1?' propozycja NPC':pend%10>=2&&pend%10<=4&&(pend%100<10||pend%100>=20)?' propozycje NPC':' propozycji NPC');$('#npend').classList.toggle('hide',!GM||!pend);
 // gracz: powiadomienie, gdy MG rozpatrzy jego propozycję
 for(const p of nprop){const was=npSeen.get(p.id);if(!GM&&was==='oczekuje'&&p.status!=='oczekuje')toast(`MG ${p.status==='przyjęty'?'przyjął':'odrzucił'} twojego NPC „${p.name}”${p.reply?': '+p.reply:''}`);npSeen.set(p.id,p.status)}
 renderNpSheet();if(GM&&advView==='npc')renderNpcs()}
function renderNpSheet(){const box=$('#npSheet');if(!box)return;const c=byId(cur);if(!c)return;
 const l=nprop.filter(p=>p.char===c.id).sort((a,b)=>(b.t||0)-(a.t||0)),can=mineC(c)&&GAME&&c.game===GAME.id;
 box.innerHTML=(l.map(p=>`<div class="npi"><div class="grow"><b>${esc(p.name)}</b>${p.rel?` – ${esc(p.rel)}`:''} <span class="badge ${p.status==='oczekuje'?'warn':p.status==='przyjęty'?'on':''}">${esc(p.status==='przyjęty'?'w kartotece MG':p.status)}</span>
   <div class="mut">${[p.role,p.faction,p.where&&'⌖ '+p.where].filter(Boolean).map(esc).join(' · ')}${p.role||p.faction||p.where?' · ':''}stosunek: <span style="color:${attL(p.att)[1]}">${attL(p.att)[0]}</span></div>
   ${p.reply?`<div class="mut">MG: ${esc(p.reply)}</div>`:''}</div>
   ${can&&p.status==='oczekuje'?`<button class="sm" data-npe="${esc(p.id)}">edytuj</button><button class="sm" data-npd="${esc(p.id)}">wycofaj</button>`:''}${can&&p.status==='odrzucony'?`<button class="sm" data-npe="${esc(p.id)}">popraw i wyślij ponownie</button><button class="sm" data-npd="${esc(p.id)}">usuń</button>`:''}</div>`).join('')
  ||`<p class="mut">${can?'Brak. Ktoś z przeszłości twojej postaci? Zaproponuj go – MG zdecyduje, czy i jak pojawi się w grze.':GAME?'Tu pojawią się NPC zaproponowani przez gracza tej postaci.':'NPC zaproponujesz po wejściu do gry, w której gra ta postać.'}</p>`)
  +(can?'<div class="tools"><button class="sm pri" data-npadd="1">+ zaproponuj NPC</button></div>':'')}
async function npForm(p,charId){const b=p||{att:0};
 const r=await form(p?'Edytuj propozycję NPC':'Zaproponuj NPC z przeszłości postaci',[
  ['name','Imię / ksywa',b.name||''],['rel','Kim jest dla twojej postaci (np. siostra, były wspólnik, fixer z dzieciństwa)',b.rel||''],
  ['role','Czym się zajmuje',b.role||''],['faction','Frakcja, gang albo pracodawca',b.faction||''],['where','Gdzie bywa',b.where||''],
  ['att','Jak odnosi się do twojej postaci',String(b.att??0),'select',NP_ATT],
  ['desc','Wygląd i charakter',b.desc||'','area'],
  ['how','Jak działa: co może dla ciebie zrobić, czego chce w zamian, jak się z nim kontaktujesz',b.how||'','area'],
  ['secret','Coś, co wiecie tylko ty i MG (opcjonalnie)',b.secret||'','area']]);
 if(!r||r==='del')return;if(!r.name.trim())return info('Brak imienia','Podaj imię albo ksywę NPC.');
 await S.put('nprop/'+(p?.id||rid()),{...r,name:r.name.trim(),att:+r.att,char:charId,status:'oczekuje',t:p?.t||Date.now()});
 toast(p?.status==='odrzucony'?'Poprawiona propozycja wróciła do MG.':p?'Zapisano zmiany.':'Propozycja wysłana do MG. Zobaczysz tu, czy ją przyjął.')}
$('#sheet').addEventListener('click',async e=>{const b=e.target.closest('[data-npadd],[data-npe],[data-npd]');if(!b||b.closest('fieldset[disabled]'))return;const c=byId(cur);if(!c)return;
 if(b.dataset.npadd)return npForm(null,c.id);
 const p=nprop.find(x=>x.id===(b.dataset.npe||b.dataset.npd));if(!p)return;
 if(b.dataset.npe)return npForm(p,c.id);
 if(await ask(p.status==='odrzucony'?'Usunąć propozycję?':'Wycofać propozycję?',`„${esc(p.name)}” zniknie z listy.`))S.del('nprop/'+p.id)});
// MG: lista propozycji nad kartoteką NPC
function npGmHtml(){const pend=nprop.filter(p=>p.status==='oczekuje').sort((a,b)=>(a.t||0)-(b.t||0)),done=nprop.filter(p=>p.status!=='oczekuje').sort((a,b)=>(b.t||0)-(a.t||0));
 if(!nprop.length)return'';
 const card=p=>`<article class="card npc npp" data-np="${esc(p.id)}"><div class="nh"><h3>${esc(p.name)}</h3><span class="badge ${p.status==='oczekuje'?'warn':p.status==='przyjęty'?'on':''}">${esc(p.status)}</span></div>
  <div class="mut">od gracza <b>${esc(p.by||'?')}</b> · postać <b>${esc(npChar(p))}</b> · ${fmtT(p.t)}</div>
  ${p.rel?`<p><b>Kim jest dla postaci:</b> ${esc(p.rel)}</p>`:''}
  <div class="mut">${[p.role,p.faction,p.where&&'⌖ '+p.where].filter(Boolean).map(esc).join(' · ')}</div>
  <p>Stosunek do postaci: <b style="color:${attL(p.att)[1]}">${attL(p.att)[0]}</b> (${p.att>0?'+':''}${p.att})</p>
  ${p.desc?`<p style="white-space:pre-wrap">${esc(p.desc)}</p>`:''}${p.how?`<p style="white-space:pre-wrap"><b>Jak działa:</b> ${esc(p.how)}</p>`:''}
  ${p.secret?`<details><summary>Tylko dla MG</summary><p style="white-space:pre-wrap">${esc(p.secret)}</p></details>`:''}
  ${p.reply?`<div class="mut">Twoja odpowiedź: ${esc(p.reply)}</div>`:''}
  <div class="tools">${p.status==='oczekuje'?`<button class="sm pri" data-npok="${esc(p.id)}">Przyjmij do kartoteki</button><button class="sm" data-npoke="${esc(p.id)}">Przyjmij i popraw</button><button class="sm" data-npno="${esc(p.id)}">Odrzuć</button>`
   :p.status==='przyjęty'&&npcs.some(n=>n.id===p.npc)?`<button class="sm" data-npgo="${esc(p.npc)}">Pokaż w kartotece</button>`:''}<button class="sm" data-npx="${esc(p.id)}" title="Usuń propozycję z listy (NPC w kartotece zostaje)">usuń</button></div></article>`;
 return`<div class="npprops"><h3>Propozycje NPC od graczy ${pend.length?`<span class="badge warn">${pend.length} czeka</span>`:''}</h3>
  ${pend.length?pend.map(card).join(''):'<p class="mut">Wszystkie propozycje rozpatrzone.</p>'}
  ${done.length?`<details><summary>Rozpatrzone (${done.length})</summary>${done.map(card).join('')}</details>`:''}</div>`}
async function npAccept(p,edit){const r=await form(`Przyjąć „${p.name}”?`,[['reply','Komentarz dla gracza (opcjonalnie)','']]);if(!r||r==='del')return;
 const k='c:'+p.char,cn=npChar(p);
 const n={id:rid(),name:p.name,role:[p.role,p.rel&&`${p.rel} (${cn})`].filter(Boolean).join(' · '),faction:p.faction||'',where:p.where||'',status:'żyje',
  desc:[p.desc,p.how&&'Jak działa: '+p.how].filter(Boolean).join('\n\n'),secret:p.secret?`Od gracza ${p.by}: ${p.secret}`:'',
  att:{[k]:+p.att||0},hist:[{t:Date.now(),target:k,from:0,to:+p.att||0,why:`Znajomy z przeszłości postaci – propozycja gracza ${p.by}${p.rel?': '+p.rel:''}`}],src:{prop:p.id,char:p.char,by:p.by}};
 await putNpc(n);await S.put('nprop/'+p.id,{...p,status:'przyjęty',npc:n.id,reply:r.reply.trim()});toast(`„${p.name}” jest w kartotece NPC.`);
 if(edit)editNpc(npcs.find(x=>x.id===n.id)||n)}
async function npReject(p){const r=await form(`Odrzucić „${p.name}”?`,[['reply','Dlaczego? Gracz zobaczy ten komentarz','']]);if(!r||r==='del')return;
 await S.put('nprop/'+p.id,{...p,status:'odrzucony',reply:r.reply.trim()})}
$('#npL').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const id=b.dataset.npok||b.dataset.npoke||b.dataset.npno||b.dataset.npx,p=nprop.find(x=>x.id===id);
 if(b.dataset.npgo){const el=$(`#nL [data-npc="${CSS.escape(b.dataset.npgo)}"]`);if(el){el.scrollIntoView({behavior:'smooth',block:'center'});el.classList.add('flash');setTimeout(()=>el.classList.remove('flash'),1200)}return}
 if(!p)return;if(b.dataset.npok)return npAccept(p,false);if(b.dataset.npoke)return npAccept(p,true);if(b.dataset.npno)return npReject(p);
 if(b.dataset.npx&&await ask('Usunąć propozycję?',p.status==='przyjęty'?'NPC zostaje w kartotece, znika tylko propozycja (gracz też jej już nie zobaczy).':'Gracz nie zobaczy już tej propozycji.'))S.del('nprop/'+p.id)});
$('#npend').onclick=()=>{tab('adv',1);advTab('npc');setTimeout(()=>$('#npL').scrollIntoView({behavior:'smooth',block:'start'}),150)};


/* ---------- Kreator kart NPC ----------
   Mechanika jak dla postaci graczy: 4 cechy (k6–k12), umiejętności, wytrzymałość i odporność na stres z cech.
   Waga NPC: kluczowy – pełna karta i śledzenie obrażeń oraz stresu; typowy – cechy, 2–4 umiejętności, obrażenia;
   statysta – uproszczony: bez stresu, pada przy pierwszym obezwładnieniu, w walce może działać grupą. */
const TIERS={kluczowy:'Kluczowy – pełna karta, liczysz obrażenia i stres',typowy:'Typowy – cechy, 2–4 umiejętności, liczysz obrażenia',statysta:'Statysta – uproszczony, pada po pierwszym obezwładnieniu, działa grupą'};
// archetypy: cechy w kolejności Ciało, Refleks, Umysł, Psyche
const ARCH={
 'Cywil':['CCCC',{Percepcja:'D'},'telefon, trochę gotówki','typowy'],
 'Gangster uliczny':['BCDC',{'Walka Wręcz':'C',Strzelanie:'D',Impet:'D'},'nóż sprężynowy, tani pistolet','statysta'],
 'Ochroniarz korporacji':['BBCC',{Strzelanie:'C','Walka Wręcz':'C',Percepcja:'C',Opanowanie:'C'},'pistolet służbowy, pałka, kamizelka, krótkofalówka','typowy'],
 'Glina patrolowy':['BBCC',{Strzelanie:'C',Kierowanie:'C',Percepcja:'C',Charyzma:'D'},'pistolet, paralizator, kajdanki, kamizelka','typowy'],
 'Oddział szturmowy':['AABC',{Strzelanie:'B','Walka Wręcz':'B',Atletyka:'C',Opanowanie:'B',Percepcja:'C'},'karabin szturmowy, granaty, ciężki pancerz','typowy'],
 'Najemnik':['BACB',{Strzelanie:'B','Walka Wręcz':'C',Szybkość:'C',Opanowanie:'B'},'pistolet maszynowy, ostrze, lekki pancerz','typowy'],
 'Fixer / pośrednik':['CCBA',{Charyzma:'B',Empatia:'B',Wiedza:'C',Percepcja:'C'},'ukryty pistolet, szyfrowany komunikator, kontakty','kluczowy'],
 'Technik':['CBAC',{Technika:'B',Wiedza:'C',Kierowanie:'D'},'skrzynka narzędzi, skaner, dron naprawczy','typowy'],
 'Uliczny lekarz':['CBAC',{Wiedza:'B',Technika:'C',Empatia:'C',Opanowanie:'D'},'zestaw chirurgiczny, środki przeciwbólowe','typowy'],
 'Netrunner':['DBAB',{Technika:'A',Wiedza:'B',Opanowanie:'C',Percepcja:'D'},'deck, kabel, lekki pistolet','kluczowy'],
 'Korporacyjny menedżer':['CCBB',{Charyzma:'C',Wiedza:'C',Empatia:'C'},'drogi garnitur, służbowy samochód, ochrona','typowy'],
 'Nomada / kierowca':['BBCC',{Kierowanie:'B',Przetrwanie:'C',Strzelanie:'C',Technika:'D'},'strzelba, terenówka, narzędzia','typowy'],
 'Gwiazda sceny':['CCCA',{Charyzma:'A',Empatia:'C',Sprawność:'D'},'gitara lub mikrofon, fani, ochroniarz','kluczowy'],
 'Cyberpsychol':['AADD',{'Walka Wręcz':'A',Strzelanie:'B',Impet:'B',Wytrzymałość:'B'},'wszczepione ostrza, ciężka broń','kluczowy']};
const NAMES=['Ada','Bartek','Celina','Dario','Ewa','Filip','Gosia','Hubert','Iga','Jarek','Kira','Leon','Maja','Nikodem','Ola','Rita','Szymon','Tamara','Wiktor','Yuki','Zoe','Marco','Lena','Igor','Nadia','Kenji','Sven','Amir','Tess','Bruno'];
const NICKS=['Igła','Szczur','Neon','Bit','Kostka','Złom','Czarna','Lis','Duch','Wolt','Smok','Kruk','Mgła','Szkło','Chrom','Iskra','Zero','Rdza','Kobra','Piksel','Tygrys','Śruba','Sowa','Diesel'];
const SURN=['Nowak','Kowalska','Tanaka','Weber','Okafor','Silva','Kim','Ivanova','Duarte','Haas','Wójcik','Reyes'];
const pick=a=>a[Math.floor(Math.random()*a.length)];
const randName=()=>`${pick(NAMES)} „${pick(NICKS)}”${Math.random()<.5?' '+pick(SURN):''}`;
const ATK=Object.keys(ATTR);
const sheetOf=n=>n.sheet?{...n.sheet,attr:{...blank().attr,...(n.sheet.attr||{})},skills:n.sheet.skills||{}}:null;
const skAttr=s=>ATK.find(a=>SK[a].includes(s));

const G=window.NPCGEN;
function npcWizard(n){const s=sheetOf(n||{})||{tier:'typowy',attr:{Cialo:'C',Refleks:'C',Umysl:'C',Psyche:'C'},skills:{},gear:'',hitsMod:0,dmg:0,stress:0};
 const opt=(v,sel,empty)=>(empty?'<option value="">–</option>':'')+LV.slice().reverse().map(l=>`<option ${l===sel?'selected':''}>${l}</option>`).join('');
 $('#dlgT').textContent=n?'Karta NPC: '+n.name:'Nowy NPC z kreatora';
 $('#dlgB').innerHTML=`<div class="wiz">
  <div class="row" style="align-items:end"><div><label>Archetyp<select data-w="arch"><option value="">— własny —</option>${Object.keys(ARCH).map(a=>`<option>${esc(a)}</option>`).join('')}</select></label></div>
   <div class="f0"><button type="button" class="sm" data-w="rand">🎲 Losuj</button></div></div>
  <p class="mut" style="margin:4px 0 8px">Archetyp wpisuje cechy, umiejętności i sprzęt. „Losuj” dobiera archetyp, imię i lekko zmienia cechy. Wszystko możesz potem poprawić.</p>
  ${n?'':`<div class="ngen"><h4>Generator</h4>
   <div class="ngsel"><label>Frakcja / środowisko<select data-g="fac"><option value="">— dowolna —</option>${Object.entries(G.FACTIONS).map(([k,v])=>`<option value="${k}">${esc(v.l)}</option>`).join('')}</select></label>
   <label>Pochodzenie imienia<select data-g="ori"><option value="">— wg frakcji / losowo —</option><option value="mix">mieszane (losowe)</option>${Object.entries(G.ORIGINS).map(([k,v])=>`<option value="${k}">${esc(v)}</option>`).join('')}</select></label>
   <label>Płeć<select data-g="sex"><option value="">losowo</option><option value="m">mężczyzna</option><option value="f">kobieta</option></select></label>
   <label>Styl wyglądu<select data-g="sty"><option value="">— wg frakcji / losowo —</option>${Object.entries(G.STYLES).map(([k,v])=>`<option value="${k}">${esc(v.l)}</option>`).join('')}</select></label>
   <label>Wszczepy<select data-g="cy"><option value="">— wg frakcji —</option>${Object.entries(G.CYL).map(([k,v])=>`<option value="${k}">${esc(v)}</option>`).join('')}</select></label></div>
   <div class="tools"><button type="button" class="sm" data-g="all">🎲 Wszystko</button><button type="button" class="sm" data-g="name">🎲 Imię</button><button type="button" class="sm" data-g="look">🎲 Wygląd</button><button type="button" class="sm" data-g="cyb">🎲 Wszczepy</button></div>
   <p class="mut" style="margin:4px 0 0">„Wszystko” losuje imię, wygląd, wszczepy i dobiera archetyp pasujący do frakcji. Puste pola = los. Każdy wynik możesz poprawić ręcznie.</p></div>
  <label>Imię / ksywa<input data-w="name" value="${esc(randName())}"></label><label>Kim jest (rola)<input data-w="role"></label><label>Frakcja<input data-w="faction"></label>
  <label>Wygląd i opis<textarea data-w="desc" rows="6" placeholder="Ubiór, fryzura, tatuaże, zachowanie…"></textarea></label>
  <label>Wszczepy<textarea data-w="cyb" rows="2" placeholder="Np. chromowane paznokcie, cyberoko z przybliżeniem"></textarea></label>`}
  <label>Waga NPC<select data-w="tier">${Object.entries(TIERS).map(([k,v])=>`<option value="${k}" ${k===s.tier?'selected':''}>${esc(v)}</option>`).join('')}</select></label>
  <h4>Cechy</h4><div class="wattr">${ATK.map(a=>`<label>${ATTR[a]}<select data-wa="${a}">${attrOpts(s.attr[a])}</select></label>`).join('')}</div>
  <h4>Umiejętności <span class="mut" data-w="skc"></span></h4>
  <div class="wsk">${ATK.map(a=>`<div><b>${ATTR[a]}</b>${SK[a].map(k=>`<label>${esc(k)}<select data-ws="${esc(k)}">${opt(0,s.skills[k],1)}</select></label>`).join('')}</div>`).join('')}</div>
  <label>Sprzęt, broń, pancerz, wszczepy<textarea data-w="gear" rows="3">${esc(s.gear||'')}</textarea></label>
  <label>Modyfikator wytrzymałości (np. wszczepy, pancerz podskórny)<input data-w="hitsMod" type="number" value="${+s.hitsMod||0}"></label>
  <p class="wder" data-w="der"></p></div>`;
 const q=k=>$(`#dlgB [data-w="${k}"]`);
 const read=()=>({tier:q('tier').value,attr:Object.fromEntries(ATK.map(a=>[a,$(`#dlgB [data-wa="${a}"]`).value])),
  skills:Object.fromEntries($$('#dlgB [data-ws]').filter(e=>e.value).map(e=>[e.dataset.ws,e.value])),gear:q('gear').value,hitsMod:+q('hitsMod').value||0});
 const der=()=>{const r=read(),c={attr:r.attr,hitsMod:r.hitsMod,skills:r.skills},k=Object.keys(r.skills).length;
  q('der').innerHTML=`Wytrzymałość <b>${maxH(c)}</b> · odporność na stres <b>${maxS(c)}</b> · pula opanowania (CUF) <b>${cufPool(c).dice.join('')}</b>`;
  q('skc').textContent=`(${k}${r.tier!=='kluczowy'&&k>4?' – dla typowego NPC zwykle wystarczą 2–4':''})`};
 const apply=(name,jit)=>{const[at,sk,gear,tier]=ARCH[name];ATK.forEach((a,i)=>{let l=at[i];if(jit&&Math.random()<.3)l=Math.random()<.5?up(l):(dn(l)||l);$(`#dlgB [data-wa="${a}"]`).value=l});
  $$('#dlgB [data-ws]').forEach(e=>e.value=sk[e.dataset.ws]||'');q('gear').value=gear;q('tier').value=tier;if(q('role')&&!q('role').value)q('role').value=name;der()};
 $('#dlgB').onchange=e=>{if(e.target.dataset.w==='arch'&&e.target.value)apply(e.target.value);der()};
 const g=k=>$(`#dlgB [data-g="${k}"]`).value;let gsex='';
 const gName=()=>{const r=G.name({origin:g('ori')||'mix',sex:g('sex'),faction:g('fac')});gsex=r.sex;q('name').value=r.name};
 const gLook=()=>{const r=G.look({style:g('sty'),sex:g('sex')||gsex,faction:g('fac')});q('desc').value=r.text;return r};
 const gCyb=()=>{const F=G.FACTIONS[g('fac')],cat=catl.filter(e=>e.kind==='cyber'&&!e.hid&&e.n).map(e=>e.n);
  q('cyb').value=G.cyber(g('cy')||F?.cy||'auto',cat).join(', ')||'brak'};
 $('#dlgB').onclick=e=>{const t=e.target.closest('button');if(!t)return;const gk=t.dataset.g;
  if(t.dataset.w==='rand'){const a=pick(Object.keys(ARCH));q('arch').value=a;if(q('role'))q('role').value=a;apply(a,true);if(q('name'))gName();return}
  if(gk==='name')gName();if(gk==='look')gLook();if(gk==='cyb')gCyb();
  if(gk==='all'){gName();const F=G.FACTIONS[g('fac')],L=gLook(),a=F?G.pick(F.arch):L.arch;
   if(ARCH[a]){q('arch').value=a;q('role').value='';apply(a,true)}if(F)q('faction').value=F.l;gCyb()}};
 if(!n)$('#dlgB [data-g="fac"]').addEventListener('change',e=>{const F=G.FACTIONS[e.target.value];if(F)q('faction').value=F.l});
 der();dlg.returnValue='';dlg.showModal();
 return new Promise(r=>dlg.onclose=()=>{$('#dlgB').onchange=$('#dlgB').onclick=null;if(dlg.returnValue!=='ok')return r(null);
  const cy=q('cyb')?.value.trim(),sh={...s,...read()};if(cy&&cy!=='brak'&&!/wszczepy:/i.test(sh.gear))sh.gear=[sh.gear.trim(),'Wszczepy: '+cy].filter(Boolean).join('\n');
  r({sheet:sh,name:q('name')?.value.trim(),role:q('role')?.value.trim(),faction:q('faction')?.value.trim(),desc:q('desc')?.value.trim()||''})})}
async function npcFromWizard(n){const r=await npcWizard(n);if(!r)return;
 if(n)return putNpc({...n,sheet:r.sheet});
 if(!r.name)return info('Brak imienia','NPC musi mieć imię albo ksywę.');
 await putNpc({id:rid(),name:r.name,role:r.role,faction:r.faction,desc:r.desc,status:'żyje',att:{},hist:[],sheet:r.sheet});toast('NPC dodany – jego karta jest w kartotece.')}
function sheetHtml(n){const s=sheetOf(n);if(!s)return`<div class="tools"><button class="sm" data-nsh="${esc(n.id)}">+ Karta NPC (cechy i umiejętności)</button></div>`;
 const c={attr:s.attr,hitsMod:s.hitsMod,skills:s.skills},mh=maxH(c),ms=maxS(c),id=esc(n.id);
 return`<div class="nsheet"><div class="nsh"><h4>Karta</h4><span class="badge">${esc(s.tier)}</span></div>
  <div class="nat">${ATK.map(a=>`<button class="sm" data-nroll="${id}|${a}|" title="Rzuć: ${ATTR[a]}">${ATTR[a]} <b>${s.attr[a]}</b></button>`).join('')}</div>
  <div class="nsk">${Object.entries(s.skills).sort().map(([k,l])=>`<button class="sm" data-nroll="${id}|${skAttr(k)}|${esc(k)}" title="Rzuć: ${ATTR[skAttr(k)]} + ${esc(k)}">${esc(k)} <b>${l}</b></button>`).join('')||'<span class="mut">bez umiejętności</span>'}
   <button class="sm" data-ncuf="${id}" title="Test opanowania pod ostrzałem">CUF ${cufPool(c).dice.join('')}</button></div>
  ${s.tier!=='statysta'?`<div class="ntrack">Obrażenia <button class="sm" data-ndmg="${id}|-1">−</button> <b>${+s.dmg||0}/${mh}</b> <button class="sm" data-ndmg="${id}|1">+</button>
   ${s.tier==='kluczowy'?` · Stres <button class="sm" data-nstr="${id}|-1">−</button> <b>${+s.stress||0}/${ms}</b> <button class="sm" data-nstr="${id}|1">+</button>`:''}</div>`
   :`<div class="mut">Wytrzymałość ${mh} – statysty nie śledzisz; obezwładniony po prostu odpada.</div>`}
  ${s.gear?`<div class="ngear">${esc(s.gear)}</div>`:''}
  <div class="tools"><button class="sm" data-nsh="${id}">Edytuj kartę</button><button class="sm" data-ntok="${id}">Token na mapę</button></div></div>`}
async function npcRoll(n,a,sk,cuf){if(noTeam())return;const s=sheetOf(n),c={attr:s.attr,skills:s.skills};
 const r={mod:+$('#nMod').value||0,note:$('#nNote').value.trim()};
 const p=cuf?cufPool(c,+r.mod||0):pool(s.attr[a],sk?s.skills[sk]:'',+r.mod||0);
 try{const x=await rollPool(p);const e=await log({label:`${cuf?'CUF':ATTR[a]+(sk?' + '+sk:'')}${r.note?' – '+r.note:''}`,who:n.name,vals:x.vals,x:x.x,s:x.s,f:x.f,rt:x.rt});
  lastRoll=e;$('#push').disabled=false;showLast(e);toast(`${n.name}: ${e.s?e.s+' sukc.':'porażka'}${e.f?' · '+e.f+' fumbl'+(e.f===1?'':'e'):''} (wynik w dzienniku drużyny)`)}catch(err){toast('Rzut się nie udał – brak połączenia z serwerem.')}}
async function npcTokens(n){if(noTeam())return;const s=sheetOf(n),mh=maxH({attr:s.attr,hitsMod:s.hitsMod});
 const r=await form(`Token na mapę: ${n.name}`,[['count','Ile tokenów (np. grupa statystów)','1'],['name','Nazwa',n.name.replace(/\s*„.*”.*/,'')||n.name]]);if(!r||r==='del')return;
 const k=Math.max(1,Math.min(12,+r.count||1));
 for(let i=0;i<k;i++)await S.put(tp('toks/')+rid(),{name:k>1?`${r.name} ${i+1}`:r.name,max:mh,dmg:0,x:W-2-Math.floor(i/H),y:(1+toks.length+i)%H,color:'#6b6b8a',npc:n.id,side:'wróg',...npcCombat(s)});
 toast(`Na mapie drużyny ${team(TEAM).name}: ${k} token(y).`)}
$('#nGen').onclick=()=>npcFromWizard(null);
$('#nL').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset,get=id=>npcs.find(x=>x.id===id);
 if(d.nsh)return npcFromWizard(get(d.nsh));
 if(d.ntok)return npcTokens(get(d.ntok));
 if(d.ncuf)return npcRoll(get(d.ncuf),null,null,true);
 if(d.nroll){const[id,a,sk]=d.nroll.split('|');return npcRoll(get(id),a,sk)}
 const tr=d.ndmg||d.nstr;if(tr){const[id,v]=tr.split('|'),n=get(id),s=sheetOf(n),c={attr:s.attr,hitsMod:s.hitsMod},k=d.ndmg?'dmg':'stress',mx=d.ndmg?maxH(c):maxS(c);
  putNpc({...n,sheet:{...n.sheet,[k]:Math.max(0,Math.min(mx,(+s[k]||0)+ +v))}})}});

/* ---- relacje: tabela NPC × drużyny i postacie ---- */
function renderRel(){const tg=targets(),l=npcs.slice().sort((a,b)=>(a.name||'').localeCompare(b.name||''));
 if(!l.length||!tg.length){$('#relT').innerHTML=`<tr><td class="mut">${l.length?'Brak drużyn i postaci w grze.':'Najpierw dodaj NPC w zakładce „NPC”.'}</td></tr>`;return}
 const last=(n,k)=>(n.hist||[]).filter(h=>h.target===k).pop();
 $('#relT').innerHTML=`<thead><tr><th>NPC</th>${tg.map(t=>`<th>${t.html}</th>`).join('')}</tr></thead><tbody>${l.map(n=>`<tr><th><b>${esc(n.name)}</b><div class="mut">${esc(n.faction||n.role||'')}</div></th>${tg.map(t=>{
  const a=n.att||{},has=t.k in a,v=+a[t.k]||0,h=last(n,t.k),tr=h?(h.to>h.from?'▲':h.to<h.from?'▼':''):'';const[lb,c]=attL(v);
  return`<td><button class="cell${has?'':' none'}" style="--c:${c}" data-rel="${esc(n.id)}|${t.k}" title="${esc(h?.why||'Kliknij, by zmienić')}">${has?`${v>0?'+':''}${v} ${lb}`:'—'} <span class="tr">${tr}</span></button></td>`}).join('')}</tr>`).join('')}</tbody>`}
$('#relT').addEventListener('click',e=>{const b=e.target.closest('[data-rel]');if(!b)return;const[id,k]=b.dataset.rel.split('|');changeAtt(id,k,null)});

/* ---------- Przygoda: graficzne drzewo (mapa) ---------- */
let advMode=localStorage.getItem('advMode')||'map',gZoom=+(localStorage.getItem('advZoom')||1);
const SCOL=['#8f88b3','#f9f002','#05d9e8','#555a66'];
function setAdvMode(m){advMode=m;localStorage.setItem('advMode',m);$$('#pMode button').forEach(b=>b.classList.toggle('on',b.dataset.m===m));
 $('#pL').classList.toggle('hide',m!=='list');$('#pG').classList.toggle('hide',m!=='map');$('#pZoom').classList.toggle('hide',m!=='map');renderPlot()}
function renderGraph(hit){const W=236,H=84,GX=74,GY=18,GR=34,box=$('#pG');
 const nodes=[],edges=[];let y0=0,maxX=0;
 const place=(n,d,top)=>{const ch=advClosed.has(n.id)?[]:kids(n.id);let h=0;const cs=[];
  for(const k of ch){if(h)h+=GY;const r=place(k,d+1,top+h);cs.push(r);h+=r.h}
  h=Math.max(H,h);const y=top+h/2-H/2,x=d*(W+GX);maxX=Math.max(maxX,x+W);
  nodes.push({n,x,y,hidden:advClosed.has(n.id)?kids(n.id).length:0});for(const c of cs)edges.push({a:{x:x+W,y:y+H/2},b:{x:c.x,y:c.y+H/2},n:c.n});return{h,x,y,n}};
 for(const r of kids('')){const p=place(r,0,y0);y0+=p.h+GR}
 if(!nodes.length){box.innerHTML=`<p class="mut" style="padding:12px">${plot.length?'':'Pusto. Zacznij od „+ akt / wątek”, potem dodawaj sceny przyciskiem + na kafelku.'}</p>`;return}
 const Wt=maxX+20,Ht=y0,filt=!!hit;
 const path=e=>{const mx=(e.a.x+e.b.x)/2;return`M${e.a.x},${e.a.y} C${mx},${e.a.y} ${mx},${e.b.y} ${e.b.x-6},${e.b.y}`};
 box.innerHTML=`<div class="gsize" style="width:${Wt*gZoom}px;height:${Ht*gZoom}px"><div class="gcanvas" style="width:${Wt}px;height:${Ht}px;transform:scale(${gZoom})">
  <svg width="${Wt}" height="${Ht}" aria-hidden="true"><defs>${SCOL.map((c,i)=>`<marker id="ar${i}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${c}"/></marker>`).join('')}</defs>
  ${edges.map(e=>{const s=PSTAT.indexOf(e.n.status||'planowane');return`<path class="ge s${s}" d="${path(e)}" stroke="${SCOL[s]}" marker-end="url(#ar${s})"/>`}).join('')}</svg>
  ${nodes.map(({n,x,y,hidden})=>{const s=PSTAT.indexOf(n.status||'planowane'),pts=n.points||[],dn=pts.filter(p=>p.done).length,ac=attChangesFor(n.id).length,pub=n.worldId&&world.some(w=>w.id===n.worldId);
   return`<div class="gn s${s}${filt&&!hit(n)?' dim':''}" style="left:${x}px;top:${y}px;width:${W}px;height:${H}px;--sc:${SCOL[s]}" data-gn="${esc(n.id)}" tabindex="0" role="button" aria-label="${esc(n.title)} – edytuj">
    <div class="gt"><span class="badge kd">${esc(n.kind||'Scena')}</span><b>${esc(n.title||'bez nazwy')}</b></div>
    <div class="gm">${n.team?tchip(n.team):''}${n.day?`<span class="chip" style="--c:#f9f002">d.${esc(n.day)}</span>`:''}${n.where?`<span class="chip" style="--c:#9ff7ff">⌖ ${esc(n.where)}</span>`:''}${pts.length?`<span class="mut">✓${dn}/${pts.length}</span>`:''}${ac?`<span class="mut" title="zmiany relacji">⇄${ac}</span>`:''}${pub?'<span class="mut" title="Pokazane graczom">👁</span>':''}</div>
    <div class="gst">${esc(n.status||'planowane')}</div>
    <button class="sm gadd" data-add="${esc(n.id)}" title="Dodaj podpunkt" aria-label="Dodaj podpunkt">+</button><button class="sm gpub" data-pub="${esc(n.id)}" title="Pokaż graczom (wpis w Świecie)" aria-label="Pokaż graczom">👁</button>
    ${kids(n.id).length?`<button class="sm gtog" data-tog="${esc(n.id)}" title="${hidden?'Rozwiń':'Zwiń'}">${hidden?'+'+hidden:'−'}</button>`:''}
   </div>`}).join('')}
 </div></div>`}
$('#pG').addEventListener('click',e=>{const b=e.target.closest('button');
 if(b?.dataset.add)return editPlot(null,b.dataset.add);
 if(b?.dataset.pub)return showToPlayers('plot',plot.find(x=>x.id===b.dataset.pub));
 if(b?.dataset.tog){const id=b.dataset.tog;advClosed.has(id)?advClosed.delete(id):advClosed.add(id);saveClosed();return renderPlot()}
 const g=e.target.closest('[data-gn]');if(g)editPlot(plot.find(x=>x.id===g.dataset.gn))});
$('#pG').addEventListener('keydown',e=>{const g=e.target.closest('[data-gn]');if(g&&(e.key==='Enter'||e.key===' ')){e.preventDefault();editPlot(plot.find(x=>x.id===g.dataset.gn))}});
$$('#pMode button').forEach(b=>b.onclick=()=>setAdvMode(b.dataset.m));
const zoom=z=>{gZoom=Math.round(Math.max(.4,Math.min(1.6,z))*10)/10;localStorage.setItem('advZoom',gZoom);$('#gZ').textContent=Math.round(gZoom*100)+'%';renderPlot()};
$('#gZm').onclick=()=>zoom(gZoom-.1);$('#gZp').onclick=()=>zoom(gZoom+.1);$('#gZ').onclick=()=>zoom(1);
$('#gFit').onclick=()=>{const c=$('#pG .gcanvas');if(!c)return;zoom(Math.min(1,($('#pG').clientWidth-10)/c.offsetWidth))};

/* ---------- „Pokaż graczom”: NPC albo scena jako wpis w Świecie (bez sekretów MG) ---------- */
async function showToPlayers(type,o){if(!GM)return;const tl=teamList(),ex=o.worldId&&world.find(w=>w.id===o.worldId);
 const txt=type==='npc'?[o.role&&'Kim jest: '+o.role,o.faction&&'Frakcja: '+o.faction,o.where&&'Gdzie bywa: '+o.where,o.desc].filter(Boolean).join('\n')
  :[o.where&&'Miejsce: '+o.where,o.day&&'Dzień kampanii: '+o.day,o.result].filter(Boolean).join('\n');
 const r=await form(ex?'Zaktualizuj wpis w Świecie':'Pokaż graczom – nowy wpis w Świecie',[
  ['title','Nazwa widoczna dla graczy',ex?.title||o.name||o.title||''],['kind','Rodzaj',ex?.kind||(type==='npc'?'Postać niezależna':'Wydarzenie'),'select',KINDS],
  ['status','Stan',ex?.status||(type==='npc'?(o.status&&o.status!=='żyje'?o.status:''):''),],
  ['text','Co wiedzą gracze (sekrety i notatki MG nie są kopiowane – popraw tekst według uznania)',ex&&!ex.text.startsWith(txt)?ex.text:txt,'area'],
  ['vis','Widoczne tylko dla (nic nie zaznaczone = wszystkie drużyny)',ex?ex.vis||[]:(o.team?[o.team]:[]),'checks',tl.map(t=>[t.id,t.name])],
  ['why','Wpis do kroniki',ex?'MG uzupełnił informacje':'Bohaterowie dowiedzieli się o tym']]);
 if(!r||r==='del')return;if(!r.title.trim())return info('Brak nazwy','Wpis świata musi mieć nazwę.');
 const id=ex?.id||rid(),prev=ex?strip(ex):{hist:[]},by=o.team||'MG';
 await S.put('world/'+id,{...prev,title:r.title.trim(),kind:r.kind,status:r.status,text:r.text,vis:r.vis,lastTeam:by,
  hist:[...(prev.hist||[]),{t:Date.now(),team:by,text:r.why||'Ujawnione przez MG',day:team(by).day||''}].slice(-60)});
 chronAdd({team:by,entry:id,title:r.title.trim(),text:r.why||'Ujawnione przez MG',status:'zatwierdzona',gm:true});
 if(o.worldId!==id)await(type==='npc'?putNpc:putPlot)({...o,worldId:id});
 toast('Wpis jest w zakładce „Świat”.')}

/* ---------- Notatki: wspólna księga drużyny i prywatny notatnik ---------- */
let book=[],pnotes=[],bookEdit=null,bookPend=null,bookAdd=null,noteT=null,noteDirty=false,bookDirty=false;
const MAXTXT=150000;
const hue=s=>{let h=7;for(const c of String(s))h=(h*31+c.charCodeAt(0))%360;return h};
const canDel=b=>GM||b.by===ME?.id;
function renderBook(force){const ed=$('#bookL .bked');if(!force&&ed&&ed.contains(document.activeElement)&&/INPUT|TEXTAREA/.test(document.activeElement.tagName)){bookDirty=true;return}
 $('#bTeam').innerHTML=TEAM?tchip(TEAM):'';
 if(bookAdd&&book.some(b=>b.id===bookAdd)){bookAdd=null;$('#bookF').reset();toast('Dodano do księgi.')}
 if(bookPend){const c=book.find(b=>b.id===bookPend.id);if(!c||(c.rev||1)>bookPend.base)bookPend=null}
 const q=$('#bQ').value.toLowerCase(),l=book.filter(b=>!q||((b.title||'')+' '+(b.text||'')).toLowerCase().includes(q)).sort((a,b)=>(a.o||a.t)-(b.o||b.t));
 $('#bookL').innerHTML=!TEAM?'<p class="mut">Księga należy do drużyny – wybierz drużynę albo poproś MG o przydział.</p>':l.map(b=>{
  if(bookEdit?.id===b.id)return`<article class="bk bked" style="--h:${hue(b.by)}">
   ${bookEdit.conflict!=null?`<p class="err">Ktoś zmienił ten fragment, gdy go edytowałeś. Aktualna wersja jest niżej – połącz teksty i zapisz.</p><pre class="bconf">${esc(bookEdit.conflict)}</pre>`:''}
   <label>Tytuł (opcjonalnie)<input data-be="title" maxlength="120" value="${esc(bookEdit.title)}"></label>
   <label>Tekst<textarea data-be="text" rows="12">${esc(bookEdit.text)}</textarea></label>
   <div class="tools"><button class="pri sm" data-bsave="${esc(b.id)}">Zapisz</button><button class="sm" data-bx>Anuluj</button></div></article>`;
  const eds=b.eds||[],long=(b.text||'').length>1800;
  return`<article class="bk" style="--h:${hue(b.by)}">${b.title?`<h3>${esc(b.title)}</h3>`:''}
   <div class="bt${long?' long':''}">${esc(b.text)}</div>${long?'<button class="lnk" data-bmore>Pokaż całość</button>':''}
   <footer><span><span class="who" style="--h:${hue(b.by)}">✎ ${esc(b.byName||'?')}</span> ${fmtT(b.t)}</span>
   ${eds.length?`<span>· edytowali: ${eds.map(e=>`<span class="who" style="--h:${hue(e.uid)}">${esc(e.name)}</span> <span class="mut">${fmtT(e.t)}</span>`).join(', ')}</span>`:''}</footer>
   <div class="tools"><button class="sm" data-bed="${esc(b.id)}">Edytuj</button>${canDel(b)?`<button class="sm" data-bdel="${esc(b.id)}">Usuń</button>`:''}</div></article>`}).join('')
  ||'<p class="mut">Księga jest pusta. Dopisz pierwszy fragment poniżej – np. notatki z ostatniej sesji albo wklejony tekst z pliku.</p>';
 $('#bCount').textContent=book.length?`${book.length} fragm. · ${(n=>n<1000?n+' znaków':Math.round(n/1000)+' tys. znaków')(book.reduce((a,b)=>a+(b.text||'').length,0))}`:''}
$('#bookL').addEventListener('input',e=>{const k=e.target.dataset.be;if(k&&bookEdit)bookEdit[k]=e.target.value});
$('#bookL').addEventListener('focusout',()=>setTimeout(()=>{if(bookDirty&&!$('#bookL').contains(document.activeElement)){bookDirty=false;renderBook()}},50));
$('#bookL').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if('bmore' in d){b.previousElementSibling.classList.remove('long');b.remove();return}
 if(d.bed){const x=book.find(y=>y.id===d.bed);bookEdit={id:x.id,title:x.title||'',text:x.text||'',base:x.rev||1};bookDirty=false;renderBook(1);$('#bookL [data-be=text]')?.focus();return}
 if('bx' in d){bookEdit=null;bookDirty=false;return renderBook(1)}
 if(d.bsave){if(bookEdit.text.length>MAXTXT)return toast('Tekst jest za długi (limit ok. 150 tys. znaków na fragment).');
  bookPend={...bookEdit};bookEdit=null;bookDirty=false;send({op:'put',coll:tp('book'),id:bookPend.id,base:bookPend.base,doc:{title:bookPend.title,text:bookPend.text}});return renderBook(1)}
 if(d.bdel){const x=book.find(y=>y.id===d.bdel);if(await ask('Usunąć fragment?',`„${esc(x.title||(x.text||'').slice(0,60))}” zniknie z księgi drużyny.`))S.del(tp('book')+'/'+x.id)}});
function bookConflict(msg){if(!bookPend)return false;const c=book.find(b=>b.id===bookPend.id);
 bookEdit={...bookPend,base:c?.rev||1,conflict:/zmienił/.test(msg)&&c?c.text:null};bookPend=null;renderBook(1);return true}
$('#bookF').addEventListener('submit',e=>{e.preventDefault();if(noTeam())return;const f=e.target,text=f.text.value;
 if(!text.trim())return toast('Wpisz albo wklej tekst.');if(text.length>MAXTXT)return toast('Tekst jest za długi – podziel go na kilka fragmentów (limit ok. 150 tys. znaków).');
 bookAdd=rid();send({op:'put',coll:tp('book'),id:bookAdd,doc:{title:f.title.value.trim(),text}})});
async function readTxt(input){const f=input.files[0];input.value='';if(!f)return null;
 if(f.size>MAXTXT*2){toast('Plik jest za duży – limit ok. 150 tys. znaków.');return null}
 const text=await f.text();if(text.includes('\u0000'))return toast('To nie wygląda na plik tekstowy.'),null;return{text,name:f.name.replace(/\.[^.]+$/,'')}}
$('#bFile').onchange=async e=>{const t=await readTxt(e.target);if(!t)return;const ta=$('#bookF').text;ta.value=(ta.value?ta.value+'\n\n':'')+t.text;
 if(!$('#bookF').title.value)$('#bookF').title.value=t.name;toast('Wczytano plik – sprawdź tekst i kliknij „Dodaj do księgi”.')};
function download(name,text){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));a.download=name;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)}
const fname=s=>String(s).replace(/[^\p{L}\d]+/gu,'-').replace(/^-|-$/g,'').slice(0,40)||'notatki';
$('#bDown').onclick=()=>{if(!book.length)return toast('Księga jest pusta.');
 download(`ksiega-${fname(GAME?.name)}-${fname(team(TEAM).name)}.txt`,book.slice().sort((a,b)=>(a.o||a.t)-(b.o||b.t)).map(b=>`${b.title?'## '+b.title+'\n':''}[wpisał: ${b.byName} ${fmtT(b.t)}${(b.eds||[]).length?'; edytowali: '+b.eds.map(e=>e.name).join(', '):''}]\n${b.text}`).join('\n\n----------\n\n'))};
$('#bQ').oninput=()=>renderBook();

function renderNotes(){const mine=pnotes.find(n=>n.id===ME?.id);
 if(document.activeElement!==$('#myNote')&&!noteDirty){$('#myNote').value=mine?.text||'';$('#myNoteS').textContent=mine?'zapisano '+fmtT(mine.t):''}
 if(!GM)return;const pl=members.filter(m=>!m.gm),v=$('#pnWho').value;
 $('#pnWho').innerHTML=pl.map(m=>{const n=pnotes.find(x=>x.id===m.id);return`<option value="${esc(m.id)}" ${m.id===v?'selected':''}>${esc(m.login)}${n?` (${Math.round((n.text||'').length/100)/10} tys. zn.)`:' – brak notatek'}</option>`}).join('')||'<option value="">— brak graczy —</option>';
 const n=pnotes.find(x=>x.id===$('#pnWho').value);
 $('#pnView').textContent=n?.text||'Ten gracz nie ma jeszcze notatek.';$('#pnT').textContent=n?'ostatnia zmiana '+fmtT(n.t):''}
function saveNote(){clearTimeout(noteT);if(!noteDirty||!GAME)return;const t=$('#myNote').value;
 if(t.length>MAXTXT){$('#myNoteS').textContent='za długie – limit ok. 150 tys. znaków, nie zapisano';return}
 noteDirty=false;S.put('pnotes/'+ME.id,{text:t});$('#myNoteS').textContent='zapisano '+fmtT(Date.now())}
$('#myNote').oninput=()=>{noteDirty=true;$('#myNoteS').textContent='zapisuję…';clearTimeout(noteT);noteT=setTimeout(saveNote,1500)};
$('#myNote').onblur=saveNote;
$('#nFile').onchange=async e=>{const t=await readTxt(e.target);if(!t)return;const ta=$('#myNote');ta.value=(ta.value?ta.value+'\n\n':'')+t.text;noteDirty=true;saveNote()};
$('#nDown').onclick=()=>download(`moje-notatki-${fname(GAME?.name)}.txt`,$('#myNote').value);
$('#pnWho').onchange=()=>renderNotes();
$('#pnDown').onclick=()=>{const n=pnotes.find(x=>x.id===$('#pnWho').value);if(n)download(`notatki-${fname(members.find(m=>m.id===n.id)?.login)}.txt`,n.text||'')};
addEventListener('beforeunload',saveNote);

/* ---------- efekty ekranu (ustawia MG) ---------- */
function renderFx(){const f={...FX.DEF,...(GAME?.fx||{})};
 $('#fxGlitch').checked=f.glitch;$('#fxEvery').value=f.every;$('#fxEveryO').textContent=f.every;$('#fxEvery').disabled=!f.glitch;
 $('#fxScan').value=f.scan;$('#fxScanO').textContent=f.scan+'%';$('#fxSpark').checked=f.spark;$('#fxMatrix').checked=f.matrix;$('#fxCalm').checked=FX.calm;
 $('#fxInfo').textContent=GM?'':`MG ustawił: zakłócenia ${f.glitch?'co ok. '+f.every+' min':'wyłączone'}, paski CRT ${f.scan}%, iskry ${f.spark?'włączone':'wyłączone'}, ładowanie widoku ${f.matrix?'włączone':'wyłączone'}.`}
const fxSend=fx=>{if(GM)send({op:'gameFx',game:GAME?.id,fx})};
$('#fxGlitch').onchange=e=>fxSend({glitch:e.target.checked});
$('#fxEvery').oninput=e=>{$('#fxEveryO').textContent=e.target.value};$('#fxEvery').onchange=e=>fxSend({every:+e.target.value});
$('#fxScan').oninput=e=>{$('#fxScanO').textContent=e.target.value+'%';FX.apply({...GAME?.fx,scan:+e.target.value})};$('#fxScan').onchange=e=>fxSend({scan:+e.target.value});
$('#fxSpark').onchange=e=>fxSend({spark:e.target.checked});$('#fxMatrix').onchange=e=>fxSend({matrix:e.target.checked});
let fxNowT=0;$('#fxNow').onclick=()=>{if(Date.now()-fxNowT<3000)return;fxNowT=Date.now();send({op:'glitchNow',game:GAME?.id})};
$('#fxCalm').onchange=e=>FX.setCalm(e.target.checked);

/* ---------- start ---------- */
fillSelects();attachGlobal();attach();
let verT='';
{const h=location.hash.slice(1),m=h.match(/^gra-([\w-]+)$/),tk=h.match(/^(potwierdz|reset)=([\w-]{20,100})$/);if(m)wantGame=m[1];
 else if(tk){try{history.replaceState(null,'',location.pathname)}catch(e){}if(tk[1]==='reset')resetT=tk[2];else verT=tk[2]}
 else if(MSG[h]){setTimeout(()=>{if(h.startsWith('blad'))$('#authE').textContent=MSG[h];toast(MSG[h])},50);try{history.replaceState(null,'',location.pathname)}catch(e){}}
 else if(h==='nowe-konto'){try{history.replaceState(null,'',location.pathname)}catch(e){}}}
if(DEMO){wantGame=DEMO.game;document.documentElement.dataset.pokaz='1';connect()}else if(location.pathname==='/demo'){/* demo.js zakłada pokaz */}else if(verT)verifyLink(verT);else showAuth();
// link z listu otwarty w karcie, w której gra już działa – zmienia się tylko #, więc przeładuj
addEventListener('hashchange',()=>{if(/^#(potwierdz|reset)=/.test(location.hash))location.reload()});
/* ---------- pojazdy i miejscówki: wytrzymałość, pancerz, bagażniki i schowki ----------
   Dostęp pilnuje serwer (kolekcja stash): prywatne – tylko właściciel; drużyna – wszyscy z drużyny; wybrani gracze.
   Zamknięty schowek otwiera tylko jego właściciel (i MG). Rzeczy przenosi się między kartą postaci a schowkiem. */
var stashes=stashes||[],stOpen=stOpen||new Set(),stChar=stChar||'';
const VPRE={
 'Motocykl':{hp:3,ap:0,as:0,ar:0,spd:180,seats:2,cap:20,zw:'A',pz:''},
 'Samochód osobowy':{hp:6,ap:2,as:1,ar:1,spd:160,seats:5,cap:300,zw:'B',pz:'D'},
 'Furgonetka':{hp:7,ap:1,as:1,ar:1,spd:130,seats:3,cap:1200,zw:'C',pz:'D'},
 'Pickup terenowy':{hp:8,ap:2,as:1,ar:1,spd:140,seats:5,cap:800,zw:'C',pz:'D'},
 'Opancerzony SUV':{hp:10,ap:4,as:3,ar:3,spd:150,seats:6,cap:400,zw:'C',pz:'B'},
 'Ciężarówka':{hp:12,ap:2,as:2,ar:2,spd:100,seats:3,cap:8000,zw:'D',pz:'C'},
 'AV – latający pojazd':{hp:9,ap:3,as:2,ar:2,spd:300,seats:4,cap:300,zw:'B',pz:'C'},
 'Transporter opancerzony':{hp:16,ap:8,as:6,ar:5,spd:90,seats:10,cap:1000,zw:'D',pz:'A'}};
const SHARE={private:'🔒 prywatne – tylko właściciel',team:'👥 cała drużyna',list:'👤 wybrani gracze'};
const SIDE={ap:'przód',as:'boki',ar:'tył'};
const stOwn=s=>GM||s.owner===ME?.id;
const boxOpen=b=>!b.hidden&&(!b.lock||b.owner===ME?.id||GM);
const myChars=()=>chars.filter(c=>editable(c)&&GAME&&c.game===GAME.id);
function stCharNow(){const l=myChars();if(!l.some(c=>c.id===stChar))stChar=(l.find(c=>c.id===cur)||l.find(mineC)||l[0])?.id||'';return byId(stChar)}
function stShareTxt(s){if(s.share==='team')return`👥 drużyna ${esc(team(s.team)?.name||'')}`;if(s.share==='list')return'👤 '+(s.allow||[]).map(u=>esc(members.find(m=>m.id===u)?.login||'?')).join(', ');return'🔒 prywatne'}
function renderStash(){const el=document.querySelector('#stL');if(!el||!stReady)return;const c=stCharNow(),l=myChars();
 const cs=document.querySelector('#stC');const h=l.map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')||'<option value="">— brak postaci —</option>';if(cs.innerHTML!==h)cs.innerHTML=h;cs.value=stChar;
 const list=stashes.slice().sort((a,b)=>(a.kind===b.kind?0:a.kind==='veh'?-1:1)||(a.name||'').localeCompare(b.name||'','pl'));
 const ae=document.activeElement;if(ae&&el.contains(ae)&&ae.tagName==='SELECT')return;
 el.innerHTML=list.length?list.map(s=>stCard(s,c)).join(''):`<p class="mut">Nie ma jeszcze pojazdów ani miejscówek. Dodaj swój wóz albo kryjówkę – albo bazę dla całej drużyny.</p>`}
function stCard(s,c){const v=s.veh,own=stOwn(s),wt=b=>b.items.reduce((n,i)=>n+(i.w?wtOf(i.w)*i.q:0),0);
 const opts=c?[...(c.items||[]).map((t,i)=>`<option value="i:${i}">${esc(t.n)}${+t.q>1?` ×${esc(t.q)}`:''}</option>`),...(c.cb?.w||[]).map((w,i)=>`<option value="w:${i}">⚔ ${esc(w.n)}</option>`)].join(''):'';
 const box=b=>{if(!boxOpen(b))return`<div class="stbox lock"><b>🔒 ${esc(b.n)}</b> <span class="mut">– zamknięty schowek gracza ${esc(mName(b.owner))}. Zawartość widzi tylko on${GM?'':' i MG'}.</span></div>`;
  const mine=b.owner===ME?.id,kg2=wt(b);
  return`<div class="stbox"><div class="stbh"><b>${b.lock?'🔒':'📦'} ${esc(b.n)}</b> <span class="mut">${b.lock?'zamknięty – tylko '+esc(mName(b.owner)):'otwarty – każdy z dostępem bierze, co chce'}${kg2?` · broń ${esc(kg(kg2))}`:''}</span>
   <span class="f1"></span>${mine||GM||s.owner===ME?.id?`<button class="sm" data-sa="box|${esc(s.id)}|${esc(b.id)}" title="Nazwa, zamknięcie, usunięcie">⚙</button>`:''}</div>
   ${b.items.length?`<table class="sttab">${b.items.map((it,i)=>`<tr><td>${it.w?'⚔ ':''}<b>${esc(it.n)}</b>${it.note?` <span class="mut">${esc(it.note)}</span>`:''}</td><td class="q">×${esc(it.q)}</td>
    <td class="b"><button class="sm" data-sa="take|${esc(s.id)}|${esc(b.id)}|${i}" ${c?'':'disabled'} title="Przenieś do karty postaci">⬅ weź</button><button class="sm" data-sa="drop|${esc(s.id)}|${esc(b.id)}|${i}" title="Wyrzuć / zużyj bez brania">×</button></td></tr>`).join('')}</table>`:'<p class="mut">Pusto.</p>'}
   <div class="tools">${c&&opts?`<select data-sp="${esc(s.id)}|${esc(b.id)}">${opts}</select><button class="sm pri" data-sa="put|${esc(s.id)}|${esc(b.id)}" title="Przenieś z karty postaci do schowka">odłóż ➡</button>`:''}<button class="sm" data-sa="add|${esc(s.id)}|${esc(b.id)}">+ wpisz rzecz</button></div></div>`};
 const meter=v?`<div class="meter" data-sm="${esc(s.id)}" title="Kliknij kwadracik, żeby zaznaczyć uszkodzenie">${Array.from({length:v.hp},(_, i)=>`<i class="${i<v.dmg?'x':''}" data-i="${i}"></i>`).join('')}</div>`:'';
 const open=stOpen.has(s.id);
 return`<details class="card stcard" data-st="${esc(s.id)}" ${open?'open':''}><summary><span class="sti">${s.kind==='veh'?'🚗':'🏠'}</span><span class="stn"><b>${esc(s.name)}</b><small class="mut">${esc(s.type||(s.kind==='veh'?'pojazd':'miejscówka'))}${s.where?' · '+esc(s.where):''} · właściciel ${esc(s.ownerLogin||'?')}</small></span>
  ${v?`<span class="chip ${v.dmg>=v.hp?'bad':v.dmg?'warn':'ok'}">${v.dmg>=v.hp?'unieruchomiony':`wytrz. ${v.hp-v.dmg}/${v.hp}`}</span>`:''}<span class="chip">${stShareTxt(s)}</span></summary>
  ${s.desc?`<p>${esc(s.desc)}</p>`:''}
  ${v?`<div class="stveh"><div><label>Wytrzymałość ${v.hp-v.dmg}/${v.hp}</label>${meter}</div>
   <div><label>Zwrotność</label><b>${esc(v.zw||'C')}</b></div><div><label>Pancerz pojazdu</label><b>${v.pz?esc(v.pz)+' (2 kości)':'brak'}</b></div><div><label>Pancerz (strony)</label><b>przód ${v.ap} · boki ${v.as} · tył ${v.ar}</b></div><div><label>Prędkość</label><b>${v.spd} km/h</b></div><div><label>Miejsca</label><b>${v.seats}</b></div><div><label>Ładowność</label><b>${v.cap} kg</b></div>
   <div class="tools"><button class="sm" data-sa="hit|${esc(s.id)}">💥 trafienie</button><button class="sm" data-sa="fix|${esc(s.id)}" ${v.dmg&&c?'':'disabled'}>🔧 naprawa</button></div></div>`:''}
  ${s.kind==='loc'?secHtml(s):''}
  ${(s.boxes||[]).map(box).join('')}
  <div class="tools"><button class="sm" data-sa="nbox|${esc(s.id)}">+ ${s.kind==='veh'?'schowek':'szafka / składzik'}</button>${own?`<button class="sm" data-sa="ed|${esc(s.id)}">✏ ustawienia i dostęp</button><button class="sm" data-sa="del|${esc(s.id)}">🗑 usuń</button>`:''}</div></details>`}
/* ---------- system zabezpieczeń miejscówki (tabele i ceny: public/zabezpieczenia.js, 1:1 z dokumentu grupy) ----------
   Właściciel (i MG) projektuje system: centralka, pamięć, monitory, kamery, czujniki, kable. Program liczy cenę i Montaż
   (jeden Montaż = jeden sukces w teście budowania i 1/2 h pracy). Test budowania może rzucać każdy z dostępem do miejsca. */
const zE=n=>(+n||0).toLocaleString('pl')+' e$';
const zLev=(hw,sw)=>[hw?`sprz. +${hw}`:'',sw?`sys. +${sw}`:''].filter(Boolean).join(' · ')||'—';
const zElN=e=>e.k==='own'?e.nm:e.k==='tur'?ZAB.TUR[e.t].n:(e.k==='cam'?ZAB.CAM:ZAB.SEN)[e.t].n;
const zIco=e=>e.k==='cam'?'📷':e.k==='sen'?'📡':e.k==='tur'?'🎯':'🔧';
const zFeat=f=>`${ZAB.FEAT[f]} (${ZAB.FEAT_P[f]} e$)`;
// wieżyczka: niezawodność i trafione elementy (dwa trafienia w ten sam element niszczą go)
const zTur=e=>{const cnt={};e.hit.forEach(h=>cnt[h]=(cnt[h]||0)+1);return`<div class="mut">${esc(ZAB.TUR[e.t].par)}${e.bg?` · BG ${esc(e.bg)}`:''} · niezawodność <b class="${e.rel?'':'warn'}">${e.rel}/${ZAB.DRON_REL}</b>${e.rel?'':' – <b>dron zniszczony</b>'}${e.hit.length?`<br>trafienia: ${Object.entries(cnt).map(([k,n])=>`${esc(k)}${n>1?' ×'+n+' (zniszczone)':''}`).join(', ')}`:''}</div>`};
const zHand=' <span class="chip" title="Wartość wpisana ręcznie">✍ ręcznie</span>';
function secHtml(s){const sec=s.sec,own=stOwn(s),id=esc(s.id);
 if(!sec||(!sec.cen&&!(sec.els||[]).length))return`<div class="stsec"><b>🛡️ System zabezpieczeń</b> <span class="mut">brak${own?' – kamery, czujniki i centralka utrudnią włamanie':''}</span>${own?` <button class="sm" data-sa="sec|${id}">🛡️ zaprojektuj system</button>`:''}</div>`;
 const z=ZAB.calc(sec),st=z.built?['ok','✅ zbudowany']:['warn',`🚧 w trakcie budowy – Montaż ${Math.min(sec.done,z.montaz)}/${z.montaz}`],c=ZAB.CEN[sec.cen],H=k=>z.hand.includes(k)?zHand:'';
 return`<div class="stsec"><div class="stbh"><b>🛡️ System zabezpieczeń</b> <span class="chip ${st[0]}">${st[1]}</span>${sec.off?' <span class="chip bad">⏻ wyłączony</span>':''}<span class="f1"></span></div>
  <div class="stveh"><div><label>Centralka</label><b>${c?esc(c.n):'brak'}</b></div><div><label>Zabezpieczenie centralki</label><b>${zLev(z.cenHw,z.cenSw)}</b>${H('hw')||H('sw')}</div>
   <div><label>System sterujący</label><b>${esc(ZAB.CTL[sec.ctl].n)}</b></div><div><label>Punkty</label><b>${z.camN} kamer · ${z.senN} czujników${z.turN?` · ${z.turN} wieżyczek`:''}${z.ownN?` · ${z.ownN} własnych`:''}</b></div>
   <div><label>Pamięć</label><b>${z.memU} MEM</b></div><div><label>Montaż</label><b>${z.montaz} (${String(z.hours).replace('.',',')} h pracy)</b>${H('montaz')}</div>
   <div><label>Koszt</label><b>${zE(z.price)}</b>${H('price')}${z.price?` <span class="mut">zapłacono ${zE(sec.paid)}</span>`:''}</div></div>
  ${sec.ctl||sec.dsz?`<p class="mut">${sec.ctl?`System sterujący rozpoznaje: ${Object.entries(ZAB.CTL[sec.ctl].roz).map(([k,v])=>`${esc(ZAB.ROZ[k])} <b>${v}</b>`).join(', ')}.`:''}${sec.dsz?' Centralka ma deszyfrator.':''}</p>`:''}
  ${sec.els.length?`<table class="sttab">${sec.els.map(e=>`<tr><td>${zIco(e)} <b>${esc(zElN(e))}</b> <span class="mut">Mod${e.m} ${ZAB.MOD_TXT[e.m]}${e.k==='own'&&!e.pt?', nie jest punktem':''}</span>${e.n?` – ${esc(e.n)}`:''}${e.p!==null||e.mm!==null?zHand:''}${e.f.length?`<div class="mut">${e.f.map(f=>esc(ZAB.FEAT[f])).join(', ')}</div>`:''}${e.k==='tur'?zTur(e):''}</td><td>${e.k==='tur'?(own||GM)&&e.rel?`<button class="sm" data-sa="sech|${id}|${esc(e.id)}" title="Trafienie w drona: k10 w tabeli uszkodzeń">💥 trafienie</button>`:'':zLev(e.hw,e.sw)}</td></tr>`).join('')}</table>`:''}
  ${z.warn.length?`<p class="warn">⚠ ${z.warn.map(esc).join('<br>⚠ ')}</p>`:''}
  <div class="tools">${!z.built&&!sec.off&&!z.ready?`<button class="sm" data-sa="secb|${id}" title="Test budowania: każdy sukces to jeden Montaż i 1/2 h pracy">🔨 test budowania</button>`:''}
   ${own?`<button class="sm" data-sa="secst|${id}" title="Tryb systemu: w trakcie budowy albo zbudowany">${z.built?'🚧 przełącz na „w trakcie budowy”':'✅ oznacz jako zbudowany'}</button><button class="sm" data-sa="sec|${id}">✏ projekt systemu</button><button class="sm" data-sa="secr|${id}" title="Ręczna edycja wszystkiego: tryb, Montaż, cena, poziomy zabezpieczeń każdego elementu">✍ edycja ręczna</button>${sec.paid<z.price?`<button class="sm" data-sa="secp|${id}">💰 zapłać ${zE(z.price-sec.paid)}</button>`:''}<button class="sm" data-sa="seco|${id}">${sec.off?'⏻ włącz':'⏻ wyłącz'}</button>`:''}</div></div>`}
const zLv=(T,cur,lab)=>Array.from({length:Math.max(T.length,cur+1)},(_,j)=>[j,j?`${lab} +${j}${T[j]!==undefined?` (${T[j]} e$)`:' (spoza tabeli)'}`:`${lab} brak`]);
function secForm(w){const o=(v,l,cur)=>`<option value="${v}" ${String(v)===String(cur)?'selected':''}>${esc(l)}</option>`,num=(k,v,max=99)=>`<input type="number" min="0" max="${max}" data-z="${k}" value="${v}" style="width:80px">`;
 const typ=[...Object.entries(ZAB.CAM).map(([k,v])=>['cam:'+k,'📷 '+v.n]),...Object.entries(ZAB.SEN).map(([k,v])=>['sen:'+k,'📡 '+v.n])];
 return`<p class="mut">Budowa systemu: dobierz peryferia (kamery i czujniki), centralkę i pamięć. Każda kamera i każdy czujnik to jeden <b>punkt</b>. Jeden Montaż to jeden sukces w teście budowania i 1/2 h pracy.</p>
 <h4>Centralka</h4><div class="zrow"><label>Model<select data-z="cen">${o(0,'brak',w.cen)}${Object.entries(ZAB.CEN).map(([k,c])=>o(k,`${c.n} – ${c.z&&c.p?`${c.z}/${c.p} e$ za punkt zdalny/przewodowy`:`${c.z||c.p} e$ za punkt`} · Montaż ${c.m} · ${c.p2}`,w.cen)).join('')}</select></label>
  <label>Zabezpieczenie systemowe<select data-z="sw">${ZAB.CEN_SW.map((p,i)=>o(i,i?`+${i} (+${p}% ceny centralki)`:'brak',w.sw)).join('')}</select></label>
  <label>System sterujący / dozorujący<select data-z="ctl">${ZAB.CTL.map((c,i)=>o(i,`${c.n}${c.hw?` (+${c.hw} zab. sprz.)`:''}${c.m?` · Montaż ${c.m}`:''} · +${c.pct}%`,w.ctl)).join('')}</select></label>
  <label class="zf" style="align-self:end"><input type="checkbox" data-zc="dsz" ${w.dsz?'checked':''}> Deszyfrator (100 e$ za punkt)</label>
  <label>Moduły pamięci (po 10 MEM, 200 e$, Montaż 2)${num('mem',w.mem,100)}</label></div>
 ${w.ctl?`<p class="mut">${esc(ZAB.CTL[w.ctl].n)} – ${Object.entries(ZAB.CTL[w.ctl].roz).map(([k,v])=>`${esc(ZAB.ROZ[k])} ${v}`).join(', ')}. Zabezpieczenie sprzętowe centralki daje tylko system sterujący (Konstrukt +1, Szczątkowa AI +2).</p>`:''}
 <h4>Monitory</h4><div class="zrow">${Object.entries(ZAB.MON).map(([k,m])=>`<label>${esc(m.n)} – ${m.price} e$, Montaż ${m.m}${num('mon.'+k,w.mon[k],20)}</label>`).join('')}</div>
 <h4>Kamery, czujniki, wieżyczki i własne elementy</h4><table class="sttab ztab">${w.els.map((e,i)=>e.k==='tur'?`<tr><td>🎯 <select data-ze="${i}|tt">${Object.entries(ZAB.TUR).map(([k,t])=>o(k,`${t.n} – ${t.price} e$`,e.t)).join('')}</select></td>
  <td>${ZAB.MOD_TXT[e.m]} · ARM ${ZAB.TUR[e.t].arm}</td><td colspan="2"><select data-ze="${i}|bg" title="Broń główna">${o('','broń główna: wybierz',e.bg)}${Object.entries(ZAB.BG).map(([k,b])=>o(k,`BG ${b.n} – ${b.price} e$`,e.bg)).join('')}</select></td>
  <td><input data-ze="${i}|n" value="${esc(e.n)}" placeholder="gdzie (np. dach)" maxlength="60"></td><td><button type="button" class="sm" data-zdel="${i}" title="Usuń">×</button></td></tr>
  <tr><td colspan="6" class="mut">Dron stacjonarny, jeden punkt. Niezawodność 5, każde uszkodzenie −1, przy 0 zniszczony. Dokument nie podaje Montażu wieżyczki – wpisz go w „✍ edycja ręczna”.</td></tr>`:e.k==='own'?`<tr><td>🔧 <input data-ze="${i}|nm" value="${esc(e.nm)}" placeholder="nazwa elementu" maxlength="60" style="width:150px"></td>
  <td><select data-ze="${i}|m">${o(1,'Mod1 zdalny',e.m)}${o(2,'Mod2 przewodowy',e.m)}</select> <label class="zf"><input type="checkbox" data-ze="${i}|pt" ${e.pt?'checked':''}>punkt</label></td>
  <td>cena <input type="number" min="0" data-ze="${i}|p" value="${e.p??''}" placeholder="0" style="width:80px"> Montaż <input type="number" min="0" data-ze="${i}|mm" value="${e.mm??''}" placeholder="0" style="width:60px"></td>
  <td>sprz. <input type="number" min="0" max="20" data-ze="${i}|hw" value="${e.hw}" style="width:50px"> sys. <input type="number" min="0" max="20" data-ze="${i}|sw" value="${e.sw}" style="width:50px"></td>
  <td><input data-ze="${i}|n" value="${esc(e.n)}" placeholder="gdzie (np. wejście)" maxlength="60"></td><td><button type="button" class="sm" data-zdel="${i}" title="Usuń">×</button></td></tr>`:`<tr><td><select data-ze="${i}|t">${typ.map(([v,l])=>o(v,l,e.k+':'+e.t)).join('')}</select></td>
  <td><select data-ze="${i}|m">${o(1,`Mod1 zdalny – ${(e.k==='cam'?ZAB.CAM:ZAB.SEN)[e.t][1]} e$`,e.m)}${o(2,`Mod2 przewodowy – ${(e.k==='cam'?ZAB.CAM:ZAB.SEN)[e.t][2]} e$`,e.m)}</select></td>
  <td><select data-ze="${i}|hw" title="Zabezpieczenie sprzętowe">${zLv(ZAB.EL_HW,e.hw,'sprz.').map(([j,l])=>o(j,l,e.hw)).join('')}</select></td>
  <td><select data-ze="${i}|sw" title="Zabezpieczenie systemowe">${zLv(ZAB.EL_SW,e.sw,'sys.').map(([j,l])=>o(j,l,e.sw)).join('')}</select></td>
  <td><input data-ze="${i}|n" value="${esc(e.n)}" placeholder="gdzie (np. wejście)" maxlength="60"></td><td><button type="button" class="sm" data-zdel="${i}" title="Usuń">×</button></td></tr>
  ${e.k==='cam'?`<tr><td colspan="6" class="mut">${Object.entries(ZAB.FEAT).map(([k,l])=>`<label class="zf" title="${esc(ZAB.FEAT_D[k]||'')}"><input type="checkbox" data-zf="${i}|${k}" ${e.f.includes(k)?'checked':''}>${esc(zFeat(k))}</label>`).join('')}</td></tr>`:''}`).join('')}</table>
 <div class="tools"><button type="button" class="sm" data-zadd="cam">+ kamera</button><button type="button" class="sm" data-zadd="sen">+ czujnik</button><button type="button" class="sm" data-zadd="tur">+ wieżyczka</button><button type="button" class="sm" data-zadd="own" title="Element spoza tabel – nazwę, cenę i Montaż wpisujesz sam">+ własny element</button></div>
 <h4>Osprzęt (cena za punkt)</h4><div class="zrow">${Object.entries(ZAB.CAB).map(([k,c])=>`<label>${esc(c.n)} – ${c.price} e$ za punkt, Montaż ${c.m}${num('cab.'+k,w.cab[k],500)}</label>`).join('')}</div>
 <div id="zSum"></div>`}
function secSum(w){const z=ZAB.calc(w),H=k=>z.hand.includes(k)?zHand:'';return`<h4>Podsumowanie</h4><table class="sttab">${z.rows.map(r=>`<tr><td>${esc(r.n)}${r.hand?zHand:''}</td><td>${zE(r.price)}</td><td class="mut">${r.m?'Montaż '+r.m:''}</td></tr>`).join('')}
 ${z.hand.includes('price')||z.hand.includes('montaz')?`<tr class="mut"><td>Wyliczone z tabel</td><td>${zE(z.priceT)}</td><td>Montaż ${z.montazT}</td></tr>`:''}
 <tr><td><b>Razem</b></td><td><b>${zE(z.price)}</b>${H('price')}</td><td><b>Montaż ${z.montaz}</b>${H('montaz')} <span class="mut">(${String(z.hours).replace('.',',')} h)</span></td></tr></table>
 <p>Punkty: ${z.ptsZ} zdalnych, ${z.ptsP} przewodowych · zabezpieczenie centralki: <b>${zLev(z.cenHw,z.cenSw)}</b>${H('hw')||H('sw')} · tryb: <b>${ZAB.ST[z.st]}</b></p>${z.warn.length?`<p class="warn">⚠ ${z.warn.map(esc).join('<br>⚠ ')}</p>`:''}`}
async function secEdit(s){let w=ZAB.clean(clone(s.sec||{}));const B=$('#dlgB');
 const read=()=>{B.querySelectorAll('[data-z]').forEach(i=>{const[a,b]=i.dataset.z.split('.');if(b)w[a][b]=+i.value||0;else w[a]=+i.value||0});B.querySelectorAll('[data-zc]').forEach(i=>w[i.dataset.zc]=i.checked);
  B.querySelectorAll('[data-ze]').forEach(i=>{const[j,k]=i.dataset.ze.split('|'),e=w.els[+j];if(!e)return;if(k==='t'){const[kk,t]=i.value.split(':');if(e.k!==kk)e.f=[];e.k=kk;e.t=t}else if(k==='tt')e.t=i.value;else if(k==='n'||k==='nm'||k==='bg')e[k]=i.value;else if(k==='pt')e.pt=i.checked;else if(k==='p'||k==='mm')e[k]=i.value===''?null:+i.value;else e[k]=+i.value});
  B.querySelectorAll('[data-zf]').forEach(i=>{const[j,k]=i.dataset.zf.split('|'),e=w.els[+j];if(!e)return;e.f=e.f.filter(x=>x!==k);if(i.checked)e.f.push(k)});w=ZAB.clean(w)};
 const draw=()=>{B.innerHTML=secForm(w);$('#zSum').innerHTML=secSum(w)};
 $('#dlgT').textContent='🛡️ System zabezpieczeń: '+s.name;draw();dlg.classList.add('wide');
 B.oninput=B.onchange=e=>{read();if(/\|(t|tt)$/.test(e.target.dataset.ze||'')||e.target.dataset.z==='ctl')draw();else $('#zSum').innerHTML=secSum(w)};
 B.onclick=e=>{const a=e.target.closest('[data-zadd]'),d=e.target.closest('[data-zdel]');if(!a&&!d)return;e.preventDefault();read();
  if(a)w.els.push({id:rid(),k:a.dataset.zadd,t:a.dataset.zadd==='cam'?'prz':a.dataset.zadd==='tur'?'P':'ruch',m:w.cen===2?2:1,hw:0,sw:0,n:'',f:[],nm:'',pt:true,p:null,mm:null});else w.els.splice(+d.dataset.zdel,1);draw()};
 dlg.returnValue='';dlg.showModal();
 const ok=await new Promise(r=>dlg.onclose=()=>r(dlg.returnValue==='ok'));B.oninput=B.onchange=B.onclick=null;dlg.classList.remove('wide');if(!ok)return;
 const ns=stGet(s.id);if(!ns)return;const old=ns.sec?ZAB.calc(ns.sec):null,prev=old?old.s:null;
 ns.sec={...w,done:prev?.done||0,paid:prev?.paid||0,off:!!prev?.off,st:prev?.st||'bud',ovr:prev?.ovr||{}};
 let z=ZAB.calc(ns.sec);if(old&&ns.sec.done>z.montaz)ns.sec.done=z.montaz;
 if(old&&old.built&&z.montazT>old.montazT&&await ask('Rozbudowa systemu',`Projekt urósł (Montaż z tabel ${old.montazT} → ${z.montazT}). Przełączyć system w tryb <b>w trakcie budowy</b>, żeby nowe elementy zamontować testem budowania?`))ns.sec.st='bud';
 stPut(ns);z=ZAB.calc(ns.sec);
 toast(`System zapisany: ${zE(z.price)}, Montaż ${z.montaz}, tryb: ${ZAB.ST[z.st]}.${z.hand.length?' Część wartości jest wpisana ręcznie (✍ edycja ręczna).':''}`)}
/* ręczna edycja całego systemu: tryb, zebrany Montaż, zapłata, wartości ręczne całości i każdego elementu (puste = liczy program) */
async function secManual(s){let w=ZAB.clean(clone(s.sec||{}));const B=$('#dlgB');
 const nIn=(a,v,ph,max='',wd=80)=>`<input type="number" min="0" ${max!==''?`max="${max}"`:''} data-zr="${a}" value="${v??''}" placeholder="${ph??''}" style="width:${wd}px">`;
 const draw=()=>{const z=ZAB.calc(w);B.innerHTML=`<p class="mut">Ręczna edycja wszystkiego. Puste pole z szarą podpowiedzią = wartość liczona przez program z tabel. Wpisana wartość zastępuje wyliczoną i jest oznaczona ✍.</p>
  <h4>Stan budowy</h4><div class="zrow"><label>Tryb<select data-zr="st">${Object.entries(ZAB.ST).map(([k,l])=>`<option value="${k}" ${w.st===k?'selected':''}>${k==='bud'?'🚧':'✅'} ${esc(l)}</option>`).join('')}</select></label>
   <label>Zebrany Montaż (sukcesy)${nIn('done',w.done,'0',99999)}</label><label>Zapłacono (e$)${nIn('paid',w.paid,'0','',110)}</label>
   <label>Zasilanie<select data-zr="off"><option value="0">⏻ włączony</option><option value="1" ${w.off?'selected':''}>⏻ wyłączony</option></select></label></div>
  <h4>Całość</h4><div class="zrow"><label>Cena razem (e$)${nIn('o.price',w.ovr.price,z.priceT,'',110)}</label><label>Montaż razem${nIn('o.montaz',w.ovr.montaz,z.montazT,99999)}</label>
   <label>Zabezpieczenie sprzętowe centralki${nIn('o.hw',w.ovr.hw,z.hwT,20)}</label><label>Zabezpieczenie systemowe centralki${nIn('o.sw',w.ovr.sw,z.swT,20)}</label></div>
  <h4>Elementy</h4>${w.els.length?`<table class="sttab ztab"><tr class="mut"><td>Element</td><td>sprz.</td><td>sys.</td><td>cena (e$)</td><td>Montaż</td></tr>${w.els.map((e,i)=>{const r=z.rows.find(x=>x.el===e.id)||{},
    T=e.k!=='own',pT=T?ZAB.calc({els:[{...e,p:null,mm:null}]}).rows[0].price:0;
    return`<tr><td>${zIco(e)} ${esc(zElN(e))}${e.n?` <span class="mut">– ${esc(e.n)}</span>`:''}</td><td>${nIn('e'+i+'.hw',e.hw,'0',20,55)}</td><td>${nIn('e'+i+'.sw',e.sw,'0',20,55)}</td>
     <td>${nIn('e'+i+'.p',e.p,T?pT:0,'',100)}</td><td>${nIn('e'+i+'.mm',e.mm,e.k==='tur'?'?':T?1:0,999,60)}</td></tr>`}).join('')}</table>`:'<p class="mut">Brak elementów – dodasz je w „✏ projekt systemu”.</p>'}
  <div id="zSum">${secSum(w)}</div>`};
 const read=()=>{B.querySelectorAll('[data-zr]').forEach(i=>{const a=i.dataset.zr,v=i.value===''?null:+i.value;
  if(a==='st')w.st=i.value;else if(a==='off')w.off=i.value==='1';else if(a==='done'||a==='paid')w[a]=v||0;else if(a.startsWith('o.'))w.ovr[a.slice(2)]=v;
  else{const[j,k]=a.slice(1).split('.'),e=w.els[+j];if(e)e[k]=(k==='hw'||k==='sw')?(v||0):v}});w=ZAB.clean(w)};
 $('#dlgT').textContent='✍ Edycja ręczna systemu: '+s.name;draw();dlg.classList.add('wide');
 B.oninput=B.onchange=()=>{read();$('#zSum').innerHTML=secSum(w)};
 dlg.returnValue='';dlg.showModal();
 const ok=await new Promise(r=>dlg.onclose=()=>r(dlg.returnValue==='ok'));B.oninput=B.onchange=null;dlg.classList.remove('wide');if(!ok)return;
 const ns=stGet(s.id);if(!ns)return;ns.sec=w;stPut(ns);const z=ZAB.calc(w);
 toast(`System zapisany ręcznie: ${ZAB.ST[z.st]}, Montaż ${Math.min(w.done,z.montaz)}/${z.montaz}, ${zE(z.price)}.`)}
// trafienie w wieżyczkę (drona): k10 z serwera w tabeli uszkodzeń z penetracją albo bez
async function secHit(s,c,eid){const e=s.sec.els.find(x=>x.id===eid);if(!e||e.k!=='tur')return;if(noTeam())return;
 const r=await form('Trafienie: '+ZAB.TUR[e.t].n+(e.n?' – '+e.n:''),[['html','',`<p>ARM ${ZAB.TUR[e.t].arm}. Rzut k10 w tabeli uszkodzeń drona: z penetracją pancerza albo bez.</p>`,'html'],['p','Pancerz przebity?','1','select',[['1','tak – PENETRACJA'],['0','nie – BEZ PENETRACJI']]]]);if(!r)return;
 let k;try{k=(await R(['B'])).vals[0].v}catch(err){return toast('Brak połączenia z serwerem.')}
 const ns=stGet(s.id),el=ZAB.clean(ns.sec).els.find(x=>x.id===eid),h=ZAB.hitTur(el,k,r.p==='1');
 ns.sec=ZAB.clean(ns.sec);const t=ns.sec.els.find(x=>x.id===eid);t.rel=h.rel;t.hit=h.hit;stPut(ns);
 const note=`k10 = ${k}: ${ZAB.LOC[h.loc]}.${h.loc==='RKT'?'':` Niezawodność ${h.rel}/${ZAB.DRON_REL}.`}${h.broken?' Drugie trafienie w ten sam element – element zniszczony.':''}${h.dead?' DRON ZNISZCZONY.':''}`;
 showLast(await log({who:c?.name||(GM?'MG':ME?.login),kind:'info',label:`${s.name}: trafienie w ${ZAB.TUR[e.t].n}`,vals:[],x:0,s:0,f:0,note}))}
async function secAct(op,s,c){const sec=s.sec;
 if(op==='sec')return secEdit(s);
 if(op==='secr')return secManual(s);
 if(op==='sech')return secHit(s,c,arguments[3]);
 const z=ZAB.calc(sec);
 if(op==='secst'){const to=z.built?'bud':'gotowy';
  if(to==='gotowy'&&!z.ready&&!await ask('Oznaczyć jako zbudowany?',`Zebrano Montaż ${Math.min(sec.done,z.montaz)}/${z.montaz}. Oznaczyć system jako <b>zbudowany</b> mimo to? (zebrany Montaż zostanie uzupełniony do ${z.montaz})`))return;
  sec.st=to;if(to==='gotowy')sec.done=Math.max(sec.done,z.montaz);stPut(s);return stLog(c,`${s.name}: system zabezpieczeń – ${ZAB.ST[to]}`,'')}
 if(op==='seco'){sec.off=!sec.off;stPut(s);return stLog(c,`${s.name}: system zabezpieczeń ${sec.off?'wyłączony':'włączony'}`,'')}
 if(op==='secp'){if(!c)return info('Wybierz postać','U góry zakładki wybierz postać, która płaci.');const n=clone(c),due=z.price-sec.paid;
  if((+n.cash||0)<due&&!await ask('Za mało kasy',`${esc(c.name)} ma ${zE(n.cash)}, a do zapłaty jest ${zE(due)}. Zapłacić mimo to (kasa na minusie)?`))return;
  n.cash=(+n.cash||0)-due;sec.paid=z.price;save(n);stPut(s);return stLog(c,`${s.name}: zapłata za system zabezpieczeń`,`−${zE(due)} (zostało ${zE(n.cash)})`)}
 if(op==='secb'){if(!c)return info('Wybierz postać','U góry zakładki wybierz postać, która montuje system.');if(noTeam())return;
  const sk=Object.entries(SK).flatMap(([a,l])=>l.map(x=>[a+'|'+x,`${ATTR[a]} + ${x}`]));
  const r=await form('Test budowania: '+s.name,[['html','',`<p>Zostało <b>${z.montaz-Math.min(sec.done,z.montaz)}</b> Montażu (razem ${z.montaz}). Każdy sukces to jeden Montaż i 1/2 h pracy.</p>`,'html'],
   ['p','Pula testu (dokument nie podaje umiejętności – wybierz)','Umysl|Technika','select',sk],['m','Modyfikator (ułatwienie +, utrudnienie −)','0']]);if(!r)return;
  const[a,k]=r.p.split('|');try{const x=await rollPool(fxPool(c,a,k,Math.round(+r.m||0)));const ns=stGet(s.id),was=Math.min(ns.sec.done,z.montaz);ns.sec.done=Math.min(z.montaz,was+x.s);if(ns.sec.done>=z.montaz)ns.sec.st='gotowy';stPut(ns);
   showLast(await log({who:c.name,kind:'hit',label:'Montaż systemu zabezpieczeń: '+s.name,vals:x.vals,x:x.x,s:x.s,f:x.f,rt:x.rt,note:`+${x.s} Montażu (${ns.sec.done}/${z.montaz}), praca ${String(x.s/2).replace('.',',')} h.${ns.sec.done>=z.montaz?' SYSTEM ZBUDOWANY.':''}`}))}catch(e){toast('Brak połączenia z serwerem.')}}}
const stGet=id=>clone(stashes.find(s=>s.id===id)||null);
const stPut=s=>S.put('stash/'+s.id,s);
const stLog=(c,label,note)=>{if(TEAM&&c&&inTeam(c))log({who:c.name,kind:'info',label,vals:[],x:0,s:0,f:0,note})};
async function askQty(t,max){if(max<=1)return 1;const r=await form(t,[['q',`Ile? (1–${max})`,String(max)]]);if(!r)return 0;return Math.max(0,Math.min(max,Math.round(+r.q||0)))}
async function stEdit(s0,kind){const s=s0?clone(s0):{kind,name:'',type:'',where:'',desc:'',share:'private',team:TEAM||'',allow:[],boxes:[]};
 if(!s0&&kind==='veh'){const r=await form('Nowy pojazd – rodzaj',[['t','Wzorzec (liczby zmienisz w następnym kroku)','Samochód osobowy','select',[...Object.keys(VPRE),'inny']]]);if(!r)return;
  s.type=r.t==='inny'?'':r.t;s.veh={...(VPRE[r.t]||{hp:6,ap:1,as:1,ar:1,spd:120,seats:4,cap:300}),dmg:0}}
 const v=s.veh,pl=members.filter(m=>m.id!==ME?.id&&!m.gm);
 const F=[['name','Nazwa',s.name||(kind==='loc'?'Kryjówka':s.type)],['type',s.kind==='veh'?'Model / rodzaj':'Rodzaj (baza, mieszkanie, magazyn…)',s.type],['where','Gdzie stoi',s.where],['desc','Opis','' +(s.desc||''),'area'],
  ['share','Kto ma dostęp',s.share,'select',Object.entries(SHARE)],['team','Drużyna (przy dostępie „cała drużyna”)',s.team||TEAM||'','select',teamList().map(t=>[t.id,t.name])]];
 if(pl.length)F.push(['allow','Wybrani gracze (przy dostępie „wybrani gracze”)',s.allow||[],'checks',pl.map(m=>[m.id,m.login])]);
 if(v)F.push(['hp','Wytrzymałość (punkty)',String(v.hp)],['zw','Zwrotność – zastępuje cechę w testach Prowadzenia',v.zw||'C','select',['A','B','C','D']],['pz','Pancerz pojazdu – rzut dwiema kośćmi tego poziomu, każdy sukces −1 obrażenie',v.pz||'','select',[['','brak'],'A','B','C','D']],['ap','Pancerz – przód',String(v.ap)],['as','Pancerz – boki',String(v.as)],['ar','Pancerz – tył',String(v.ar)],['spd','Prędkość maks. (km/h)',String(v.spd)],['seats','Miejsca',String(v.seats)],['cap','Ładowność (kg)',String(v.cap)]);
 const r=await form(s0?'Ustawienia: '+s0.name:(kind==='veh'?'Nowy pojazd':'Nowa miejscówka'),F);if(!r)return;
 Object.assign(s,{name:r.name.trim()||'Bez nazwy',type:r.type.trim(),where:r.where.trim(),desc:r.desc.trim(),share:r.share,team:r.team||'',allow:r.allow||s.allow||[]});
 if(v){for(const k of['hp','ap','as','ar','spd','seats','cap'])v[k]=Math.max(k==='hp'?1:0,Math.round(+r[k]||0));v.zw=r.zw||'C';v.pz=r.pz||''}if(v)v.dmg=Math.min(v.dmg||0,v.hp);
 if(s.share==='list'&&!s.allow.length)toast('Nie zaznaczono żadnego gracza – na razie dostęp masz tylko ty.');
 if(!s0){s.id=rid();s.boxes=[{id:rid(),n:kind==='veh'?'Bagażnik':'Składzik',lock:0,items:[]}];stOpen.add(s.id)}
 stPut(s)}
async function stAct(op,sid,bid,i){const s=stGet(sid);if(!s&&!['nveh','nloc'].includes(op))return;const b=s?.boxes?.find(x=>x.id===bid),c=stCharNow();
 if(op==='ed')return stEdit(s);
 if(/^sec/.test(op))return secAct(op,s,c,bid);
 if(op==='del'){if(await ask('Usunąć?',`„${esc(s.name)}” razem z zawartością otwartych schowków zniknie na zawsze.`))S.del('stash/'+sid);return}
 if(op==='nbox'){const r=await form('Nowy schowek',[['n','Nazwa (np. Zbrojownia, Szafka Kiry, Schowek pod siedzeniem)',''],['lock','Kto może brać','0','select',[['0','każdy, kto ma dostęp do tego miejsca'],['1','tylko ja – zamknięty, prywatny']]]]);if(!r)return;
  s.boxes.push({id:rid(),n:r.n.trim()||'Schowek',lock:+r.lock,items:[]});return stPut(s)}
 if(op==='box'){const r=await form('Schowek: '+b.n,[['n','Nazwa',b.n],['lock','Kto może brać',String(b.lock||0),'select',[['0','każdy, kto ma dostęp do tego miejsca'],['1','tylko właściciel schowka – zamknięty']]]],b.items.length?'':'Usuń schowek');if(!r)return;
  if(r==='del'){s.boxes=s.boxes.filter(x=>x.id!==bid);return stPut(s)}b.n=r.n.trim()||b.n;if(b.owner===ME?.id||GM)b.lock=+r.lock;else if(+r.lock!==b.lock)toast('Zamknięcie zmienia tylko właściciel schowka.');return stPut(s)}
 if(op==='add'){const r=await form('Wpisz rzecz do: '+b.n,[['n','Co',''],['q','Ile','1'],['note','Uwagi','']]);if(!r||!r.n.trim())return;
  b.items.push({n:r.n.trim(),q:Math.max(1,Math.round(+r.q||1)),note:r.note.trim()});return stPut(s)}
 if(op==='drop'){const it=b.items[i];const q=await askQty(`Wyrzucić / zużyć: ${it.n}`,+it.q);if(!q)return;it.q-=q;if(it.q<=0)b.items.splice(i,1);stPut(s);return stLog(c,`${s.name}: ${b.n} – ubyło`,`${it.n} ×${q}`)}
 if(op==='take'){if(!c)return info('Wybierz postać','U góry zakładki wybierz postać, która bierze rzeczy.');const it=b.items[i];const q=await askQty(`${c.name} bierze: ${it.n}`,+it.q);if(!q)return;
  const n=clone(c);if(it.w){n.cb=clone(n.cb||{w:[],sel:0,ar:{}});n.cb.w=n.cb.w||[];for(let k=0;k<q;k++)n.cb.w.push(clone(it.w))}
  else{n.items=n.items||[];const ex=n.items.find(x=>x.n===it.n&&(x.ref||'')===(it.ref||''));if(ex)ex.q=(+ex.q||1)+q;else n.items.push({n:it.n,q,ref:it.ref,note:it.note||''})}
  it.q-=q;if(it.q<=0)b.items.splice(i,1);save(n);stPut(s);return stLog(c,`Bierze z: ${s.name} – ${b.n}`,`${it.n} ×${q}`)}
 if(op==='put'){if(!c)return;const v=document.querySelector(`#stL [data-sp="${sid}|${bid}"]`)?.value||'';const[k,j]=v.split(':');const n=clone(c);let name;
  if(k==='w'){const w=n.cb?.w?.[+j];if(!w)return;name=w.n;n.cb.w.splice(+j,1);if(+n.cb.sel>=n.cb.w.length)n.cb.sel=0;b.items.push({n:w.n,q:1,w,note:WK[w.k]||''})}
  else if(k==='i'){const t=n.items?.[+j];if(!t)return;const q=await askQty(`${c.name} odkłada: ${t.n}`,+t.q||1);if(!q)return;name=`${t.n} ×${q}`;t.q=(+t.q||1)-q;if(t.q<=0)n.items.splice(+j,1);
   const ex=b.items.find(x=>!x.w&&x.n===t.n&&(x.ref||'')===(t.ref||''));if(ex)ex.q+=q;else b.items.push({n:t.n,q,...(t.ref?{ref:t.ref}:{}),note:t.note||''})}else return;
  save(n);stPut(s);return stLog(c,`Odkłada do: ${s.name} – ${b.n}`,name)}
 if(op==='hit'){const v=s.veh;const r=await form('Trafienie w pojazd: '+s.name,[['d','Obrażenia trafienia (przed pancerzem)','2'],...(v.pz?[]:[['side','Strona','ap','select',Object.entries(SIDE).map(([k,l])=>[k,`${l} (pancerz ${v[k]})`])]])]);if(!r)return;
  let arm=0,av=[],art=[];if(v.pz){try{const a=await R([v.pz,v.pz]);av=a.vals;art=[a.token];arm=score(a.vals,0).s}catch(e){return toast('Brak połączenia z serwerem.')}}else arm=v[r.side];
  const raw=Math.max(0,Math.round(+r.d||0)),dd=Math.max(0,raw-arm),was=v.dmg;v.dmg=Math.min(v.hp,v.dmg+dd);stPut(s);
  const note=`${raw} − ${v.pz?`Pancerz ${v.pz} (rzut: ${arm})`:`pancerz ${SIDE[r.side]} ${arm}`} = ${dd}. Wytrzymałość ${v.hp-v.dmg}/${v.hp}${v.dmg>=v.hp&&was<v.hp?' – POJAZD UNIERUCHOMIONY':''}`;
  if(TEAM)log({who:s.name,kind:'hit',label:'Trafienie w pojazd: '+s.name,vals:av,x:0,s:arm,f:0,rt:art,note:note+(dd?' Jeśli to był atak – uszkodzenie z tabeli (Kość Ran broni, wręcz K6); w pościgu użyj 💥 trafienie.':'')});return toast(note)}
 if(op==='fix'){if(!c||noTeam())return;const v=s.veh;try{const r=await rollPool(fxPool(c,'Umysl','Technika',0));const was=v.dmg;v.dmg=Math.max(0,v.dmg-r.s);stPut(s);
  showLast(await log({who:c.name,kind:'hit',label:'Naprawa pojazdu: '+s.name,vals:r.vals,x:r.x,s:r.s,f:r.f,rt:r.rt,note:r.s?`Wytrzymałość ${v.hp-was} → ${v.hp-v.dmg}/${v.hp}.`:'Bez postępu – potrzeba czasu, narzędzi albo części.'}))}catch(e){toast('Brak połączenia z serwerem.')}}}
document.querySelector('#stL').addEventListener('click',e=>{const b=e.target.closest('[data-sa]');if(b){e.preventDefault();const[op,sid,bid,i]=b.dataset.sa.split('|');return stAct(op,sid,bid,+i)}
 const m=e.target.closest('[data-sm]');if(m&&e.target.dataset.i!==undefined){const s=stGet(m.dataset.sm),i=+e.target.dataset.i;s.veh.dmg=s.veh.dmg===i+1?i:i+1;stPut(s)}});
document.querySelector('#stL').addEventListener('toggle',e=>{const d=e.target;if(d.matches?.('details.stcard'))d.open?stOpen.add(d.dataset.st):stOpen.delete(d.dataset.st)},true);
document.querySelector('#stC').onchange=e=>{stChar=e.target.value;renderStash()};
document.querySelector('#stVeh').onclick=()=>GAME&&stEdit(null,'veh');
document.querySelector('#stLoc').onclick=()=>GAME&&stEdit(null,'loc');
var stReady=true;renderStash();

/* ---------- pościg (zakładka „Pościg”) ----------
   Stan pościgu: g/<drużyna>/table/chase (pisze MG). Tajny wybór manewru: table/cv-U i table/cv-S –
   serwer pokazuje treść tylko MG i wybierającemu, reszta widzi „✓ wybrano”. Rzuty i rozstrzygnięcie robi klient MG
   silnikiem public/poscig.js, każdy test trafia do dziennika z tokenem serwera. */
// var + chReady: subskrypcje mogą ruszyć, zanim ten fragment pliku się wykona (jak przy schowkach)
var CH=CH||null,CV=CV||{U:null,S:null},chBusy=false,chSig='',chSeen=null,chReady=false;
function chaseSubs(){const cv=(s,d)=>{CV=CV||{U:null,S:null};CV[s]=d;if(chReady)renderChase()};
 return[S.doc(tp('table/chase'),d=>{CH=d;if(chReady){chNotify();renderChase()}}),S.doc(tp('table/cv-U'),d=>cv('U',d)),S.doc(tp('table/cv-S'),d=>cv('S',d))]}
const PC=()=>window.POSCIG;
const chOn=()=>!!(CH&&CH.on);
const chLeadOf=(st,s)=>byId(st?.sides?.[s]?.lead);
const chMine=s=>{const c=chLeadOf(CH,s);return!!c&&mineC(c)};
const chCan=s=>GM||chMine(s);
const chNameOf=(st,s)=>{const sd=st?.sides?.[s]||{};return sd.name||chLeadOf(st,s)?.name||PC().SN[s]};
const CHG={mob:'mov',force:'mov',stealth:'mov',drive:'mov',melee:'fig',shoot:'fig',obs:'sen',tech:'sen',conn:'soc'};
const CHMOVE=new Set(['mob','force','stealth','drive']);
const CHPH={'wybór':'wybór manewrów','przeszkoda':'przeszkoda odkryta','wynik':'wynik rundy','koniec':'koniec pościgu'};
/* pula testu w pościgu: pieszo cecha + umiejętność, w pojeździe (testy [PROWADZENIE]) ZWROTNOŚĆ pojazdu zamiast cechy + Kierowanie.
   Rozbita szyba obniża Zwrotność o poziom (najniżej D), zniszczona opona/dysza utrudnia każdy test Prowadzenia. */
const chZw=sd=>{const x=chCard(sd),z=(x?.veh?.zw)||sd.zw||'C';return sd.cr?.glass&&z!=='D'?dn(z):z};
function chPool(st,s,t,mod){const sd=st.sides[s],T=PC().TEST[t],veh=!!sd.veh&&!!T.v,c=byId(sd.lead),cr=sd.cr||{};
 const crm=veh&&cr.tire?-1:0,m=Math.max(-1,Math.min(1,mod+crm))+(+sd.mod||0),ct=(veh?' – Zwrotność '+chZw(sd)+(cr.glass?' (rozbita szyba)':''):'')+(crm?' (opona/dysza: utrudnienie)':'');
 if(c){if(!veh)return{p:fxPool(c,T.f[0],T.f[1],m),txt:`${ATTR[T.f[0]]} + ${T.f[1]}`,who:c.name,veh:0};
  const p=pool(chZw(sd),c.skills?.['Kierowanie']||'',m);return{p,txt:`Zwrotność + Kierowanie${ct}`,who:c.name,veh:1}}
 const lv=[...String(sd.npc?.[CHG[t]]||'CC').toUpperCase()].filter(x=>LV.includes(x));
 if(veh){const mv=[...String(sd.npc?.mov||'CC').toUpperCase()].filter(x=>LV.includes(x));return{p:pool(chZw(sd),mv[1]||'',m),txt:'NPC: Zwrotność + Prowadzenie '+(mv[1]||'–')+ct,who:sd.name||'NPC',veh:1}}
 return{p:pool(lv[0]||'C',lv[1]||'',m),txt:'pula NPC '+(lv.join('')||'CC'),who:sd.name||'NPC',veh:0}}
/* pancerz pojazdu: dwie kości poziomu Pancerza, każdy sukces −1 obrażenie; bez poziomu – stała wartość (pancerz tyłu) */
async function chArmor(st,s,why){const sd=st.sides[s],x=chCard(sd),pz=(x?.veh?.pz)??sd.pz??'';
 if(!pz)return+sd.ar||0;const r=await R([pz,pz]),sc=score(r.vals,0);
 await log({who:chNameOf(st,s),label:`Pościg: Pancerz pojazdu ${pz}${why?' – '+why:''}`,vals:r.vals,x:0,s:sc.s,f:sc.f,rt:[r.token]});return sc.s}
async function chPool2(lv,who,label){const r=await R([lv,lv]),sc=score(r.vals,0);await log({who,label,vals:r.vals,x:0,s:sc.s,f:sc.f,rt:[r.token]});return sc.s}
function chIo(st){return{
 roll:async(s,t,mod,label,opt)=>{let best=null;for(const x of Array.isArray(t)?t:[t]){const o=chPool(st,s,x,mod),sc=o.p.dice.reduce((n,l)=>n+SZ[l],0)+o.p.x*6;if(!best||sc>best.sc)best={...o,sc}}
  let r=await rollPool(best.p),pushed=false;
  // forsowanie: gdy test manewru nie dał sukcesu – przerzut kości bez sukcesu i bez jedynki
  if(opt?.push&&!r.s){const keep=v=>v.v>=6||v.v===1,re=r.vals.filter(v=>!keep(v));if(re.length){const rr=await R(re.map(v=>v.l));const vals=[...r.vals.filter(keep),...rr.vals];r={...r,vals,rt:[...r.rt,rr.token],...score(vals,r.x)};pushed=true}}
  const ones=pushed?r.vals.filter(v=>v.v===1).length:0,c=byId(st.sides[s].lead);let note='';
  if(pushed&&ones){if(best.veh&&c){const nc=clone(c);nc.stress=(+c.stress||0)+ones;save(nc);note=`Forsowane Prowadzenie: ${ones}× jedynka = ${ones} stres (${c.name}).`}else note=`Forsowane: ${ones}× jedynka – ${best.veh?'stres kierowcy':'skutki pechów'} rozstrzyga MG.`}
  await log({who:best.who,label:`Pościg: ${label}${mod>0?' (ułatwienie)':mod<0?' (utrudnienie)':''}${pushed?' – FORSOWANE':''} – ${best.txt}`,vals:r.vals,x:r.x,s:r.s,f:r.f,rt:r.rt,...(note?{note}:{})});return{s:r.s,f:r.f}},
 d:async n=>{const r=await R([{6:'D',8:'C',10:'B',12:'A'}[n]||'D']);return Math.min(n,r.vals[0].v)},
 pool:lv=>chPool2(lv,'Pościg',`Pościg: rzut ${lv}+${lv}`),
 veh:s=>!!st.sides[s].veh,
 cop:s=>chLeadOf(st,s)?.role==='Glina',
 hp:s=>+st.sides[s].hp||0,
 armorRoll:s=>chArmor(st,s),
 pas:s=>chPas(st.sides[s]).length,
 armed:s=>!!st.sides[s].armed}}
function chNotify(){if(chSeen===null){chSeen=CH?.t||0;return}if(!CH||!CH.on||GM||CH.t===chSeen)return;chSeen=CH.t;if(chMine('U')||chMine('S'))toast('Pościg! Wybierz manewr w zakładce „Pościg”.')}
function chBadge(){const b=$('#tabs [data-t=chase] .lb');if(!b)return;const need=chOn()&&CH.ph==='wybór'&&['U','S'].some(s=>chMine(s)&&!CV[s]);
 const h='Pościg'+(need?' <span class="chip warn">wybierz</span>':chOn()&&CH.ph!=='koniec'?' <span class="chip">trwa</span>':'');if(b.innerHTML!==h)b.innerHTML=h}
function chObsHtml(st){const ob=st.obs?PC().OBST[st.kind]?.[st.obs-1]:null;
 if(!ob)return`<div class="chob"><div class="back">?</div><p class="mut">Przeszkoda K12 – MG odkryje ją, gdy obie strony wybiorą manewr.</p></div>`;
 return`<div class="chob on"><div class="k">K12 · ${esc(st.obs)}</div><h4>${esc(ob.n)}</h4><p>${esc(ob.d)}</p><p class="mut">${esc(PC().obsTxt(ob))}</p></div>`}
function chSideHtml(st,s){const P=PC(),sd=st.sides[s]||{},c=chLeadOf(st,s),cv=CV[s],ph=st.ph;
 let pick='';
 if(ph==='wybór'||ph==='przeszkoda'){if(!cv)pick='<span class="chip bad">⏳ wybiera…</span>';else if(cv.m){const m=P.MAN[cv.m];pick=`<span class="chip ok">${cv.pass?'⏸ rezygnuje':`${m.ic} ${esc(m.n)}`}</span>`}else pick='<span class="chip ok">✓ wybrano</span>'}
 else if(st.last?.man&&!st.last.swap){const m=P.MAN[st.last.man[s]];if(m)pick=`<span class="chip">${m.ic} ${esc(m.n)}</span>`}
 const{hp,dmg:dm}=chVeh(sd);
 return`<div class="chside ${s}"><div class="chr">${s==='U'?'🏃 Uciekający':'🎯 Ścigający'}</div><b>${esc(chNameOf(st,s))}</b>
 <div class="mut">${c?`prowadzi: ${esc(c.name)}`:'NPC'+(sd.npc?` · ruch ${esc(sd.npc.mov||'CC')} · zmysły ${esc(sd.npc.sen||'CC')} · gadka ${esc(sd.npc.soc||'CC')} · walka ${esc(sd.npc.fig||'CC')}`:'')}${+sd.mod?` · modyfikator ${sd.mod>0?'+':''}${esc(sd.mod)}`:''}</div>
 <div class="mut">${sd.veh?`🚗 ${esc(sd.veh)}${sd.st?` <span class="chip" title="Uszkodzenia zapisują się w karcie pojazdu (Pojazdy i bazy)">${(st.tmp||[]).includes(sd.st)?'karta tymczasowa':'karta pojazdu'}</span>`:''} – wytrzymałość <b class="${hp&&dm>=hp?'bad':''}">${Math.max(0,hp-dm)}/${esc(hp)}</b>${hp&&dm>=hp?' <span class="chip bad">Rozbity</span>':''} · Zwrotność <b>${esc(chZw(sd))}</b> · Pancerz <b>${esc((chCard(sd)?.veh?.pz??sd.pz)||'–')}</b>${sd.armed?' · 🔫 uzbrojony':''}${st.kind==='powietrzny'?` · wysokość <b>${esc(+sd.alt||0)}</b> ${GM?`<button class="sm" data-cha="alt-|${s}" title="strefa niżej">▼</button><button class="sm" data-cha="alt+|${s}" title="strefa wyżej">▲</button>`:''}`:''}`:'🦶 pieszo'}${GM&&sd.veh?` <button class="sm" data-cha="dmg+|${s}" title="uszkodzenie +1">−1</button><button class="sm" data-cha="dmg-|${s}" title="naprawa +1">+1</button> <button class="sm" data-cha="hit|${s}" title="Trafienie w pojazd (np. ostrzał) z ewentualnym krytykiem">💥 trafienie</button>`:''}</div>
 ${Object.keys(sd.cr||{}).filter(k=>sd.cr[k]&&PC().CRITST[k]).length?`<div>${Object.keys(sd.cr).filter(k=>sd.cr[k]&&PC().CRITST[k]).map(k=>`<span class="chip bad">${esc(PC().CRITST[k])}${GM&&k!=='boom'?` <button class="sm chx" data-cha="crx|${s}|${k}" title="Usuń status (naprawa / ugaszenie)">×</button>`:''}</span>`).join(' ')}</div>`:''}
 ${chPas(sd).length?`<div class="mut">${sd.veh?'Na pokładzie':'W grupie'}: ${chPas(sd).map(p=>`${esc(p.name)} <b class="${p.mh&&p.dm>=p.mh?'bad':''}">${p.mh?`${esc(p.dm)}/${esc(p.mh)}`:''}</b>`).join(', ')}</div>`:''}
 <div>${pick}</div></div>`}
/* kto jest w pojeździe / w grupie: prowadzący (postać) + zaznaczone postacie i żetony NPC */
function chPas(sd){const ids=[...new Set([...(sd.lead?['c:'+sd.lead]:[]),...(sd.pas||[])])],o=[];
 for(const k of ids){const[t,id]=[k.slice(0,1),k.slice(2)];
  if(t==='c'){const c=byId(id);if(c)o.push({k,t,id,name:c.name,dm:+c.dmg||0,mh:maxH(c)})}
  else{const tk=T(id);if(tk&&!tk.char)o.push({k,t,id,name:tk.name||'NPC',dm:+tk.dmg||0,mh:+tk.max||0})}}
 return o}
/* obrażenia ludzi z pościgu (wpisy r.ppl z silnika): n – stała liczba; pool – rzut dwiema kośćmi poziomu (ogień C, wybuch B), sukcesy = obrażenia;
   die+plus – K3/K6 + strefy wysokości; fall – zmniejsza Pancerz pojazdu i test Sprawności (nie akcja); wound – do tego rana (tabela ran).
   Pieszego trafia przeszkoda albo taran – obrażenia dostaje prowadzący grupy. Zwraca listę naniesionych zmian do cofnięcia. */
async function chCasualties(st,r,io){const cas=new Map(),P=PC();
 const push=(p,n,why,s,wound)=>{if(n<=0&&!wound)return;const o=cas.get(p.k)||{...p,n:0,wound:0,why:[],s};o.n+=Math.max(0,n);o.wound+=wound?1:0;o.why.push(why+(n>0?` ${n}`:''));cas.set(p.k,o)};
 for(const s of['U','S']){const sd=st.sides[s],pas=chPas(sd);
  for(const e of(r.ppl||[]).filter(e=>e.s===s)){
   if(!pas.length){r.lines.push({t:`${P.SN[s]}: ${e.why} – nikt nie jest zaznaczony w pojeździe (obrażenia rozpatruje MG).`,c:'',s});continue}
   const tg=e.who==='driver'?[pas[0]]:e.who==='one'?[pas.length>1?pas[1+Math.floor(Math.random()*(pas.length-1))]:pas[0]]:pas;
   for(const p of tg){let n=e.n!=null?e.n:e.pool?await chPool2(e.pool,p.name,`Pościg: ${e.why} – ${p.name}`):(e.die===6?await io.d(6):Math.ceil((await io.d(6))/2))+(e.plus||0),why=e.why;
    if(e.fall&&n>0){const ar=await chArmor(st,s,`chroni ${p.name}`);let ag=0;const c=p.t==='c'?byId(p.id):null;
     if(c){const rr=await rollPool(fxPool(c,'Refleks','Sprawność',0));ag=rr.s;await log({who:c.name,label:'Pościg: Sprawność – przygotowanie na uderzenie (nie akcja)',vals:rr.vals,x:rr.x,s:rr.s,f:rr.f,rt:rr.rt})}
     const was=n;n=Math.max(0,n-ar-ag);why+=` (${was} − Pancerz ${ar}${c?` − Sprawność ${ag}`:''})`}
    push(p,n,why,s,e.wound)}}
  if(!sd.veh&&r.hurt[s]){const p=pas[0];if(p)push(p,r.hurt[s],'pościg pieszo',s);else r.lines.push({t:`${P.SN[s]}: ${r.hurt[s]} obrażeń – nikogo nie zaznaczono w grupie.`,c:'bad',s})}}
 const done=[];
 for(const x of cas.values()){let applied=0,now=0,mh=0;
  if(x.t==='c'){const c=byId(x.id);if(!c)continue;if(x.n){const nc=clone(c);nc.dmg=(+c.dmg||0)+x.n;applied=x.n;now=nc.dmg;save(nc)}else now=+c.dmg||0;mh=maxH(c)}
  else{const tk=T(x.id);if(!tk)continue;mh=+tk.max||0;now=Math.min(mh||99,(+tk.dmg||0)+x.n);applied=now-(+tk.dmg||0);if(applied)putTok(x.id,{dmg:now})}
  if(!applied&&!x.wound)continue;if(applied)done.push({t:x.t,id:x.id,n:applied});
  const out=mh&&now>=mh,why=x.why.join(', '),wn=x.wound?' i RANA – rzuć w tabeli ran krytycznych':'';
  r.lines.push({t:`${x.name}: ${applied} obrażeń${wn} (${why}) – ${now}/${mh||'?'}${out?' – OBEZWŁADNIONY':''}.`,c:'bad',s:x.s});
  if(TEAM)log({who:x.name,kind:'hit',label:'Obrażenia w pościgu: '+x.name,vals:[],x:0,s:0,f:0,note:`${why}: +${applied}${wn}, razem ${now}/${mh||'?'}${out?' – obezwładniony':''}.`})}
 return done}
function chUnhurt(list){for(const x of list||[]){if(x.t==='c'){const c=byId(x.id);if(c){const nc=clone(c);nc.dmg=Math.max(0,(+c.dmg||0)-x.n);if(x.st)nc.stress=Math.max(0,(+c.stress||0)-x.st);save(nc)}}
 else{const tk=T(x.id);if(tk&&x.n)putTok(x.id,{dmg:Math.max(0,(+tk.dmg||0)-x.n)})}}}
/* stan po eksplozji: wpis w karcie pojazdu, że nie da się go naprawić */
function chBoom(sd){const x=chCard(sd);if(!x||/ZNISZCZONY/.test(x.desc||''))return;const c=stGet(x.id);c.desc=('ZNISZCZONY (eksplozja w pościgu) – nie do naprawy. '+(c.desc||'')).slice(0,3000);stPut(c)}
function chPickHtml(st,s){const P=PC(),cv=CV[s]&&CV[s].m?CV[s]:null,ph=st.ph,lock=ph!=='wybór';
 const list=Object.keys(P.MAN).filter(k=>k!=='pass'&&P.MAN[k].who.includes(s));
 return`<div class="chpick"><h4>Manewr: ${esc(chNameOf(st,s))} <small class="mut">(${s==='U'?'uciekający':'ścigający'}${GM&&chLeadOf(st,s)&&!chMine(s)?' – wybiera gracz, MG może wybrać za niego':''})</small></h4>
 <div class="chman">${list.map(k=>{const m=P.MAN[k],bad=k==='hide'&&st.dist<2;return`<button data-chm="${s}|${k}" class="${cv?.m===k?'on':''}" ${lock||bad?'disabled':''}><i>${m.ic}</i><b>${esc(m.n)}</b><small>${esc(bad?'Dopiero od dystansu „Średnio”.':m.d)}</small></button>`}).join('')}</div>
 ${s==='S'?`<label class="chpo">Gdy dogonię cel: <select data-chpo="S" ${lock?'disabled':''}>${Object.entries(P.PO).map(([k,v])=>`<option value="${k}" ${(cv?.po||'atak')===k?'selected':''}>${esc(v)}</option>`).join('')}</select></label>`:''}
 ${cv&&!['other','pass','stop'].includes(cv.m)?`<label class="chpass"><input type="checkbox" style="width:auto;min-height:0" data-chf="${s}" ${cv.push?'checked':''}> forsuję test manewru, jeśli nie da sukcesu${st.sides[s]?.veh?' (w pojeździe każda jedynka = 1 stres)':''}</label>`:''}
 ${ph==='przeszkoda'&&cv?`<label class="chpass"><input type="checkbox" style="width:auto;min-height:0" data-chp="${s}" ${cv.pass?'checked':''}> rezygnuję z manewru w tej rundzie (zmienić go już nie można)</label>`:''}
 ${lock&&!cv?'<p class="mut">Przeszkoda odkryta – na wybór jest za późno, ta strona nie wykona manewru.</p>':''}</div>`}
function chResHtml(l,title){if(!l)return'';const P=PC(),ob=l.obs?P.OBST[l.kind]?.[l.obs-1]:null;
 return`<div class="chres"><h4>${esc(title||'Runda '+l.round)}${l.hit?' · trafienie w pojazd':ob?' · '+esc(ob.n):''}</h4><ul>${(l.lines||[]).map(x=>`<li class="${esc(x.c)} ${esc(x.s)}">${esc(x.t)}</li>`).join('')}</ul>
 <p>Dystans: ${esc(P.distName(l.d0))} → <b>${esc(P.distName(l.d1))}</b>${l.swap?' · role się odwróciły':''}</p></div>`}
/* wóz drużyny podpięty do pościgu: karta pojazdu jest źródłem prawdy – pościg czyta z niej stan i zapisuje do niej uszkodzenia */
function chCard(sd){return sd&&sd.st?stashes.find(x=>x.id===sd.st&&x.veh)||null:null}
function chVeh(sd){const x=chCard(sd);return x?{hp:+x.veh.hp||0,dmg:+x.veh.dmg||0}:{hp:+sd.hp||0,dmg:+sd.dmg||0}}
function chFromCards(st){for(const s of['U','S']){const sd=st.sides[s],x=chCard(sd);if(x){sd.hp=+x.veh.hp||sd.hp;sd.dmg=+x.veh.dmg||0}}return st}
function chToCards(st,why){for(const s of['U','S']){const sd=st.sides[s],x=chCard(sd);if(!x)continue;const hp=+x.veh.hp||0,nd=Math.max(0,Math.min(hp,+sd.dmg||0)),was=+x.veh.dmg||0;if(nd===was)continue;
 const c=stGet(x.id);c.veh.dmg=nd;stPut(c);
 if(TEAM)log({who:x.name,kind:'hit',label:`${nd>was?'Uszkodzenie':'Naprawa'} pojazdu w pościgu: ${x.name}`,vals:[],x:0,s:0,f:0,note:`${why}: wytrzymałość ${hp-was} → ${hp-nd}/${hp}${nd>=hp&&was<hp?' – POJAZD UNIERUCHOMIONY':''}.`})}}
function renderChase(){chBadge();const el=$('#chBody');if(!el)return;const sig=JSON.stringify([CH,CV,chBusy,GM,ME?.id,TEAM,['U','S'].map(s=>CH?.sides?chVeh(CH.sides[s]||{}):0)]);if(sig===chSig)return;chSig=sig;
 const P=PC();if(!P)return;$('#chNew').classList.toggle('hide',!GM||chOn()&&CH.ph!=='koniec');
 if(!CH){el.innerHTML=`<p class="mut">Nie trwa żaden pościg.${GM?' Kliknij „🏁 Nowy pościg”, ustaw strony i dystans.':' Gdy MG go rozpocznie, tutaj wybierzesz manewr.'}</p>`;return}
 const st=CH,ph=st.ph,dist=Math.max(0,+st.dist||0),busy=chBusy?' disabled':'';
 const track=`<div class="chtrack">${[0,1,2,3,4,5].map(i=>`<div class="${i===Math.min(5,dist)?'on':''}"><b>${i<5?P.DIST[i][0]:'Ucieczka'}</b><small>${i<5?P.DIST[i][1]:'poza zasięgiem'}</small></div>`).join('')}</div>`;
 let gm='';
 if(GM){const obSel=`<select data-cha="obs" title="Przeszkoda ustawiona ręcznie"${busy}><option value="0">— przeszkoda ręcznie —</option>${P.OBST[st.kind].map((o,i)=>`<option value="${i+1}" ${st.obs===i+1?'selected':''}>${i+1}. ${esc(o.n)}</option>`).join('')}</select>`;
  gm=`<div class="chgm tools">${chBusy?'<span class="chip warn">⏳ rzucam kośćmi…</span>':''}
  ${ph==='wybór'?`<button class="pri" data-cha="draw"${busy}>🃏 Losuj przeszkodę</button>${obSel}`:''}
  ${ph==='przeszkoda'?`<button class="pri" data-cha="resolve"${busy}>▶ Odkryj manewry i rozstrzygnij</button>${obSel}`:''}
  ${ph==='wynik'?`<button class="pri" data-cha="next"${busy}>Następna runda ▶</button>`:''}
  ${st.prev&&(ph==='wynik'||ph==='koniec')?`<button data-cha="undo"${busy}>↶ Cofnij rozstrzygnięcie</button>`:''}
  <span class="f1"></span>${ph!=='koniec'&&(st.sides.U.veh||st.sides.S.veh)?`<button class="sm ${st.open?'on':''}" data-cha="open"${busy} title="Biegacze kontra pojazdy: na otwartym terenie Goń kierowcy ścigającego biegacza jest ułatwione">${st.open?'✓ ':''}otwarty teren</button>`:''}${ph!=='koniec'?`<span class="mut">dystans</span><button class="sm" data-cha="d-"${busy}>−</button><button class="sm" data-cha="d+"${busy}>+</button><button class="sm" data-cha="end"${busy}>🏁 Zakończ</button>`:`<button data-cha="close"${busy}>Zamknij pościg</button>`}</div>`}
 const picks=(ph==='wybór'||ph==='przeszkoda')?['U','S'].filter(chCan).map(s=>chPickHtml(st,s)).join(''):'';
 const hist=(st.hist||[]).slice(0,-1).reverse();
 el.innerHTML=`<div class="chhead"><b>Pościg ${esc((P.KINDS[st.kind]||'').toLowerCase())}</b> · runda ${esc(st.round)} · <span class="chip">${esc(CHPH[ph]||ph)}</span></div>
 ${track}${ph==='koniec'&&st.end?`<div class="chend">🏁 ${esc(st.end.why)}${st.end.win?` – wygrywa: <b>${esc(chNameOf(st,st.end.win))}</b>`:''}${st.end.hide?'<br><small>MG może zamiast końca pościgu dać uciekającemu atak z zasadzki z wybranego dystansu.</small>':''}</div>`:''}
 <div class="chsides">${chSideHtml(st,'U')}${chObsHtml(st)}${chSideHtml(st,'S')}</div>${gm}${picks}
 ${ph==='wynik'||ph==='koniec'?chResHtml(st.last):st.last?`<details class="chprev"><summary>Poprzednia runda</summary>${chResHtml(st.last)}</details>`:''}
 ${hist.length?`<details class="chprev"><summary>Historia pościgu (${hist.length})</summary>${hist.map(l=>chResHtml(l)).join('')}</details>`:''}
 ${st.sides.U.veh||st.sides.S.veh?`<details class="chprev"><summary>Uszkodzenia pojazdu (K12)</summary><ol class="chcrit">${P.CRIT.map(k=>`<li><b>${esc(k.n)}</b> – ${esc(k.d)}</li>`).join('')}</ol>
 <p class="mut">Uszkodzenie to odpowiednik rany: losuje się je, gdy atak przebije Pancerz pojazdu, Kością Ran ataku – taran: Wytrzymałość taranującego zaokrąglona w górę do kości (do 6 → K6, 7–8 → K8, 9–10 → K10, 11+ → K12), atak wręcz zawsze K6, broń – jej kość (💥 trafienie). Pancerz pojazdu: dwie kości jego poziomu, każdy sukces −1 obrażenie. Pojazd z obrażeniami równymi Wytrzymałości albo większymi jest Rozbity. Rozbity spinner spada: każdy na pokładzie K3 + 1 za strefę wysokości, mniej o Pancerz i sukcesy testu Sprawności. Naprawa: test Techniki raz na Zmianę (karta pojazdu 🔧), każdy sukces −1 obrażenie; uszkodzony silnik albo broń – osobny test Techniki, cała Zmiana (MG zdejmuje status ×).</p></p></details>`:''}`}
async function chPut(st){await S.put(tp('table/chase'),st)}
async function chDraw(){if(!GM||chBusy||!chOn()||CH.ph!=='wybór')return;const miss=['U','S'].filter(s=>!CV[s]);
 if(miss.length&&!await ask('Nie wszyscy wybrali manewr',`${miss.map(s=>esc(chNameOf(CH,s))).join(' i ')} – brak wyboru. Po odkryciu przeszkody nie da się już wybrać ani zmienić manewru (można tylko zrezygnować). Losować mimo to?`))return;
 chBusy=true;renderChase();try{const r=await R(['A']),n=Math.min(12,r.vals[0].v),ob=PC().OBST[CH.kind][n-1];
  await chPut({...CH,obs:n,ph:'przeszkoda'});log({who:'Pościg',kind:'info',label:`Przeszkoda (k12 = ${n}): ${ob.n}`,vals:[],x:0,s:0,f:0,note:ob.d+' '+PC().obsTxt(ob)})}
 catch(e){toast('Losowanie się nie udało – brak połączenia z serwerem.')}chBusy=false;renderChase()}
async function chResolve(){if(!GM||chBusy||!chOn()||CH.ph!=='przeszkoda')return;const miss=['U','S'].filter(s=>!CV[s]);
 if(miss.length&&!await ask('Brak wyboru manewru',`${miss.map(s=>esc(chNameOf(CH,s))).join(' i ')} – nie wybrano manewru. Rozstrzygnąć jako „bez manewru”?`))return;
 chBusy=true;renderChase();
 const st=chFromCards(JSON.parse(JSON.stringify(CH))),picks={U:CV.U?.m?CV.U:null,S:CV.S?.m?CV.S:null};
 try{const r=await PC().resolve(st,picks,chIo(st));
  const prev={dist:st.dist,sides:JSON.parse(JSON.stringify(st.sides)),round:st.round,obs:st.obs,picks};
  const names={U:chNameOf(st,'U'),S:chNameOf(st,'S')},d0=st.dist;
  for(const s of['U','S'])if(r.dmg[s])st.sides[s].dmg=(+st.sides[s].dmg||0)+r.dmg[s];
  prev.cas=await chCasualties(st,r,chIo(st));
  for(const s of['U','S']){st.sides[s].cr=r.cr[s];if(r.end?.wreck===s&&st.sides[s].veh)st.sides[s].dmg=Math.max(+st.sides[s].dmg||0,+st.sides[s].hp||0);if(r.end?.boom&&r.end.wreck===s)chBoom(st.sides[s])}
  const dist=Math.max(0,r.dist);
  if(r.swap){const a=st.sides.U;st.sides.U=st.sides.S;st.sides.S=a}
  const last={round:st.round,obs:st.obs,kind:st.kind,man:r.man,names,lines:r.lines,d0,d1:dist,swap:!!r.swap,hurt:r.hurt};
  st.hist=[...(st.hist||[]),last].slice(-12);st.last=last;st.dist=dist;st.prev=prev;
  if(r.end){st.ph='koniec';st.end=r.end}else st.ph='wynik';
  await chPut(st);S.del(tp('table/cv-U'));S.del(tp('table/cv-S'));chToCards(st,`Pościg, runda ${last.round}`);
  const hurt='';
  log({who:'Pościg',kind:'info',label:`Pościg – runda ${last.round}: ${PC().distName(dist)}${r.end?' – KONIEC':''}`,vals:[],x:0,s:0,f:0,note:r.lines.filter(l=>l.c!=='pick').map(l=>l.t).join(' ')+(hurt?' '+hurt:'')+(r.end?' Koniec: '+r.end.why+'.':'')})}
 catch(e){toast('Rozstrzygnięcie przerwane – brak połączenia z serwerem. Spróbuj jeszcze raz.')}
 chBusy=false;renderChase()}
/* trafienie pojazdu poza rozstrzygnięciem rundy – np. ostrzał z karty postaci: uszkodzenia po pancerzu i ewentualny krytyk */
async function chHit(s){if(!GM||chBusy||!CH?.sides?.[s]?.veh)return;
 const f=await form(`Trafienie w pojazd: ${chNameOf(CH,s)}`,[['n','Obrażenia ataku (przed Pancerzem pojazdu – Pancerz rzuci aplikacja)',2],['die','Kość Ran – uszkodzenie z tabeli K12, jeśli atak przebije Pancerz',0,'select',[['0','bez uszkodzenia (nie atak)'],['6','K6 (atak wręcz – zawsze K6)'],['8','K8'],['10','K10'],['12','K12']]]]);
 if(!f||f==='del')return;const n=Math.max(0,Math.min(40,Math.round(+f.n||0))),die=[6,8,10,12].includes(+f.die)?+f.die:0;if(!n)return;
 chBusy=true;renderChase();
 try{const st=chFromCards(JSON.parse(JSON.stringify(CH))),io=chIo(st),r=await PC().vehHit(st,s,n,die,io);
  st.sides[s].dmg=(+st.sides[s].dmg||0)+r.n;await chCasualties(st,r,io);st.sides[s].cr=r.cr[s];if(r.end?.wreck===s)st.sides[s].dmg=Math.max(+st.sides[s].dmg||0,+st.sides[s].hp||0);if(r.end?.boom)chBoom(st.sides[s]);
  const l={round:st.round,obs:0,kind:st.kind,lines:r.lines,d0:st.dist,d1:st.dist,hit:1};st.hist=[...(st.hist||[]),l].slice(-12);
  if(st.ph==='wynik'||st.ph==='koniec')st.last=l;if(r.end){st.ph='koniec';st.end=r.end;st.last=l}st.prev=null;
  await chPut(st);chToCards(st,'Trafienie w pościgu');
  log({who:'Pościg',kind:'hit',label:`Trafienie w pojazd: ${chNameOf(st,s)}`,vals:[],x:0,s:0,f:0,note:r.lines.map(x=>x.t).join(' ')+(r.end?' Koniec: '+r.end.why+'.':'')})}
 catch(e){toast('Trafienie nie zostało zapisane – brak połączenia z serwerem.')}
 chBusy=false;renderChase()}
async function chUndo(){if(!GM||!CH?.prev)return;if(!await ask('Cofnąć rozstrzygnięcie?','Dystans, strony i przeszkoda wrócą do stanu sprzed rozstrzygnięcia, a wybrane manewry wrócą na swoje miejsca. Rzuty zostają w dzienniku.'))return;
 const p=CH.prev,hist=(CH.hist||[]).slice(0,-1);
 const back={...CH,dist:p.dist,sides:p.sides,round:p.round,obs:p.obs,ph:'przeszkoda',end:null,prev:null,hist,last:hist[hist.length-1]||null};await chPut(back);chToCards(back,'Cofnięcie rundy pościgu');chUnhurt(p.cas);
 for(const s of['U','S'])if(p.picks?.[s])S.put(tp('table/cv-'+s),p.picks[s])}
async function chAct(op,a,x){if(!GM||!CH)return;
 if(op==='crx'){const sd={...CH.sides[a],cr:{...(CH.sides[a].cr||{}),[x]:0}};return chPut({...CH,sides:{...CH.sides,[a]:sd}})}
 if(op==='hit')return chHit(a);
 if(op==='draw')return chDraw();if(op==='resolve')return chResolve();if(op==='undo')return chUndo();
 if(op==='next')return chPut({...CH,round:(+CH.round||1)+1,ph:'wybór',obs:0,prev:null});
 if(op==='d+'||op==='d-')return chPut({...CH,dist:Math.max(0,(+CH.dist||0)+(op==='d+'?1:-1))});
 if(op==='alt+'||op==='alt-'){const sd={...CH.sides[a],alt:Math.max(0,Math.min(20,(+CH.sides[a].alt||0)+(op==='alt+'?1:-1)))};return chPut({...CH,sides:{...CH.sides,[a]:sd}})}
 if(op==='open')return chPut({...CH,open:CH.open?0:1});
 if(op==='dmg+'||op==='dmg-'){const sd={...CH.sides[a]},v=chVeh(sd);sd.hp=v.hp;sd.dmg=Math.max(0,Math.min(v.hp||99,v.dmg+(op==='dmg+'?1:-1)));const st={...CH,sides:{...CH.sides,[a]:sd}};await chPut(st);return chToCards(st,'Korekta MG w pościgu')}
 if(op==='end'){const r=await form('Zakończ pościg',[['why','Jak się skończył?','Uciekający się poddaje']]);if(!r||r==='del')return;
  await chPut({...CH,ph:'koniec',end:{why:String(r.why||'Koniec pościgu').slice(0,200)},prev:null});S.del(tp('table/cv-U'));S.del(tp('table/cv-S'));
  return log({who:'Pościg',kind:'info',label:'Pościg zakończony',vals:[],x:0,s:0,f:0,note:String(r.why||'')})}
 if(op==='close'){if(!await ask('Zamknąć pościg?','Panel się wyczyści. Przebieg pościgu zostaje w dzienniku.'))return;const tmp=(CH.tmp||[]).filter(id=>stashes.some(x=>x.id===id));
  S.del(tp('table/cv-U'));S.del(tp('table/cv-S'));await S.del(tp('table/chase'));
  if(tmp.length&&await ask('Tymczasowe karty pojazdów',`Usunąć karty pojazdów utworzone na czas pościgu (${tmp.map(id=>esc(stashes.find(x=>x.id===id)?.name||'')).join(', ')})? „Anuluj” zostawia je w „Pojazdy i bazy” – np. gdy drużyna przejmuje wóz.`))for(const id of tmp)S.del('stash/'+id)}}
$('#chBody').addEventListener('click',e=>{const m=e.target.closest('[data-chm]');if(m&&!m.disabled){const[s,k]=m.dataset.chm.split('|');if(!chCan(s)||!chOn()||CH.ph!=='wybór')return;
  const o=CV[s]&&CV[s].m?CV[s]:{};return S.put(tp('table/cv-'+s),{m:k,po:o.po||'atak',pass:false,push:!!o.push})}
 const b=e.target.closest('button[data-cha]');if(b){const[op,a,x]=b.dataset.cha.split('|');chAct(op,a,x)}});
$('#chBody').addEventListener('change',e=>{const t=e.target;
 if(t.dataset.chp){const s=t.dataset.chp;if(CV[s]&&chCan(s))S.put(tp('table/cv-'+s),{...CV[s],pass:t.checked});return}
 if(t.dataset.chf){const s=t.dataset.chf;if(CV[s]&&chCan(s))S.put(tp('table/cv-'+s),{...CV[s],push:t.checked});return}
 if(t.dataset.chpo){if(CV.S&&CV.S.m&&chCan('S'))S.put(tp('table/cv-S'),{...CV.S,po:t.value});else toast('Najpierw wybierz manewr.');return}
 if(t.dataset.cha==='obs'&&GM&&CH){const n=+t.value;chPut({...CH,obs:n,ph:n?'przeszkoda':'wybór'})}});
/* nowy pościg: strony, prowadzący, pojazdy, dystans */
function chSideForm(s,kind){const cs=chars.filter(c=>c.game===GAME?.id&&(!TEAM||c.group===TEAM)),vdef=kind==='powietrzny'?'AV – latający pojazd':kind==='naziemny'?'Samochód osobowy':'';
 const vs=(typeof stashes!=='undefined'?stashes:[]).filter(x=>x.kind==='veh'&&x.veh);
 return`<fieldset class="chf" data-side="${s}"><legend>${s==='U'?'🏃 Uciekający':'🎯 Ścigający'}</legend>
 <div class="row"><div><label>Nazwa strony</label><input data-f="name" placeholder="${s==='U'?'np. Kurier Arasaki':'np. Nasza drużyna'}"></div>
 <div><label>Prowadzący (jego pule idą do testów)</label><select data-f="lead"><option value="">NPC – pule poniżej</option>${cs.map(c=>`<option value="${esc(c.id)}" ${s==='S'&&c.id===cs[0]?.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select></div></div>
 <div class="row chnpc"><div><label>NPC: ruch</label><input data-f="mov" value="CC"></div><div><label>zmysły</label><input data-f="sen" value="CC"></div><div><label>gadka</label><input data-f="soc" value="CD"></div><div><label>walka</label><input data-f="fig" value="CC"></div></div>
 <div class="row"><div><label>Pojazd</label><select data-f="veh"><option value="">🦶 pieszo</option>${Object.entries(VPRE).map(([k,v])=>`<option value="${esc(k)}" data-hp="${v.hp}" data-zw="${v.zw||'C'}" data-pz="${v.pz||''}" ${k===vdef?'selected':''}>${esc(k)} (wytrz. ${v.hp})</option>`).join('')}${vs.length?`<optgroup label="pojazdy drużyny – uszkodzenia zapiszą się w karcie">${vs.map(x=>`<option value="st:${esc(x.id)}" data-hp="${+x.veh.hp||0}" data-zw="${esc(x.veh.zw||'C')}" data-pz="${esc(x.veh.pz||'')}">${esc(x.name)} (wytrz. ${Math.max(0,(+x.veh.hp||0)-(+x.veh.dmg||0))}/${+x.veh.hp||0})</option>`).join('')}</optgroup>`:''}</select></div>
 <div><label>Wytrzymałość</label><input data-f="hp" type="number" min="1" value="${VPRE[vdef]?.hp||''}"></div>
 <div><label>Zwrotność</label><select data-f="zw">${LV.slice().reverse().map(l=>`<option ${l===(VPRE[vdef]?.zw||'C')?'selected':''}>${l}</option>`).join('')}</select></div>
 <div><label>Pancerz pojazdu</label><select data-f="pz"><option value="">brak</option>${LV.slice().reverse().map(l=>`<option ${l===(VPRE[vdef]?.pz||'')?'selected':''}>${l}</option>`).join('')}</select></div>
 ${kind==='powietrzny'?`<div><label>Wysokość (strefy)</label><input data-f="alt" type="number" min="0" max="20" value="1"></div>`:''}
 <div><label class="ck" style="margin-top:22px"><input type="checkbox" data-f="armed" style="width:auto;min-height:0"> zamontowana broń</label></div>
 <div><label>Modyfikator MG</label><select data-f="mod">${[-2,-1,0,1,2].map(v=>`<option value="${v}" ${v===0?'selected':''}>${v>0?'+':''}${v}${v?' poziom':''}</option>`).join('')}</select></div></div>
 <div class="chpas"><label>Kto jedzie / biegnie z tą stroną – obrażenia z pościgu trafią do ich kart (prowadzący zawsze)</label>
 ${cs.map(c=>`<label><input type="checkbox" data-pas value="c:${esc(c.id)}" style="width:auto;min-height:0"> ${esc(c.name)}</label>`).join('')}${toks.filter(t=>!t.char).map(t=>`<label><input type="checkbox" data-pas value="t:${esc(t.id)}" style="width:auto;min-height:0"> ${esc(t.name||'NPC')} <small class="mut">(żeton)</small></label>`).join('')||''}${cs.length||toks.some(t=>!t.char)?'':'<span class="mut">brak postaci i żetonów NPC w tej drużynie</span>'}</div></fieldset>`}
function chSetup(){if(!GM||noTeam())return;const w=$('#chSet');const kind=w.dataset.kind||'pieszy';
 w.innerHTML=`<h3>Nowy pościg</h3><div class="row"><div><label>Rodzaj (tabela przeszkód)</label><select id="chK">${Object.entries(PC().KINDS).map(([k,v])=>`<option value="${k}" ${k===kind?'selected':''}>${esc(v)}</option>`).join('')}</select></div>
 <div><label>Dystans na start (najwyżej Daleki)</label><select id="chD">${PC().DIST.slice(0,4).map((d,i)=>`<option value="${i}" ${i===2?'selected':''}>${esc(d[0])}</option>`).join('')}</select></div>
 <div><label class="ck" style="margin-top:22px"><input type="checkbox" id="chO" style="width:auto;min-height:0"> otwarty teren (pojazd goni biegacza – Goń ułatwione)</label></div></div>
 ${chSideForm('U',kind)}${chSideForm('S',kind)}
 <p class="mut">Pościg wieloosobowy: manewry i testy wykonuje najwolniejsza osoba albo pojazd po każdej stronie (najmniejsza suma kości bazowych; przy remisie wybieracie) – wybierz ją jako prowadzącego. Strzelać może każdy uczestnik (⚔ w karcie postaci). W pojeździe testy [Prowadzenie] idą ze Zwrotności pojazdu zamiast cechy. Modyfikator MG – tylko gdy sam coś ustalisz, domyślnie 0.</p>
 <div class="tools"><button class="pri" id="chGo">🏁 Zaczynamy</button><button id="chX">Anuluj</button></div>`;
 for(const fs of w.querySelectorAll('fieldset'))fs.querySelector('.chnpc').classList.toggle('hide',!!fs.querySelector('[data-f=lead]').value);
 w.classList.remove('hide');w.scrollIntoView({block:'nearest'})}
$('#chNew').onclick=()=>{if(chOn()&&CH.ph!=='koniec')return;chSetup()};
$('#chSet').addEventListener('change',e=>{const t=e.target;if(t.id==='chK'){$('#chSet').dataset.kind=t.value;return chSetup()}
 if(t.dataset.f==='veh'){const o=t.selectedOptions[0],fs=t.closest('fieldset');fs.querySelector('[data-f=hp]').value=o?.dataset.hp||'';fs.querySelector('[data-f=zw]').value=o?.dataset.zw||'C';fs.querySelector('[data-f=pz]').value=o?.dataset.pz||''}
 if(t.dataset.f==='lead')t.closest('fieldset').querySelector('.chnpc').classList.toggle('hide',!!t.value)});
$('#chSet').addEventListener('click',async e=>{if(e.target.id==='chX'){$('#chSet').classList.add('hide');return}
 if(e.target.id!=='chGo'||!GM||noTeam())return;const sides={};
 for(const fs of $$('#chSet fieldset')){const f=k=>fs.querySelector(`[data-f=${k}]`).value.trim(),lv=v=>[...v.toUpperCase()].filter(x=>LV.includes(x)).slice(0,2).join('')||'CC';
  const lead=f('lead'),vv=f('veh'),card=vv.startsWith('st:')?stashes.find(x=>x.id===vv.slice(3)&&x.veh):null,veh=card?card.name:vv;
  const pas=[...fs.querySelectorAll('[data-pas]:checked')].map(i=>i.value).slice(0,20);
  sides[fs.dataset.side]={pas,name:f('name').slice(0,60),lead,npc:lead?null:{mov:lv(f('mov')),sen:lv(f('sen')),soc:lv(f('soc')),fig:lv(f('fig'))},veh:veh.slice(0,60),hp:card?+card.veh.hp||1:veh?Math.max(1,Math.min(99,Math.round(+f('hp')||6))):0,ar:0,zw:veh?f('zw')||'C':'',pz:veh?f('pz'):'',armed:veh&&fs.querySelector('[data-f=armed]').checked?1:0,alt:fs.querySelector('[data-f=alt]')?Math.max(0,Math.min(20,Math.round(+f('alt')||0))):0,mod:+f('mod')||0,dmg:card?+card.veh.dmg||0:0,...(card?{st:card.id}:{})}}
 if(sides.U.st&&sides.U.st===sides.S.st)return info('Ten sam pojazd','Jeden pojazd nie może jechać po obu stronach pościgu.');
 if(sides.U.lead&&sides.U.lead===sides.S.lead)return info('Ta sama postać','Jedna postać nie może prowadzić obu stron pościgu.');
 const st={on:1,kind:$('#chK').value,round:1,ph:'wybór',dist:+$('#chD').value,open:$('#chO')?.checked?1:0,obs:0,sides,hist:[],last:null,end:null,prev:null,t:Date.now()};
 const both=sides.U.pas.filter(k=>sides.S.pas.includes(k)||k==='c:'+sides.S.lead);if(both.length||sides.S.pas.includes('c:'+sides.U.lead))return info('Ktoś jest po obu stronach','Ta sama postać albo ten sam żeton nie może jechać z obiema stronami pościgu.');
 st.tmp=[];for(const s of['U','S']){const sd=sides[s];if(!sd.veh||sd.st)continue;const pre=VPRE[sd.veh]||{},id=rid(),pc=!!byId(sd.lead);
  await S.put('stash/'+id,{kind:'veh',name:`${sd.veh} – ${chNameOf(st,s)}`.slice(0,80),type:sd.veh,where:'pościg – karta tymczasowa',desc:'Utworzona automatycznie na czas pościgu. Przy zamykaniu pościgu MG może ją usunąć albo zostawić.',
   share:pc?'team':'private',team:pc?TEAM:'',veh:{hp:sd.hp,dmg:0,ap:pre.ap||0,as:pre.as||0,ar:pre.ar||0,spd:pre.spd||0,seats:pre.seats||0,cap:pre.cap||0,zw:sd.zw||'C',pz:sd.pz||''},boxes:[]});sd.st=id;st.tmp.push(id)}
 S.del(tp('table/cv-U'));S.del(tp('table/cv-S'));await chPut(st);$('#chSet').classList.add('hide');
 log({who:'Pościg',kind:'info',label:`Pościg się zaczyna: ${chNameOf(st,'U')} ucieka, ${chNameOf(st,'S')} goni`,vals:[],x:0,s:0,f:0,note:`${PC().KINDS[st.kind]}, dystans: ${PC().distName(st.dist)}.`})});
chReady=true;chSeen=CH?.t||0;renderChase();
}

/* paleta kolorów całego systemu (zapamiętana w tej przeglądarce) */
document.querySelector('#themeSel').value=document.documentElement.dataset.theme||'';
document.querySelector('#themeSel').onchange=()=>{const t=document.querySelector('#themeSel').value;window.mnTheme(t);try{localStorage.setItem('mn-theme',t)}catch(e){}};
