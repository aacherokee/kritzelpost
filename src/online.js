/* Online-Modus: Das Handy der Gastgeberin hält den Spielstand (H), alle anderen bekommen nur ihre Sicht. */
const NETKEY='kritzelpost-net',ABC='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',PEER=self.KP_PEER||{};
const rid=n=>[...crypto.getRandomValues(new Uint8Array(n))].map(x=>ABC[x%32]).join('');
let N=null,H=null,peer=null,conn=null,conns=new Map(),W=null,lastK='',until=0,sent='',autoK='',netInk=[],heard=0,lock=null,gen=0;
const loadNet=()=>{try{return JSON.parse(localStorage.getItem(NETKEY))}catch{return null}};
const saveNet=()=>{try{localStorage.setItem(NETKEY,JSON.stringify({...N,H}))}catch{}};
const myId=()=>{const o=loadNet();return o?.pid||rid(20)};
const tell=(c,m)=>{try{if(c?.open)c.send(JSON.stringify(m))}catch{}};
const send=m=>N?.role=='host'?handle(0,m):tell(conn,m);
const status=t=>{const b=$('#net');b.textContent=t;b.hidden=!t};
const awake=async()=>{try{if(N&&document.visibilityState=='visible')lock=await navigator.wakeLock?.request('screen')}catch{}};
document.addEventListener('visibilitychange',awake);
const quitNet=()=>{if(!N)return;if(N.role=='host')for(const c of conns.values())tell(c,{t:'bye'});else tell(conn,{t:'leave'});const p=peer,pid=N.pid;gen++;N=H=peer=conn=W=null;conns.clear();lastK='';status('');setTimeout(()=>p?.destroy(),400);try{localStorage.setItem(NETKEY,JSON.stringify({pid}))}catch{}lock?.release?.();if(location.hash)history.replaceState(null,'',location.pathname+location.search)};

/* Verbindung */
const openPeer=()=>{const g=++gen,again=ms=>setTimeout(()=>{if(g==gen&&N)openPeer()},ms);peer?.destroy();
 const host=N.role=='host',p=peer=host?new Peer('kritzelpost-'+N.code.toLowerCase(),PEER):new Peer(PEER);
 p.on('open',()=>{if(g!=gen)return;if(host)status('');else dial(g)});
 p.on('disconnected',()=>setTimeout(()=>{if(g==gen&&!p.destroyed)try{p.reconnect()}catch{}},1500));
 p.on('error',e=>{if(g!=gen)return;
  if(host&&e.type=='unavailable-id'){if(H.players.length<2&&!N.old){N.code=rid(5);saveNet();push();again(50)}else{status('Raum wird wieder geöffnet …');again(3000)}return}
  if(host&&(p.open||e.type=='peer-unavailable'))return;
  status(host?'Keine Verbindung zum Vermittlungsserver. Neuer Versuch …':e.type=='peer-unavailable'?'Raum '+N.code+' nicht gefunden. Neuer Versuch …':'Verbindung unterbrochen. Neuer Versuch …');again(3000)});
 if(host)p.on('connection',c=>{c.on('data',d=>{let m;try{m=JSON.parse(d)}catch{return}if(g==gen&&m&&typeof m=='object')recv(c,m)});c.on('close',()=>{if(g==gen&&conns.get(c.pid)==c)offline(c.pid)})})};
const dial=g=>{const c=conn=peer.connect('kritzelpost-'+N.code.toLowerCase(),{reliable:true});heard=Date.now();
 c.on('open',()=>{if(g!=gen)return;heard=Date.now();tell(c,{t:'join',pid:N.pid,name:N.name})});
 c.on('data',d=>{if(g!=gen)return;heard=Date.now();let m;try{m=JSON.parse(d)}catch{return}fromHost(m)});
 c.on('close',()=>{if(g==gen){status('Verbindung unterbrochen. Neuer Versuch …');setTimeout(()=>{if(g==gen&&N)openPeer()},1500)}})};
