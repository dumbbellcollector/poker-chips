{
const E=Engine,$=i=>document.getElementById(i);
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const f=n=>n.toLocaleString('ko-KR'),int=v=>Math.min(1e9,parseInt(String(v).replace(/\D/g,''),10)||0);
const store={get(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
const ABC='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',clean=s=>String(s).toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6);
const newCode=()=>[...crypto.getRandomValues(new Uint8Array(6))].map(b=>ABC[b%32]).join('');
const DEAL={holdem:['카드를 2장씩 나눠 주세요','바닥에 카드 3장을 펼치세요','바닥에 1장을 더 펼치세요','바닥에 마지막 1장을 펼치세요'],stud:['4구까지 카드를 나눠 주세요','한 장씩 펼쳐서 나눠 주세요','한 장씩 펼쳐서 나눠 주세요','마지막 한 장은 덮어서 나눠 주세요']};

const me=store.get('pk-me')||{id:Net.rnd(8),name:'',room:''};
let room=null,code='',G=null,up=false,joined=false,to=null,picks=[],proxy=false,sure='',err='',shift=0,key='',hold=0,wait=0,wasTurn=false;
const saveMe=()=>store.set('pk-me',me);saveMe();
const mi=()=>G?G.players.findIndex(p=>p.id===me.id):-1,boss=()=>G&&G.owner===me.id;
const html=(el,t)=>{if(el._h!==t){el._h=t;el.innerHTML=t}};
let tt;const toast=t=>{$('toast').textContent=t;$('toast').hidden=false;clearTimeout(tt);tt=setTimeout(()=>$('toast').hidden=true,3000)};

/* 방 */
const newPlayer=(name,id,stack=0)=>({id,name,stack,bought:stack,away:false});
function put(s){ // 나를 자리에 앉힌다
  if(s.players.some(p=>p.id===me.id)||s.players.length>9)return false;
  const c=s.view==='play'?s.start:0;E.join(s,newPlayer(me.name,me.id,c));s.out=s.out.filter(i=>i!==me.id);s.hist=[];
  if(s.view==='play')s.log.unshift(`${me.name} 입장`);
}
function enter(c,make){
  code=c;joined=true;err='';me.room=c;saveMe();if(location.hash!=='#'+c)history.replaceState(null,'','#'+c);
  const old=store.get('pk-room');G=null;
  room=Net.open(c,!make&&old?.code===c?old.state:null,got,s=>{up=s;$('offline').hidden=s||!joined});
  $('offline').hidden=false;awake();
  if(make)room.update(s=>Object.assign(s,{owner:me.id,view:'lobby',type:'holdem',sb:50,bb:100,ante:100,start:10000,no:0,dealer:0,hand:null,log:[],hist:[],out:[],players:[newPlayer(me.name,me.id)]}));
  else{if(room.state)got(room.state);clearTimeout(wait);wait=setTimeout(()=>{if(joined&&!G)leave(up?'방을 찾지 못했어요. 코드를 다시 확인해 주세요.':'연결하지 못했어요. 인터넷을 확인하고 다시 시도해 주세요.')},12000);draw()}
}
function leave(msg=''){clearTimeout(wait);room?.close();room=null;joined=false;G=null;me.room='';saveMe();err=msg;$('dlg').close();$('offline').hidden=true;draw()}
let rejoin=0;
function got(s){
  G=s;store.set('pk-room',{code,state:s});clearTimeout(rejoin);
  if(mi()<0){
    if(s.out.includes(me.id)&&!fresh)return leave('방장이 자리를 뺐어요. 다시 참가할 수 있습니다.');
    if(s.players.length>9)return leave('자리가 꽉 찼어요. 10명까지 앉을 수 있습니다.');
    rejoin=setTimeout(()=>{if(room&&mi()<0)room.up?room.update(put,'a'):got(G)},200+Math.random()*700);
  }else fresh=false;
  draw();
}
let fresh=false; // 방금 '참가'를 눌렀으면 이전에 빠진 기록을 무시한다

const SNAP=['type','sb','bb','ante','start','no','dealer','hand','players','view'];
const change=(fn,undo=true)=>{
  if(!room?.up)return toast('연결되면 다시 눌러 주세요.');
  room.update(s=>{const b=JSON.stringify(Object.fromEntries(SNAP.map(k=>[k,s[k]])));if(fn(s)===false)return false;
    if(undo){s.hist.push(b);s.hist=s.hist.slice(-12);s.last=me.id}});
};
const okBlind=g=>g.type==='stud'?g.ante>0:g.sb>0&&g.bb>=g.sb;
const run=s=>{const a=[s.sb,s.bb];if(s.type==='stud')s.sb=s.bb=s.ante;const r=E.start(s);[s.sb,s.bb]=a;return r};

/* 화면 */
function draw(){
  const v=!joined?'home':!G||mi()<0?'wait':G.view;
  $('home').hidden=v!=='home'&&v!=='wait';$('lobby').hidden=v!=='lobby';$('play').hidden=v!=='play';
  if(v==='home')drawHome();if(v==='wait')html($('enter'),'<h2>방에 들어가는 중이에요</h2><button data-a="cancel">취소</button>');
  if(v==='lobby')later(drawLobby);
  if(v==='play'){drawTable();drawPanel();if($('dlg').open)later(drawMenu)}
}
// 글자를 치는 중이거나 방금 끝냈으면 다시 그리기를 미룬다
let lt;function later(fn){const a=document.activeElement;clearTimeout(lt);
  if(a?.tagName==='INPUT'&&a.closest('#seats,#menu')||Date.now()<hold)lt=setTimeout(()=>draw(),300);else fn()}
function drawHome(){
  const c=clean(location.hash.slice(1)),has=c.length===6;
  html($('enter'),`${err?`<p class="err" role="alert">${esc(err)}</p>`:''}<label>내 이름<input id="nm" maxlength="12" autocomplete="nickname" value="${esc(me.name)}"></label>
  ${has?`<button class="go wide" data-a="join" data-v="${c}">${c} 방 참가</button><button data-a="other">다른 방으로</button>`:
  `<button class="go wide" data-a="make">방 만들기</button><label>받은 방 코드<input id="cd" data-code maxlength="6" autocapitalize="characters" autocomplete="off" spellcheck="false"></label><button data-a="join">코드로 참가</button>`}`);
}
const link=()=>location.href.split('#')[0]+'#'+code;
let qrc='',qrs='';const qr=()=>{if(qrc!==code){const q=qrcode(0,'M');q.addData(link());q.make();qrs=q.createSvgTag({cellSize:4,margin:0,scalable:true});qrc=code}return `<div class="qr" role="img" aria-label="입장 QR 코드">${qrs}</div>`};
const rule=g=>g.type==='stud'?`세븐포커, 앤티 ${f(g.ante)}`:`텍사스 홀덤, 블라인드 ${f(g.sb)} / ${f(g.bb)}`;
function drawLobby(){
  const st=G.type==='stud',o=boss(),n=G.players.length;
  html($('invite'),`<div><p class="note">방 코드</p><p class="code">${code}</p></div>${qr()}<p class="note">카메라로 QR을 찍으면 바로 들어옵니다.</p><button data-a="copy">초대 링크 복사</button>`);
  html($('seats'),`${o?`<div class="lab">게임<div class="seg"><button data-a="type" data-v="holdem" aria-pressed="${!st}">텍사스 홀덤</button><button data-a="type" data-v="stud" aria-pressed="${st}">세븐포커</button></div></div>
  <div class="row"><label>시작 칩<input id="f-start" inputmode="numeric" value="${G.start}"></label>${st?`<label>앤티<input id="f-ante" inputmode="numeric" value="${G.ante}"></label>`:`<label>스몰 블라인드<input id="f-sb" inputmode="numeric" value="${G.sb}"></label><label>빅 블라인드<input id="f-bb" inputmode="numeric" value="${G.bb}"></label>`}</div>`:`<div class="lab">게임<span style="font-weight:400">${rule(G)}, 시작 칩 ${f(G.start)}</span></div>`}
  <div class="lab">자리 (${n}명)<p class="note" style="font-weight:400">${o?'실제로 앉은 순서대로, 시계 방향으로 맞추세요. 1번이 첫 딜러입니다.':'실제로 앉은 순서와 다르면 방장에게 말해 주세요.'}</p><div class="names">${G.players.map((p,i)=>`<div><span class="num">${i+1}</span>${o&&!p.id?`<input id="p-${i}" maxlength="12" aria-label="${i+1}번 이름" value="${esc(p.name)}">`:`<span class="${p.id===me.id?'me':''}">${esc(p.name)} <small>${[p.id===me.id?'나':'',p.id===G.owner?'방장':''].filter(Boolean).join(', ')}</small></span>`}${o?`<span class="bt"><button data-a="up" data-v="${i}" ${i?'':'disabled'}>위로</button>${p.id===me.id?'':`<button data-a="kick" data-v="${i}">빼기</button>`}</span>`:''}</div>`).join('')}</div>
  ${o?`<button data-a="guest" ${n>9?'disabled':''}>폰 없는 사람 추가</button>`:''}</div>
  ${o?`<button class="go wide" data-a="begin" ${n<2?'disabled':''}>${n<2?'두 명부터 시작할 수 있어요':'게임 시작'}</button>`:'<p class="deal">방장이 시작하면 바로 열립니다</p>'}<button data-a="exit">방 나가기</button>`);
}
const unit=()=>G.hand.type==='stud'?G.hand.bb:G.hand.sb;
const denoms=()=>[1,2,10,20].map(k=>k*unit());
const short=n=>n>=10000&&n%1000===0?f(n/10000)+'만':n>=1000&&n%1000===0?n/1000+'천':f(n);
function pile(amt){ // 팟 금액을 칩 더미로
  const col=['#fff','#1b3fd1','#1c1417','#ffc83a'],ed=['#8f1a33','#fff','#fff','#240a11'];let r=amt,out='',k=0;
  [3,2,1,0].forEach(d=>{let c=Math.floor(r/denoms()[d]);r-=c*denoms()[d];for(let s=0;c>0&&s<(d===3?2:1);s++){const n=Math.min(c,8);c-=n;for(let y=0;y<n;y++){const x=k*32,Y=54-y*6;out+=`<g><rect x="${x}" y="${Y}" width="30" height="7" rx="2.5" fill="${col[d]}" stroke="#26060d" stroke-width=".8"/><path d="M${x+6} ${Y+1}v5M${x+15} ${Y+1}v5M${x+24} ${Y+1}v5" stroke="${ed[d]}" stroke-width="4"/></g>`}k++}});
  return k?`<svg viewBox="0 0 ${k*32-2} 62" width="${k*32-2}" height="62" aria-hidden="true">${out}</svg>`:'';
}
const canUndo=()=>G.hist.length&&(boss()||G.last===me.id);
function drawTable(){
  const h=G.hand,n=G.players.length,P=E.pot(h),m=mi(),bend=v=>Math.sign(v)*Math.abs(v)**.7,wide=matchMedia('(min-width:760px)').matches;
  html($('table'),G.players.map((p,i)=>{const x=h.s[i],a=Math.PI/2+(i-m)*2*Math.PI/n,X=bend(Math.cos(a)).toFixed(3),Y=bend(Math.sin(a)).toFixed(3); // 내 자리가 늘 아래
    const off=!x.in||x.folded,st=!x.in?(p.away?'자리 비움':p.stack?'다음 판부터':'칩 없음'):x.folded?'폴드':h.phase==='done'?(p.stack?'':'칩 없음'):x.bet?`${x.allin?'올인':'벳'} ${f(x.bet)}`:x.allin?'올인':'';
    return `<div class="seat ${i===m?'self ':''}${i===h.turn?'on':off?'off':''}" style="left:calc(50% + (50% - ${wide?56:46}px)*${X});top:calc(50% + (50% - 38px)*${Y})"><span>${esc(p.name)}</span><span class="num">${f(p.stack)}</span><span class="st">${st||'&nbsp;'}</span>${i===h.dealer?'<i title="딜러">D</i>':''}</div>`}).join('')+
  `<div id="pot">${pile(P)}<p>${h.phase==='done'?'핸드 끝':'팟'}</p>${h.phase==='done'?'':`<div class="num">${f(P)}</div>`}</div>`);
  $('play').style.setProperty('--tb',(n<7?270:n<9?330:390)+'px');
  html($('info'),`<b>${G.no}번째 핸드, ${h.phase==='done'?'정산 완료':h.phase==='show'?'쇼다운':E.S[h.type][h.street]}</b>${h.type==='stud'?`앤티 ${f(h.bb)}`:`블라인드 ${f(h.sb)} / ${f(h.bb)}`}`);
  $('undo').hidden=!canUndo();
}
function drawPanel(){
  const h=G.hand,m=mi(),nm=i=>esc(G.players[i].name),k=[G.no,h.street,h.phase,h.turn,h.cur].join();let t='';
  if(k!==key){key=k;to=null;picks=[];proxy=false;shift=Date.now()}
  const dealt=`<p class="deal">${DEAL[h.type][h.street]}</p>`,mine=`<div class="mine"><span>내 칩</span><span class="big">${f(G.players[m].stack)}</span></div>`;
  const myTurn=h.phase==='bet'&&h.turn===m;
  if(myTurn&&!wasTurn)navigator.vibrate?.([120,60,120]);wasTurn=myTurn;$('panel').classList.toggle('turn',myTurn);document.title=myTurn?'내 차례예요':'포커 칩';
  if(h.phase==='boss')t=dealt+(boss()?`<h2>누가 먼저 베팅하나요?</h2><p class="note">펼친 카드가 가장 높은 사람을 고르세요.</p><div class="pick">${E.able(h).map(i=>`<button data-a="boss" data-v="${i}">${nm(i)}</button>`).join('')}</div>`:`<h2>첫 베팅을 정하는 중</h2><p class="note">방장이 펼친 카드가 가장 높은 사람을 고릅니다.</p>`)+mine;
  if(h.phase==='bet'){
    const i=h.turn,stay=h.s.every(x=>x.acted===null)?dealt:'',by=boss()&&(!G.players[i].id||proxy);
    if(!myTurn&&!by)t=`${stay}<h2>${nm(i)} 차례</h2>${mine}${boss()?`<button data-a="proxy">${nm(i)} 대신 누르기</button>`:''}`;
    else{
      const L=E.limits(G),P=E.pot(h),st=h.type==='stud';if(to===null)to=L.min;
      const u=unit(),part=r=>Math.max(L.min,Math.min(L.max,h.cur+Math.round((P+L.call)*r/u)*u));
      const pre=[...(st?[['삥',L.min],...(h.cur?[['따당',Math.max(L.min,Math.min(L.max,h.cur*2))]]:[]),['하프',part(.5)],['풀',part(1)]]:[['최소',L.min],['½ 팟',part(.5)],['팟',part(1)]]),['올인',L.max]];
      t=`${stay}<h2>${myTurn?'내 차례예요':nm(i)+' 대신 누르는 중'}</h2><div class="two"><button data-a="fold">${st?'다이':'폴드'}</button><button class="go" data-a="call">${L.call?`콜 ${f(L.call)}${L.call===G.players[i].stack?' (올인)':''}`:'체크'}</button></div>`+
      (L.can?`<div class="chips">${denoms().map((d,k)=>`<button class="chip c${k}" data-a="chip" data-v="${d}" aria-label="${f(d)} 더하기">${short(d)}</button>`).join('')}</div>
      <div class="pre">${pre.map(([l,v])=>`<button data-a="set" data-v="${v}">${l}</button>`).join('')}</div>
      <div class="bet"><input id="to" inputmode="numeric" autocomplete="off" aria-label="${h.cur?'레이즈':'벳'} 총액"><button class="go" data-a="raise" id="rb"></button></div>`:`<p class="note">${L.call?'지금은 콜이나 폴드만 할 수 있어요.':'지금은 더 걸 수 없어요.'}</p>`);
    }
  }
  if(h.phase==='show'){
    const left=h.street<3?`<p class="deal">남은 카드를 모두 ${h.type==='stud'?'나눠 주세요':'펼치세요'}</p>`:'';
    if(!boss())t=`${left}<h2>카드를 공개하세요</h2><p class="note">방장이 이긴 사람을 고르면 칩이 넘어갑니다.</p>${mine}`;
    else{const D=E.decide(E.pots(h),picks);
      t=`${left}<h2>누가 이겼나요?</h2><p class="note">비겼으면 여러 명을 고르세요.</p>`+D.map((p,k)=>{const l=(k?D.length>2?`사이드팟 ${k}`:'사이드팟':D.length>1?'메인팟':'팟')+' '+f(p.amt);
        return `<div class="lab">${l}${p.asked?`<div class="pick">${p.elig.map(i=>`<button data-a="win" data-k="${k}" data-v="${i}" aria-pressed="${p.win.includes(i)}">${nm(i)}</button>`).join('')}</div>`:`<p class="note">${p.win.length?p.win.map(nm).join(', '):'앞 팟의 승자를 먼저 고르세요'}</p>`}</div>`}).join('')+
      `<button class="go wide" data-a="pay" ${D.every(p=>p.win.length)?'':'disabled'}>칩 나눠 주기</button>`}
  }
  if(h.phase==='done'){const c=G.players.filter(E.canSit).length;
    t=`<h2>${h.result.map(r=>esc(r.name)).join(', ')} 승리</h2><ul class="res">${h.result.map(r=>`<li><span>${esc(r.name)}</span><b>+${f(r.amt)}</b></li>`).join('')}</ul>${mine}
    ${c<2?'<p class="note">칩이 있는 사람이 한 명뿐이에요. 방장이 관리에서 칩을 더 줄 수 있습니다.</p>':''}${boss()?`<button class="go wide" data-a="next" ${c<2?'disabled':''}>다음 핸드</button>`:'<p class="note">방장이 다음 핸드를 시작합니다.</p>'}`}
  const had=document.activeElement?.id==='to';html($('panel'),t);
  if($('to')&&!(had&&document.activeElement?.id==='to'))$('to').value=to;label();
}
function label(){const b=$('rb');if(!b)return;const L=E.limits(G),ok=to>=L.min&&to<=L.max;b.disabled=!ok;b.textContent=ok?(to===L.max?`올인 ${f(to)}`:G.hand.cur?`${f(to)}까지 레이즈`:`${f(to)} 벳`):to<L.min?`최소 ${f(L.min)}`:`최대 ${f(L.max)}`}
function drawMenu(){
  const busy=G.hand.phase!=='done',st=G.type==='stud',o=boss(),n=G.players.length;
  const act=(p,i)=>{const b=[];if(!busy){if(o)b.push(`<button data-a="buy" data-v="${i}">+${f(G.start)}</button>`);if(o||p.id===me.id)b.push(`<button data-a="away" data-v="${i}">${p.away?'돌아옴':'자리 비움'}</button>`);
      if(o)b.push(`<button data-a="deal" data-v="${i}" ${G.dealer===i?'disabled':''}>${G.dealer===i?'다음 딜러':'딜러로'}</button>`,`<button data-a="up" data-v="${i}" ${i?'':'disabled'}>위로</button>`);if(o&&p.id!==me.id)b.push(`<button data-a="kick" data-v="${i}">빼기</button>`)}
    return b.length?`<div class="pre" style="flex-wrap:wrap">${b.join('')}</div>`:''};
  html($('menu'),`<header><h2>${o?'관리':'테이블'}</h2><button data-a="close">닫기</button></header>
  ${o?`<div><div class="row">${st?`<label>앤티<input id="f-ante" inputmode="numeric" value="${G.ante}"></label>`:`<label>스몰 블라인드<input id="f-sb" inputmode="numeric" value="${G.sb}"></label><label>빅 블라인드<input id="f-bb" inputmode="numeric" value="${G.bb}"></label>`}</div><p class="note" style="margin-top:6px">다음 핸드부터 적용됩니다.</p></div>`:''}
  <div>${o&&busy?'<p class="note" style="margin-bottom:8px">칩 추가와 자리 변경은 이번 핸드가 끝나면 할 수 있어요.</p>':''}${G.players.map((p,i)=>{const d=p.stack+G.hand.s[i].total-p.bought;return `<div class="man"><div>${p.id===me.id||o&&!p.id?`<input id="p-${i}" maxlength="12" aria-label="${i+1}번 이름" value="${esc(p.name)}">`:`<span>${esc(p.name)}${p.id===G.owner?' (방장)':''}</span>`}<span class="r"><b>${f(p.stack)}</b><br>손익 ${d>0?'+':''}${f(d)}</span></div>${act(p,i)}</div>`}).join('')}
  ${o&&!busy?`<button data-a="guest" style="width:100%" ${n>9?'disabled':''}>폰 없는 사람 추가</button>`:''}</div>
  <details><summary><b>친구 초대 (${code})</b></summary><div class="inv" style="margin-top:12px">${qr()}<button data-a="copy">초대 링크 복사</button></div></details>
  <div><b>기록</b><ul class="log">${G.log.map(l=>`<li>${esc(l)}</li>`).join('')}</ul></div>
  ${o?`<button data-a="reset">${sure==='reset'?'한 번 더 누르면 칩이 모두 초기화됩니다':'게임 끝내고 대기실로'}</button>`:`<button data-a="crown">${sure==='crown'?'한 번 더 누르면 내가 방장이 됩니다':'방장 맡기'}</button>`}
  <button data-a="exit" ${busy?'disabled':''}>${busy?'핸드가 끝나면 나갈 수 있어요':sure==='exit'?'한 번 더 누르면 내 칩을 두고 나갑니다':'방 나가기'}</button>`);
}
const twice=k=>{if(sure===k){sure='';return true}sure=k;if($('dlg').open)drawMenu();return false};
const named=()=>{me.name=$('nm').value.trim();saveMe();if(me.name)return true;err='이름을 적어 주세요.';draw();$('nm').focus();return false};
const A={
  make(){if(named())enter(newCode(),true)},
  join(v){const c=clean(v??$('cd').value);if(!named())return;if(c.length!==6){err='방 코드는 6자리예요.';return draw()}fresh=true;enter(c)},
  other(){history.replaceState(null,'',location.pathname+location.search);err='';draw()},
  cancel(){leave()},
  async copy(){try{await navigator.clipboard.writeText(link());toast('초대 링크를 복사했어요.')}catch{toast(link())}},
  type(v){change(s=>{s.type=v},false)},
  up(v){change(s=>{s.hist=[];return E.up(s,v)},false)},
  kick(v){change(s=>{const p=s.players[v];if(p.id)s.out.push(p.id);if(s.hand)s.log.unshift(`${p.name} 퇴장`);s.hist=[];E.remove(s,v)},false)},
  guest(){change(s=>{s.hist=[];const c=s.view==='play'?s.start:0;E.join(s,newPlayer('플레이어 '+(s.players.length+1),'',c))},false)},
  begin(){const e=!okBlind(G)?(G.type==='stud'?'앤티를 1 이상으로 적어 주세요.':'빅 블라인드는 스몰 블라인드 이상이어야 해요.'):G.start<(G.type==='stud'?G.ante:G.bb)?'시작 칩이 첫 베팅보다 적어요.':'';if(e)return toast(e);
    change(s=>{s.players.forEach(p=>{p.stack=p.bought=s.start;p.away=false});s.no=0;s.dealer=0;s.log=[];s.hist=[];s.view='play';run(s)},false);scrollTo(0,0)},
  boss(v){change(s=>E.boss(s,v))},fold(){change(s=>E.act(s,'fold'))},call(){change(s=>E.act(s,'call'))},raise(){const t=to;change(s=>E.act(s,'raise',t))},
  proxy(){proxy=true;drawPanel()},
  set(v){to=v;$('to').value=v;label()},
  chip(v){to=Math.min(E.limits(G).max,to+v);$('to').value=to;label()},
  win(v,k){const D=E.decide(E.pots(G.hand),picks)[k].win;picks=picks.slice(0,k);picks[k]=D.includes(v)?D.filter(i=>i!==v):[...D,v];drawPanel()},
  pay(){const D=E.decide(E.pots(G.hand),picks);change(s=>E.pay(s,D))},
  next(){change(run)},
  undo(){change(s=>{if(!s.hist.length)return false;Object.assign(s,JSON.parse(s.hist.pop()));s.log.unshift('되돌림')},false)},
  menu(){sure='';drawMenu();$('dlg').showModal()},close(){$('dlg').close();draw()},
  buy(v){change(s=>{const p=s.players[v];p.stack+=s.start;p.bought+=s.start;s.log.unshift(`${p.name} 칩 추가 ${f(s.start)}`)})},
  away(v){change(s=>{s.players[v].away=!s.players[v].away})},
  deal(v){change(s=>{s.dealer=v})},
  crown(){if(twice('crown'))change(s=>{s.owner=me.id;s.log.unshift(`${me.name} 방장`)},false)},
  reset(){if(!twice('reset'))return;change(s=>{s.view='lobby';s.hand=null;s.hist=[];s.log=[];s.players.forEach(p=>{p.stack=p.bought=0})},false);$('dlg').close()},
  exit(){if(G.view==='play'&&!twice('exit'))return;
    joined=false;const m=mi();if(room.up)room.update(s=>{E.remove(s,m);s.hist=[];if(s.owner===me.id)s.owner=s.players.find(p=>p.id)?.id||'';if(s.hand)s.log.unshift(`${me.name} 퇴장`)});
    clearTimeout(rejoin);const r=room;room=null;setTimeout(()=>r.close(),800);history.replaceState(null,'',location.pathname+location.search);leave()}
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b||b.disabled)return;
  if(b.closest('#panel')&&Date.now()-shift<350)return; // 화면이 막 바뀐 순간의 헛누름 방지
  awake();A[b.dataset.a](/^\d+$/.test(b.dataset.v)&&b.dataset.a!=='join'?+b.dataset.v:b.dataset.v,+b.dataset.k)});
