// 게임 규칙. 화면과 무관한 순수 상태 계산.
const Engine=(()=>{
const S={holdem:['프리플랍','플랍','턴','리버'],stud:['4구','5구','6구','히든']};
const nextOf=(n,i,ok)=>{for(let k=1;k<=n;k++){const j=(i+k)%n;if(ok(j))return j}return -1};
const live=h=>h.s.map((x,i)=>i).filter(i=>h.s[i].in&&!h.s[i].folded);
const able=h=>live(h).filter(i=>!h.s[i].allin);
const others=(h,i)=>able(h).filter(j=>j!==i).length;
// i가 맞춰야 하는 금액. 상대가 모두 올인이면 실제로 걸린 최고액까지만.
const level=(h,i)=>others(h,i)?h.cur:Math.max(0,...live(h).filter(j=>j!==i).map(j=>h.s[j].bet));
const need=(h,i)=>{const x=h.s[i];return x.in&&!x.folded&&!x.allin&&(x.bet<level(h,i)||(x.acted===null&&others(h,i)>0))};
const pot=h=>h.s.reduce((a,x)=>a+x.total,0);
function put(g,i,amt,isBet=true){const p=g.players[i],x=g.hand.s[i];amt=Math.min(amt,p.stack);p.stack-=amt;x.total+=amt;if(isBet)x.bet+=amt;if(!p.stack)x.allin=true;return amt}
const say=(g,t)=>{g.log.unshift(t);g.log.length=Math.min(g.log.length,80)};
const canSit=p=>p.stack>0&&!p.away;
function start(g){
  const n=g.players.length,ok=i=>canSit(g.players[i]);
  if(g.players.filter(canSit).length<2)return false;
  const d=ok(g.dealer%n)?g.dealer%n:nextOf(n,g.dealer%n,ok);
  g.no++;g.dealer=nextOf(n,d,ok);
  const h=g.hand={type:g.type,sb:g.sb,bb:g.bb,dealer:d,street:0,phase:'bet',turn:-1,cur:0,min:g.bb,result:null,
    s:g.players.map(p=>({in:canSit(p),folded:false,allin:false,bet:0,total:0,acted:null}))};
  say(g,`${g.no}번째 핸드`);
  if(h.type==='stud'){live(h).forEach(i=>put(g,i,h.bb,false));able(h).length<2?showdown(g):h.phase='boss';return true}
  const two=live(h).length===2,a=two?d:nextOf(n,d,ok),b=nextOf(n,a,ok);
  put(g,a,h.sb);put(g,b,h.bb);h.cur=h.bb;go(g,b);return true;
}
function boss(g,i){const h=g.hand;h.phase='bet';h.turn=i}
function limits(g){
  const h=g.hand,i=h.turn,x=h.s[i],st=g.players[i].stack,lv=level(h,i),max=x.bet+st;
  const can=others(h,i)>0&&max>lv&&(x.acted===null||h.cur-x.acted>=h.min);
  return{call:Math.min(st,Math.max(0,lv-x.bet)),max,min:Math.min(max,h.cur+h.min),can};
}
function act(g,type,to){
  const h=g.hand,i=h.turn,x=h.s[i],nm=g.players[i].name,L=limits(g);
  if(type==='fold'){x.folded=true;say(g,`${nm} 폴드`)}
  else if(type==='call'){put(g,i,L.call);say(g,L.call?`${nm} 콜 ${L.call.toLocaleString()}${x.allin?' (올인)':''}`:`${nm} 체크`)}
  else{
    if(!L.can||!Number.isInteger(to)||to<L.min||to>L.max)return false;
    const first=!h.cur;put(g,i,to-x.bet);
    if(to-h.cur>=h.min)h.min=to-h.cur;
    h.cur=Math.max(h.cur,to);say(g,`${nm} ${first?'벳':'레이즈'} ${to.toLocaleString()}${x.allin?' (올인)':''}`);
  }
  x.acted=h.cur;go(g,i);return true;
}
function go(g,from){
  const h=g.hand;
  if(live(h).length===1){refund(g);const w=live(h)[0];return pay(g,[{amt:pot(h),win:[w]}])}
  const t=nextOf(h.s.length,from,j=>need(h,j));
  if(t>=0){h.turn=t;return}
  if(h.street===3||able(h).length<2)return showdown(g);
  h.street++;h.cur=0;h.min=h.bb;h.s.forEach(x=>{x.bet=0;x.acted=null});
  say(g,S[h.type][h.street]);
  if(h.type==='stud'){h.phase='boss';h.turn=-1}else go(g,h.dealer);
}
// 아무도 받지 않은 초과 베팅은 돌려준다.
function refund(g){const h=g.hand,o=h.s.map((x,i)=>[x.total,i]).sort((a,b)=>b[0]-a[0]),d=o[0][0]-o[1][0],i=o[0][1];
  if(d>0&&!h.s[i].folded){h.s[i].total-=d;h.s[i].bet=Math.max(0,h.s[i].bet-d);g.players[i].stack+=d}}
function showdown(g){const h=g.hand;refund(g);h.phase='show';h.turn=-1}
function pots(h){
  const lv=[...new Set(live(h).map(i=>h.s[i].total))].sort((a,b)=>a-b),out=[];let prev=0;
  lv.forEach((l,k)=>{const top=k===lv.length-1?Infinity:l;
    out.push({amt:h.s.reduce((a,x)=>a+Math.min(x.total,top)-Math.min(x.total,prev),0),elig:live(h).filter(i=>h.s[i].total>=l)});prev=l});
  return out.filter(p=>p.amt>0);
}
// 앞 팟의 승자가 다음 팟에도 참여했다면 그 팟도 이긴다. 아닐 때만 새로 묻는다.
function decide(ps,picks){let prev=[];return ps.map((p,k)=>{const both=prev.filter(i=>p.elig.includes(i));
  const auto=both.length?both:p.elig.length===1?p.elig:null;const win=auto||(picks[k]||[]).filter(i=>p.elig.includes(i));
  const asked=!auto&&(k===0||prev.length>0);prev=win;return{...p,win,asked}})}
function pay(g,list){
  const h=g.hand,n=h.s.length,got={};
  list.forEach(p=>{let r=p.amt%p.win.length;const base=Math.floor(p.amt/p.win.length);
    [...p.win].sort((a,b)=>(a-h.dealer-1+n)%n-(b-h.dealer-1+n)%n).forEach(i=>{const a=base+(r-->0?1:0);got[i]=(got[i]||0)+a;g.players[i].stack+=a})});
  h.result=Object.entries(got).map(([i,amt])=>({name:g.players[i].name,amt}));
  h.result.forEach(r=>say(g,`${r.name} +${r.amt.toLocaleString()}`));
  h.s.forEach(x=>{x.bet=0;x.total=0});h.phase='done';h.turn=-1;
}
// 자리 관리. 핸드가 끝난 뒤나 대기실에서만 부른다. join만 핸드 중에도 된다.
const blank=()=>({in:false,folded:false,allin:false,bet:0,total:0,acted:null});
function join(g,p){g.players.push(p);if(g.hand)g.hand.s.push(blank())}
function remove(g,i){
  g.players.splice(i,1);if(i<g.dealer)g.dealer--;g.dealer%=Math.max(1,g.players.length);
  const h=g.hand;if(h){h.s.splice(i,1);if(i===h.dealer)h.dealer=-1;else if(i<h.dealer)h.dealer--}
}
function up(g,i){
  if(i<1)return false;const sw=a=>{[a[i-1],a[i]]=[a[i],a[i-1]]},mv=d=>d===i?i-1:d===i-1?i:d;
  sw(g.players);if(g.hand){sw(g.hand.s);g.hand.dealer=mv(g.hand.dealer);g.dealer=mv(g.dealer)}
}
return{S,join,remove,up,start,boss,act,limits,pots,decide,pay,pot,live,able,canSit};
})();
if(typeof module!=='undefined')module.exports=Engine;