const fromHost=m=>{if(m.t=='view'){status('');show(m.v)}
 else if(m.t=='ink'){netInk.length=Math.min(netInk.length,m.from);netInk.push(...m.ss);const c=$('#watch');if(c)paint(c,netInk)}
 else if(m.t=='book')savePdf(m.book);
 else if(m.t=='bye'||m.t=='full'){quitNet();page(`<div class="wrap mid"><h1 tabindex="-1">${m.t=='bye'?'Der Raum ist zu':'Der Raum ist voll'}</h1><p>${m.t=='bye'?'Das Spiel wurde beendet, oder du wurdest entfernt.':'Mehr als 10 Leute passen nicht hinein.'}</p><button class="go" data-a="view" data-x="home">Zum Start</button></div>`)}};
const offline=pid=>{conns.delete(pid);const p=H?.players.find(p=>p.pid==pid);if(p&&p.on){p.on=false;checkAll();push(true)}};
const recv=(c,m)=>{c.seen=Date.now();
 if(m.t=='join'){if(typeof m.pid!='string'||m.pid.length>40||m.pid==N.pid)return;let p=H.players.find(p=>p.pid==m.pid);
  if(!p){if(H.players.filter(p=>!p.gone).length>=10){tell(c,{t:'full'});return}H.players.push(p={pid:m.pid,pts:0})}
  p.name=String(m.name||'').trim().slice(0,16)||'Gast';p.on=true;p.gone=false;const o=conns.get(m.pid);c.pid=m.pid;conns.set(m.pid,c);if(o&&o!=c)o.close();push();return}
 const i=H.players.findIndex(p=>p.pid==c.pid);if(i<1||conns.get(c.pid)!=c)return;
 if(m.t=='ping')return tell(c,{t:'pong'});
 if(m.t=='book')return tell(c,{t:'book',book:bookOf()});
 if(m.t=='leave'){H.players[i].gone=true;return offline(c.pid)}
 if(['text','ink','pts','guess','word'].includes(m.t))handle(i,m)};

/* Spielregeln, nur beim Gastgeber */
const bookOf=()=>H.book?H.chains.map((c,p)=>({title:'Post von '+H.book[H.in[p]],items:c.map(e=>({...e,name:H.book[e.by]}))})):[];
const clean=a=>(Array.isArray(a)?a:[]).slice(0,2000).map(s=>s?.clear?{clear:1}:{c:INK.includes(s?.c)?s.c:'#ffffff',w:Math.min(100,Math.max(1,+s?.w||6)),p:(Array.isArray(s?.p)?s.p:[]).slice(0,8000).map(n=>Math.round(Math.min(1300,Math.max(-300,+n||0))))}).filter(s=>s.clear||s.p.length>1&&s.p.length%2==0);
const norm=s=>s.toLowerCase().replace(/ß/g,'ss').normalize('NFD').replace(/[^a-z0-9]/g,'');
const arm=s=>H.end=s?Date.now()+s*1000:0;
const chainOf=(pos,step=H.step)=>((pos-step)%H.in.length+H.in.length)%H.in.length;
const isDraw=()=>H.step%2==1;
const drawer=()=>H.in[H.turn%H.in.length];
const nextStep=()=>{H.in.forEach((i,pos)=>{const c=H.chains[chainOf(pos)];if(c.length<=H.step)c.push(isDraw()?{by:i,ink:[]}:{by:i,t:H.step?'Keine Ahnung':H.opts[pos][0]})});
 H.done=[];if(++H.step==H.in.length){H.ph='rev';H.book=H.players.map(p=>p.name);H.rev={c:0,k:1};arm(0)}else arm(isDraw()?H.time:H.time&&60)};