document.addEventListener('input',e=>{if(e.target.id==='to'){to=int(e.target.value);label()}});
document.addEventListener('keydown',e=>{if(e.key!=='Enter')return;const id=e.target.id;if(id==='nm'||id==='cd')$('enter').querySelector(id==='cd'?'[data-a=join]':'.go').click();if(id==='to'&&!$('rb').disabled)A.raise()});
document.addEventListener('change',e=>{const id=e.target.id,v=e.target.value;
  if(/^f-/.test(id)){hold=Date.now()+250;const k=id.slice(2),n=int(v);change(s=>{const o=[s.sb,s.bb];s[k]=n;if(k==='sb'&&s.bb<n)s.bb=n*2;if(!okBlind(s)||s.start<1){[s.sb,s.bb]=o;if(k!=='sb'&&k!=='bb')return false;toast('빅 블라인드는 스몰 블라인드 이상이어야 해요.')}},false);$('seats')._h=$('menu')._h=null;setTimeout(draw,300)}
  if(/^p-/.test(id)){hold=Date.now()+250;const i=+id.slice(2);change(s=>{if(!s.players[i])return false;s.players[i].name=v.trim()||'플레이어 '+(i+1)},false);if(G.players[i]?.id===me.id){me.name=G.players[i].name;saveMe()}setTimeout(draw,300)}});
$('dlg').addEventListener('close',()=>{sure=''});
matchMedia('(min-width:760px)').addEventListener('change',()=>draw());
addEventListener('hashchange',()=>{const c=clean(location.hash.slice(1));if(joined&&c!==code)leave();else if(!joined)draw()});

// 폰을 켜두기: 게임 중 화면이 꺼지지 않게 하고, 돌아오면 바로 다시 연결한다
let lock=null,away=0;
async function awake(){if(!joined||lock||document.hidden)return;try{lock=await navigator.wakeLock.request('screen');lock.addEventListener('release',()=>{lock=null})}catch{lock=null}}
document.addEventListener('visibilitychange',()=>{if(document.hidden){away=Date.now();return}awake();if(room&&(Date.now()-away>8000||!room.up))room.restart()});
addEventListener('online',()=>room?.restart());

const c0=clean(location.hash.slice(1));
if(me.name&&me.room&&(c0===me.room||!c0))enter(me.room);else draw();
}
