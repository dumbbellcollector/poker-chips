// 방 상태 동기화. 서버도 방장 폰도 원본이 아니다: 모든 폰이 전체 상태를 갖고, 버전이 높은 쪽이 이긴다.
const Net=(()=>{
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const rnd=n=>hex(crypto.getRandomValues(new Uint8Array(n)));
const newer=(a,b)=>!b||a.v>b.v||(a.v===b.v&&a.tag>b.tag);
async function derive(code){
  const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(code),'PBKDF2',false,['deriveBits']);
  const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:new TextEncoder().encode('poker-chips-room-v1'),iterations:200000},base,384);
  return{key:await crypto.subtle.importKey('raw',bits.slice(0,32),'AES-GCM',false,['encrypt','decrypt']),topic:'pkchips/'+hex(bits.slice(32))};
}
function open(code,saved,onState,onStatus){
  let cur=saved||null,links=[],dead=false,D;
  const ready=derive(code).then(d=>{D=d;if(!dead)dial()});
  const pack=async s=>{const iv=crypto.getRandomValues(new Uint8Array(12)),ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},D.key,new TextEncoder().encode(JSON.stringify(s)));
    const o=new Uint8Array(12+ct.byteLength);o.set(iv);o.set(new Uint8Array(ct),12);return o};
  const unpack=async b=>{b=new Uint8Array(b);return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12)},D.key,b.slice(12))))};
  const send=async(l,s)=>{const p=await pack(s);if(l.c.connected&&s===cur)l.c.publish(D.topic,mqtt.Buffer?mqtt.Buffer.from(p):p,{retain:true,qos:0})};
  // 이 중계 서버가 옛 상태를 갖고 있으면 잠시 뒤 최신으로 채운다. 그사이 다른 폰이 채우면 건너뛴다.
  const heal=(l,ms)=>{clearTimeout(l.t);l.t=setTimeout(()=>{if(cur&&(!l.seen||newer(cur,l.seen)))send(l,cur).catch(()=>{})},ms)};
  const status=()=>onStatus(links.some(l=>l.up));
  function dial(){
    links=BROKERS.map(url=>{
      const l={up:false,seen:null,t:0};
      l.c=mqtt.connect(url,{clientId:'pk'+rnd(8),clean:true,keepalive:20,reconnectPeriod:2000,connectTimeout:8000,queueQoSZero:false});
      l.c.on('connect',()=>l.c.subscribe(D.topic,{qos:0},e=>{if(e)return;l.up=true;l.seen=null;status();heal(l,1500)}));
      l.c.on('close',()=>{l.up=false;status()});l.c.on('error',()=>{});
      l.c.on('message',async(_,b)=>{let s;try{s=await unpack(b)}catch{return}
        if(dead||!s||!Number.isInteger(s.v)||!Array.isArray(s.players))return;
        if(!l.seen||newer(s,l.seen))l.seen={v:s.v,tag:s.tag};
        if(newer(s,cur)){cur=s;links.forEach(o=>o!==l&&heal(o,300+Math.random()*900));onState(s)}
        else if(newer(cur,s))heal(l,200+Math.random()*900)});
      return l});
  }
  const hang=()=>{links.forEach(l=>{clearTimeout(l.t);l.up=false;l.c.end(true)});links=[]};
  return{
    get state(){return cur},get up(){return links.some(l=>l.up)},
    // pri: 같은 순간에 겹치면 게임 진행('b')이 입장('a')을 이긴다.
    update(fn,pri='b'){const s=cur?JSON.parse(JSON.stringify(cur)):{v:0};if(fn(s)===false)return false;s.v=(cur?cur.v:0)+1;s.tag=pri+rnd(6);cur=s;links.forEach(l=>send(l,s).catch(()=>{}));onState(s);return true},
    restart(){ready.then(()=>{if(dead)return;hang();status();dial()})},
    close(){dead=true;hang()}
  };
}
return{open,rnd,newer};
})();