const newTurn=()=>{H.sub='choose';H.opts=[word(),word(),word()];H.word='';H.ink=[];H.hit=[];H.feed=[];arm(0)};
const over=()=>{H.sub='over';arm(0)};
const checkAll=()=>{if(H.ph=='live'&&H.sub=='draw'){const g=H.in.filter(i=>i!=drawer()&&H.players[i].on);if(H.hit.length&&g.every(i=>H.hit.includes(i))){over();return 1}}};
const ctl={
 set:m=>{H[m.k]=m.x},
 kick:m=>{const p=H.players[m.i];if(H.ph!='lobby'||!m.i||!p)return;tell(conns.get(p.pid),{t:'bye'});conns.delete(p.pid);H.players.splice(m.i,1)},
 start:()=>{H.players=H.players.filter((p,i)=>!i||p.on);H.in=shuf(H.players.map((_,i)=>i));if(H.in.length<3)return;H.n++;H.book=null;
  if(H.mode=='post'){H.ph='work';H.step=0;H.done=[];H.chains=H.in.map(()=>[]);H.opts=H.in.map(()=>[0,1,2].map(()=>deal('phr',PHRASES)));arm(H.time&&60)}
  else{H.ph='live';H.turn=0;H.players.forEach(p=>p.pts=0);newTurn()}},
 force:()=>{if(H.ph=='work')nextStep();else if(H.ph=='live'&&H.sub!='over')over()},
 next:()=>{if(H.ph=='rev'){const r=H.rev;if(r.k<H.in.length)r.k++;else if(r.c<H.in.length-1){r.c++;r.k=1}else H.ph='lobby'}
  else if(H.ph=='live'&&H.sub=='over'){if(++H.turn>=H.in.length*H.rounds)H.sub='win';else newTurn()}},
 lobby:()=>{H.ph='lobby';arm(0)}};
const handle=(i,m)=>{if(!H)return;if(m.t=='ctl'){if(i==0&&ctl[m.a]){ctl[m.a](m);push()}return}
 const pos=H.in?.indexOf(i)??-1;if(pos<0)return;
 if(H.ph=='work'&&(m.t=='text'||m.t=='ink')){if(m.s!==H.step||H.done.includes(i)||(m.t=='ink')!=isDraw())return;const t=String(m.v??'').trim().slice(0,60);
  H.chains[chainOf(pos)][H.step]=isDraw()?{by:i,ink:clean(m.ink)}:{by:i,t:t||(H.step?'Keine Ahnung':H.opts[pos][0])};H.done.push(i);if(H.done.length==H.in.length)nextStep();return push()}
 if(H.ph!='live')return;
 if(m.t=='word'&&H.sub=='choose'&&i==drawer()&&H.opts[m.x]){H.word=H.opts[m.x];H.sub='draw';arm(H.time||120);return push()}
 if(H.sub!='draw')return;
 if(m.t=='pts'&&i==drawer()){const f=Math.max(0,Math.min(H.ink.length,m.from|0)),ss=clean(m.ss);H.ink.length=f;H.ink.push(...ss);for(const p of H.in)if(p!=i){if(!p)fromHost({t:'ink',from:f,ss});else tell(conns.get(H.players[p].pid),{t:'ink',from:f,ss})}return}
 if(m.t=='guess'&&i!=drawer()&&!H.hit.includes(i)){const t=String(m.v??'').trim().slice(0,40);if(!t)return;
  if(norm(t)==norm(H.word)){H.hit.push(i);const p=Math.max(1,4-H.hit.length);H.players[i].pts+=p;if(H.hit.length<4)H.players[drawer()].pts++;H.feed.push({i,ok:p})}else H.feed.push({i,t});
  H.feed=H.feed.slice(-5);checkAll();push(H.sub=='draw')}};
const viewFor=(i,lite)=>{const pos=H.in?.indexOf(i)??-1,v={me:i,host:!i,code:N.code,ppl:H.players.map(p=>({n:p.name,on:p.on||false,pts:p.pts||0,gone:p.gone||false})),left:H.end?Math.max(0,Math.ceil((H.end-Date.now())/1000)):0};
 if(H.ph=='lobby')return{...v,ph:'lobby',book:!!H.book,mode:H.mode,time:H.time,rounds:H.rounds,k:'l'+JSON.stringify([v.ppl,H.mode,H.time,H.rounds,N.code,!!H.book])};
 v.k=H.n+'-';
 if(pos<0)return{...v,ph:'late',k:v.k+'late'};
 if(H.ph=='work'){v.miss=H.in.filter(j=>!H.done.includes(j));v.s=H.step;if(H.done.includes(i))return{...v,ph:'wait',k:v.k+'w'+H.step};
  const last=H.step?H.chains[chainOf(pos)][H.step-1]:{};return{...v,ph:H.step?isDraw()?'draw':'guess':'write',opts:H.step?[]:H.opts[pos],t:last.t,ink:last.ink,k:v.k+'s'+H.step}}
 if(H.ph=='rev')return{...v,ph:'rev',c:H.rev.c,n:H.in.length,owner:H.in[H.rev.c],chain:H.chains[H.rev.c].slice(0,H.rev.k),k:v.k+'r'+H.rev.c+'.'+H.rev.k};
 const d=drawer();Object.assign(v,{d,sub:H.sub,turn:H.turn+1,all:H.in.length*H.rounds,hit:H.hit,feed:H.feed,k:v.k+'t'+H.turn+H.sub+(i==d)});
 if(H.sub=='choose')return{...v,ph:i==d?'lpick':'lwait',opts:i==d?H.opts:[]};
 if(H.sub=='draw')return{...v,ph:i==d?'ldraw':'lguess',word:i==d||H.hit.includes(i)?H.word:H.word.replace(/\S/g,'_'),...(lite||i==d?{}:{ink:H.ink})};
 return{...v,ph:H.sub=='win'?'lwin':'lover',word:H.word,ink:H.ink}};
