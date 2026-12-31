const assert=require('assert');
const E=require('../engine.js');
const mk=(st,type='holdem',sb=50,bb=100)=>({type,sb,bb,no:0,dealer:0,log:[],hand:null,players:st.map((s,i)=>({name:'P'+i,stack:s,away:false}))});
const sum=g=>g.players.reduce((a,p)=>a+p.stack,0)+E.pot(g.hand);
let g=mk([1000,1000,1000]);E.start(g);assert.equal(g.hand.turn,0);E.act(g,'call');E.act(g,'call');assert.equal(g.hand.turn,2,'BB option');E.act(g,'call');assert.equal(g.hand.street,1);assert.equal(g.hand.turn,1);
g=mk([1000,1000]);E.start(g);assert.equal(g.hand.turn,0,'HU dealer first');E.act(g,'call');E.act(g,'call');assert.equal(g.hand.turn,1);
// side pots 100/300/1000 all-in, uncalled refund
g=mk([100,300,1000]);E.start(g);E.act(g,'call');E.act(g,'raise',300);E.act(g,'call');assert.equal(g.hand.phase,'show');
assert.deepEqual(E.pots(g.hand).map(p=>[p.amt,p.elig]),[[300,[0,1,2]],[400,[1,2]]]);
let D=E.decide(E.pots(g.hand),[[0]]);assert(D[1].asked&&!D[1].win.length);D=E.decide(E.pots(g.hand),[[0],[1]]);E.pay(g,D);assert.deepEqual(g.players.map(p=>p.stack),[300,400,700]);
D=E.decide([{amt:1,elig:[0,1,2]},{amt:1,elig:[1,2]}],[[1]]);assert(!D[1].asked&&D[1].win[0]===1);
// short all-in does not reopen
g=mk([5000,5000,350]);E.start(g);E.act(g,'raise',300);E.act(g,'call');E.act(g,'raise',350);assert.equal(g.hand.turn,0);assert.equal(E.limits(g).can,false);assert.equal(E.limits(g).call,50);
// min raise
g=mk([5000,5000,5000]);E.start(g);assert.equal(E.limits(g).min,200);E.act(g,'raise',500);assert.equal(E.limits(g).min,900);assert.equal(E.act(g,'raise',800),false);
// short BB: SB pays nothing more
g=mk([1000,20]);E.start(g);assert.equal(g.hand.phase,'show');assert.equal(E.pot(g.hand),40);
// odd chip left of dealer
g=mk([1000,1000,1000]);E.start(g);g.hand.dealer=0;const b4=g.players.map(p=>p.stack);E.pay(g,[{amt:101,win:[0,2]}]);assert.equal(g.players[2].stack-b4[2],51);
// seats
g=mk([1000,1000,1000]);E.start(g);assert.equal(g.dealer,1);E.join(g,{name:'N',stack:1000,away:false});assert.equal(g.hand.s.length,4);
while(g.hand.phase==='bet')E.act(g,'fold');E.remove(g,0);assert.deepEqual([g.dealer,g.hand.dealer,g.players[0].name],[0,-1,'P1']);
E.up(g,1);assert.deepEqual([g.dealer,g.players[0].name],[1,'P2']);E.start(g);assert.equal(g.players[g.hand.dealer].name,'P1');
const R=n=>Math.floor(Math.random()*n);let hands=0;
for(let k=0;k<20000;k++){const type=k%2?'stud':'holdem',n=2+R(9);const g=mk(Array.from({length:n},()=>1+R(3000)),type,type==='stud'?100:50,100);const T=g.players.reduce((a,p)=>a+p.stack,0);
 for(let m=0;m<4&&E.start(g);m++){hands++;let c=0;while(g.hand.phase!=='done'){assert(c++<500,'loop');const h=g.hand;
  if(h.phase==='boss'){const a=E.able(h);E.boss(g,a[R(a.length)])}
  else if(h.phase==='bet'){const L=E.limits(g),r=R(10);assert(!h.s[h.turn].allin&&!h.s[h.turn].folded);if(r<2)E.act(g,'fold');else if(r<7||!L.can)E.act(g,'call');else assert(E.act(g,'raise',r===9?L.max:L.min+R(L.max-L.min+1)))}
  else{const ps=E.pots(h);assert.equal(ps.reduce((a,p)=>a+p.amt,0),E.pot(h));const pk=ps.map(p=>[p.elig[R(p.elig.length)]]);const D=E.decide(ps,pk);assert(D.every(p=>p.win.length));E.pay(g,D)}
  assert.equal(sum(g),T);assert(g.players.every(p=>p.stack>=0&&Number.isInteger(p.stack)))}}}
console.log('ok, hands:',hands);