const push=lite=>{if(!H)return;saveNet();H.players.forEach((p,i)=>{if(i&&p.on)tell(conns.get(p.pid),{t:'view',v:viewFor(i,lite)})});if(H)show(viewFor(0,lite))};

/* Darstellung */
const nm=i=>esc(W.ppl[i]?.n??'?'),nwho=i=>`<div class="who">${cray(i)}${nm(i)}</div>`;
const hostBtn=(a,t,c='')=>W.host?`<button class="${c}" data-a="ctl" data-x="${a}">${t}</button>`:'';
const nseg=(l,k,o)=>`<fieldset><legend>${l}</legend><div class="seg">${o.map(([v,t])=>`<button data-a="nset" data-k="${k}" data-x="${v}" aria-pressed="${W[k]==v}">${t}</button>`).join('')}</div></fieldset>`;
const link=()=>location.href.split('#')[0]+'#'+W.code;
const qr=()=>{const q=qrcode(0,'M');q.addData(link());q.make();return q.createSvgTag({scalable:true,margin:3})};
const feed=()=>W.feed.map(f=>`<li>${f.ok?`<b>${nm(f.i)} hat es! +${f.ok|0}</b>`:`${nm(f.i)}: ${esc(f.t)}`}</li>`).join('');
const nscore=()=>{const a=W.ppl.map((p,i)=>({...p,i})).sort((a,b)=>b.pts-a.pts),m=Math.max(1,a[0].pts);return `<div class="score">${a.map(p=>`<div><span>${esc(p.n)}</span><b>${p.pts|0}</b><s style="--w:${p.pts/m*100}%;--c:${PC[p.i%10][1]}"></s></div>`).join('')}</div>`};
const pdfB=()=>`<button data-a="npdf">${PDFT}</button>`;
const missing=()=>W.miss.map(i=>nm(i)+(W.ppl[i].on?'':' (offline)')).join(', ');
const P={
lobby:()=>{const n=W.ppl.filter(p=>p.on).length;return `<div class="wrap"><div class="top"><h1 tabindex="-1">Raum ${W.code}</h1>${X}</div>${W.host?`<div class="invite"><div class="qr">${qr()}</div><div><p>QR-Code mit der Handykamera scannen. Oder diese Seite öffnen und den Code <b>${W.code}</b> eingeben.</p><button data-a="copy">Link kopieren</button><p>Lass dieses Handy während des Spiels offen, hier läuft alles zusammen.</p></div></div>`:'<p>Du bist drin! Gleich geht es los.</p>'}${W.book?pdfB():''}<ul class="ppl">${W.ppl.map((p,i)=>`<li${p.on?'':' class="off"'}>${nwho(i)}${W.host&&i?`<button data-a="kick" data-x="${i}" aria-label="${esc(p.n)} entfernen">×</button>`:''}</li>`).join('')}</ul>${W.host?`${nseg('Spiel','mode',[['post','Stille Post'],['live','Montagsmaler']])}<p>${W.mode=='post'?'Alle schreiben, malen und raten gleichzeitig. Die Bilder wandern von Handy zu Handy.':'Reihum malt eine Person, alle anderen tippen ihre Antwort. Wer schneller ist, bekommt mehr Punkte.'}</p>${nseg('Malzeit','time',[[45,'45 Sekunden'],[90,'90 Sekunden'],...(W.mode=='post'?[[0,'Ohne Uhr']]:[])])}${W.mode=='live'?nseg('Runden','rounds',[[1,'1'],[2,'2'],[3,'3']]):''}<button class="go" data-a="ctl" data-x="start" ${n<3?'disabled':''}>${n<3?`Noch ${3-n} ${n==2?'Person':'Leute'} nötig`:'Los geht’s'}</button>`:''}</div>`},
late:()=>`<div class="wrap mid">${cray(W.me,'guy')}<h1 tabindex="-1">Hier läuft gerade ein Spiel</h1><p>In der nächsten Runde bist du dabei.</p>${X}</div>`,
wait:()=>`<div class="wrap mid">${cray(W.me,'guy')}<h1 tabindex="-1">Abgegeben!</h1><p>Es fehlen noch: <span id="miss">${missing()}</span></p>${hostBtn('force','Ohne sie weitermachen')}${X}</div>`,
write:()=>`<div class="wrap mid"><div class="top" style="width:100%"><h1 tabindex="-1">Such dir etwas aus</h1>${nclock()}</div><p>Jemand anderes muss es gleich malen.</p><div class="pick">${W.opts.map((o,i)=>`<button data-a="ntake" data-x="${i}">${esc(o)}</button>`).join('')}</div><form class="pick" data-f="ntext"><label for="nt">Oder denk dir selbst etwas aus</label><input id="nt" maxlength="60" autocomplete="off" required placeholder="Ein …"><button class="go">Eigenen Satz nehmen</button></form></div>`,
draw:()=>pad(`<h2 tabindex="-1">${esc(W.t)}</h2>${nclock()}`,`<button class="go" id="done" data-a="ndone">Fertig</button>`),
guess:()=>`<div class="wrap mid"><div class="top" style="width:100%"><h1 tabindex="-1">Was ist das?</h1>${nclock()}</div><canvas class="paper" id="watch" style="width:min(100%,50vh);aspect-ratio:1"></canvas><form class="pick" data-f="ntext"><label for="nt">Schreib auf, was du erkennst</label><input id="nt" maxlength="60" autocomplete="off" required><button class="go">Abgeben</button></form></div>`,
rev:()=>{const end=W.chain.length==W.n,last=W.c==W.n-1,tx=W.chain.filter(c=>c.t);return `<div class="wrap"><h1 tabindex="-1">Post von ${nm(W.owner)}</h1><p>Mappe ${W.c+1} von ${W.n}</p><div class="chain">${W.chain.map((c,i)=>`<figure>${nwho(c.by)}${c.ink?`<canvas data-n="${i}" role="img" aria-label="Bild von ${nm(c.by)}"></canvas>`:`<div class="big say">${esc(c.t)}</div>`}</figure>`).join('')}</div>${end?`<h2 style="text-align:center">Aus „${esc(tx[0].t)}“ wurde „${esc(tx.at(-1).t)}“</h2>`:''}${W.host?hostBtn('next',end?last?'Fertig, zurück zum Raum':'Nächste Mappe':'Weiter','go'):`<p style="text-align:center">${nm(0)} blättert für alle weiter.</p>`}${end&&last?pdfB():''}</div>`},
lpick:()=>`<div class="wrap mid"><h1 tabindex="-1">Du malst!</h1><p>Such dir ein Wort aus.</p><div class="pick">${W.opts.map((o,i)=>`<button data-a="nword" data-x="${i}">${esc(o)}</button>`).join('')}</div></div>`,
lwait:()=>`<div class="wrap mid">${cray(W.d,'guy')}<h1 tabindex="-1">${nm(W.d)} malt gleich</h1><p>Zug ${W.turn} von ${W.all}</p>${hostBtn('force','Überspringen')}${X}</div>`,
ldraw:()=>pad(`<h2 tabindex="-1">${esc(W.word)}</h2>${nclock()}`,`<ul id="feed" class="feed">${feed()}</ul>`),
lguess:()=>`<div class="play"><div class="top"><h2 id="word" class="gap">${esc(W.word)}</h2>${nclock()}</div><div class="area"><canvas id="watch"></canvas></div><div class="tools"><ul id="feed" class="feed">${feed()}</ul><form class="bar" id="gf" data-f="nguess"><input id="ng" maxlength="40" autocomplete="off" enterkeyhint="send" aria-label="Deine Antwort" placeholder="Was ist das?"><button class="go">Raten</button></form>${hostBtn('force','Zug beenden')}</div></div>`,
lover:()=>`<div class="wrap mid"><h1 tabindex="-1">Es war „${esc(W.word)}“</h1><canvas class="paper" id="watch" style="width:min(100%,36vh);aspect-ratio:1"></canvas>${nscore()}${hostBtn('next',W.turn==W.all?'Zum Ergebnis':'Nächster Zug','go')||`<p>${nm(0)} macht gleich weiter.</p>`}</div>`,
lwin:()=>{const m=Math.max(...W.ppl.map(p=>p.pts)),w=W.ppl.map((p,i)=>i).filter(i=>W.ppl[i].pts==m);return `<div class="wrap mid"><div>${w.slice(0,3).map(i=>cray(i,'guy')).join('')}</div><h1 tabindex="-1">${w.length>1?'Gleichstand: '+w.map(nm).join(' und '):nm(w[0])+' gewinnt!'}</h1>${nscore()}${hostBtn('lobby','Zurück zum Raum','go')}</div>`}};
const nclock=()=>`<span class="big time" id="time" role="timer">${W.left||''}</span>`;
const page=(html,fix)=>{clearInterval(tick);ro?.disconnect();app.className=fix?'fix':'';app.innerHTML=html;scrollTo(0,0);$('h1')?.focus({preventScroll:true})};
const show=v=>{W=v;until=v.left?Date.now()+v.left*1000:0;if(v.ink)netInk=v.ink.slice();
 if(v.k==lastK){const m=$('#miss'),f=$('#feed'),w=$('#word');if(m)m.innerHTML=missing();if(f)f.innerHTML=feed();if(w)w.textContent=v.word}
 else{lastK=v.k;if($('#quit').open&&v.ph!='lobby')$('#quit').close();const ik=v.code+v.k;
  if((v.ph=='draw'||v.ph=='ldraw')&&S.inkKey!=ik){S.inkKey=ik;S.ink=[]}sent='';
  page(P[v.ph](),['draw','ldraw','lguess'].includes(v.ph));
  if(v.ph=='draw'||v.ph=='ldraw'){tool.rub=false;board()}
  const c=$('#watch');if(c){if(v.ph=='lguess'){ro=new ResizeObserver(()=>paint(c,netInk));ro.observe(c)}else paint(c,netInk)}
  for(const c of app.querySelectorAll('[data-n]'))paint(c,v.chain[c.dataset.n].ink);
  if(v.ph=='rev'&&v.chain.length>1)app.querySelector('figure:last-child').scrollIntoView({block:'start'})}
 if(v.ph=='lguess'){const g=v.hit.includes(v.me);$('#gf').hidden=g}};
const submitWork=()=>{if(W.ph=='draw')send({t:'ink',s:W.s,ink:S.ink});else send({t:'text',s:W.s,v:$('#nt')?.value||''})};
setInterval(()=>{if(!N)return;const now=Date.now();
 if(W&&until){const l=Math.max(0,Math.ceil((until-now)/1000)),t=$('#time');if(t&&t.textContent!=l){t.textContent=l;t.classList.toggle('hot',l<=10);if(l<=5&&l)beep(660,.1)}
  if(!l&&autoK!=W.k&&['draw','write','guess'].includes(W.ph)){autoK=W.k;submitWork()}}
 if(W?.ph=='ldraw'){const n=S.ink.length,sig=n+':'+(S.ink.at(-1)?.p?.length||0);if(sig!=sent){const old=sent?parseInt(sent):0,from=sent?Math.max(0,Math.min(old,n)-1):0;sent=sig;send({t:'pts',from,ss:S.ink.slice(from)})}}
 if(H?.end&&now>H.end+(H.ph=='work'?3000:0)){if(H.ph=='work')nextStep();else over();push()}},120);
setInterval(()=>{if(!N)return;const now=Date.now();if(N.role=='host'){for(const[pid,c]of[...conns])if(now-c.seen>12000){offline(pid);c.close()}}
 else{tell(conn,{t:'ping'});if(conn&&now-heard>12000){status('Verbindung unterbrochen. Neuer Versuch …');openPeer()}}},3000);
const enter=(role,code,name)=>{S.netName=name;S.v='setN';save();const pid=myId();N={role,code,pid,name};lastK='';
 H=role=='host'?{players:[{pid,name,on:true,pts:0}],ph:'lobby',mode:'post',time:90,rounds:1,n:0,end:0}:null;saveNet();openPeer();awake();
 if(H)push();else{page(`<div class="wrap mid">${cray(1,'guy')}<h1 tabindex="-1">Verbinde mit Raum ${esc(code)}</h1><p>Das dauert nur ein paar Sekunden.</p>${X}</div>`)}};
const resumeNet=()=>{if(typeof Peer=='undefined')return false;const o=loadNet(),h=location.hash.slice(1).toUpperCase(),hc=/^[A-Z2-9]{5}$/.test(h)?h:'';
 if(o?.role&&(!hc||hc==o.code)){N={role:o.role,code:o.code,pid:o.pid,name:o.name,old:1};H=o.role=='host'?o.H:null;if(H)H.players.forEach((p,i)=>p.on=!i);openPeer();awake();if(H)push();else page(`<div class="wrap mid"><h1 tabindex="-1">Verbinde mit Raum ${esc(o.code)}</h1>${X}</div>`);return true}
 if(hc){N=null;view('setN');return true}return false};
addEventListener('hashchange',()=>{if(!N)resumeNet()});
V.setN=()=>{const h=location.hash.slice(1).toUpperCase(),c=/^[A-Z2-9]{5}$/.test(h)?h:'',ok=/^http/.test(location.protocol)&&self.RTCPeerConnection;return `<div class="wrap"><div class="top"><h1 tabindex="-1">Jeder am eigenen Handy</h1><button data-a="view" data-x="home">Zurück</button></div>${ok?`<p>Eine Person öffnet den Raum, alle anderen kommen per QR-Code oder Code dazu. 3 bis 10 Leute.</p><label for="nn">Dein Name</label><input id="nn" maxlength="16" autocomplete="off" value="${esc(S.netName||'')}">${c?'':'<button class="go" data-a="nhost">Neuen Raum öffnen</button>'}<form data-f="njoin" style="display:grid;gap:10px"><label for="nc">${c?'Raumcode':'Oder einem Raum beitreten'}</label><input id="nc" maxlength="5" autocomplete="off" autocapitalize="characters" placeholder="Code" value="${c}"><button ${c?'class="go"':''}>Beitreten</button></form>`:'<p>Dafür muss diese Datei im Internet liegen, damit die anderen sie öffnen können. Ladet sie zum Beispiel bei Netlify Drop hoch und startet das Spiel über die Adresse, die ihr dort bekommt.</p>'}</div>`};
const myName=()=>{const v=$('#nn').value.trim().slice(0,16);if(!v){$('#nn').placeholder='Bitte einen Namen eingeben';$('#nn').focus()}return v};
Object.assign(acts,{npdf:(x,b)=>{pdfBusy(b);if(H)savePdf(bookOf());else{send({t:'book'});clearTimeout(pdfWait);pdfWait=setTimeout(pdfFail,30000)}},
 nhost:()=>{const n=myName();if(n)enter('host',rid(5),n)},
 ctl:x=>send({t:'ctl',a:x}),nset:(x,b)=>send({t:'ctl',a:'set',k:b.dataset.k,x:isNaN(x)?x:+x}),kick:x=>send({t:'ctl',a:'kick',i:+x}),
 copy:async(x,b)=>{try{await navigator.clipboard.writeText(link());b.textContent='Kopiert!'}catch{b.textContent=link()}},
 ntake:x=>send({t:'text',s:W.s,v:W.opts[x]}),ndone:()=>{if(drawn())submitWork()},nword:x=>send({t:'word',x:+x})});
const forms={ntext:submitWork,nguess:()=>{const i=$('#ng'),v=i.value.trim();i.value='';if(v)send({t:'guess',v})},
 njoin:()=>{const n=myName(),c=$('#nc').value.trim().toUpperCase();if(!n)return;if(!/^[A-Z2-9]{5}$/.test(c)){$('#nc').value='';$('#nc').placeholder='5 Zeichen, zum Beispiel K7MPX';$('#nc').focus();return}enter('guest',c,n)}};
