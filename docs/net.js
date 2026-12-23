// 앱 버전에서만 쓰는 부분: 방 코드, 두 휴대폰 연결, 설치 안내.
// 게임은 아티팩트 버전과 같은 저장소 인터페이스(doc.get/set/acquire/onSnapshot)를 씀.
// 판 상태는 방 코드로 암호화해서 공개 MQTT 중계 서버 세 곳에 같이 올림. 한 곳이 멈춰도 이어짐.
(()=>{
// keeps: 마지막 판을 서버가 보관해 주는 곳. EMQX는 보관하지 않아서(2026-12-23 확인) 전달에만 씀
const BROKERS=[{u:'wss://broker.hivemq.com:8884/mqtt',keeps:true},{u:'wss://public.cloud.shiftr.io',keeps:true,username:'public',password:'public'},{u:'wss://broker.emqx.io:8084/mqtt'}];
const AB='abcdefghjkmnpqrstuvwxyz23456789',LEN=10;
const ls={get(k){try{return localStorage.getItem('bbungka.'+k)}catch{return null}},set(k,v){try{v===null?localStorage.removeItem('bbungka.'+k):localStorage.setItem('bbungka.'+k,v)}catch{}}};
const norm=s=>{const c=String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');return c.length===LEN&&[...c].every(x=>AB.includes(x))?c:null};
const show=c=>c.slice(0,5)+'-'+c.slice(5);
const fresh=()=>{let o='';while(o.length<LEN){const b=crypto.getRandomValues(new Uint8Array(1))[0];if(b<AB.length*8)o+=AB[b%AB.length]}return o};
const here=location.origin+location.pathname;
let invited=norm(location.hash.slice(1)),room=invited||norm(ls.get('room'));
const keep=c=>{room=c;ls.set('room',c);history.replaceState(null,'',here+'#'+show(c))};
if(room)keep(room);
addEventListener('hashchange',()=>{const c=norm(location.hash.slice(1));if(c&&c!==room)location.reload()});
const sleep=ms=>new Promise(f=>setTimeout(f,ms));

// ---- 연결
let link=null;
async function open(code){
 const te=new TextEncoder(),td=new TextDecoder(),base=await crypto.subtle.importKey('raw',te.encode(code),'PBKDF2',false,['deriveBits']);
 const bits=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:te.encode('bbungka-room-v1'),iterations:200000},base,512));
 const key=await crypto.subtle.importKey('raw',bits.slice(0,32),'AES-GCM',false,['encrypt','decrypt']),topic='bbungka/v1/'+Array.from(bits.slice(32,48),x=>x.toString(16).padStart(2,'0')).join('');
 const seal=async o=>{const iv=crypto.getRandomValues(new Uint8Array(12)),c=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,te.encode(JSON.stringify(o)))),r=new Uint8Array(12+c.length);r.set(iv);r.set(c,12);return r};
 const unseal=async u=>{try{u=new Uint8Array(u);return JSON.parse(td.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:u.slice(0,12)},key,u.slice(12))))}catch{return null}};
 // cur = {w:쓴 사람 표식, d:문서}. seq가 큰 쪽이 이기고, 같으면 표식이 큰 쪽이 이김
 const saveKey='doc.'+topic.slice(-12);let cur=null,mine=null;const subs=new Set(),claims=[];
 try{cur=JSON.parse(ls.get(saveKey))}catch{}
 const sq=x=>x?Number(x.d.seq)||0:-1,wins=(a,b)=>sq(a)>sq(b)||sq(a)===sq(b)&&!!b&&a.w>b.w;
 const snap=()=>({exists:!!cur,data:()=>cur?JSON.parse(JSON.stringify(cur.d)):undefined,metadata:{fromCache:false,hasPendingWrites:false}});
 const tell=()=>subs.forEach(f=>f(snap()));
 let ready;const isReady=new Promise(f=>ready=f);
 const put=(c,m)=>new Promise((ok,no)=>c.publish(topic,m,{qos:1,retain:true},e=>e?no(e):ok()));
 let echo;const send=async x=>{const m=await seal(x);return Promise.any(clients.map(c=>put(c,m)))};
 const clients=BROKERS.map(({u,keeps,...auth})=>{
  const c=mqtt.connect(u,{...auth,clientId:'bk'+fresh()+fresh(),keepalive:20,reconnectPeriod:1500,connectTimeout:8000,clean:true,resubscribe:false,queueQoSZero:false});
  c.on('error',()=>{});
  c.on('connect',()=>c.subscribe([topic,topic+'/lock'],{qos:1},async e=>{if(e)return;c.live=true;badge();seal({q:1}).then(m=>c.publish(topic+'/lock',m,{qos:1}));
   await sleep(900); // 남아 있던 판이 도착할 시간. 내 쪽이 더 새 판이면 다시 올려 둠
   if(cur&&c.live&&(!c.seen||wins(cur,c.seen)))seal(cur).then(m=>put(c,m)).catch(()=>{});if(keeps||cur)ready()}));
  c.on('close',()=>{c.live=false;c.seen=null;badge()});
  c.on('message',async(t,m)=>{const o=await unseal(m);if(!o)return;
   if(t!==topic){if(o.q&&cur){clearTimeout(echo);echo=setTimeout(()=>send(cur),150)} // 막 들어온 휴대폰에 내가 가진 판을 보내 줌
    if(typeof o.h==='string')claims.push({h:o.h,at:Date.now()});return}
   if(!o.d||typeof o.d!=='object'||typeof o.w!=='string')return;
   if(!c.seen||wins(o,c.seen))c.seen=o;
   if(!cur||wins(o,cur)){const clash=mine&&cur&&cur.w===mine&&sq(o)===sq(cur);cur=o;ls.set(saveKey,JSON.stringify(cur));
    if(clash){ls.set('again','1');return location.reload()} // 둘이 정확히 동시에 썼을 때: 진 쪽이 이긴 판을 다시 불러옴
    ready();tell()}});
  return c});
 setTimeout(ready,9000); // 보관해 주는 서버가 모두 막혔을 때
 const badge=()=>{const off=!clients?.some?.(c=>c.live);document.documentElement.toggleAttribute('data-offline',off);clearTimeout(badge.t);$n('#net').hidden=true;if(off)badge.t=setTimeout(()=>$n('#net').hidden=false,2500)};
 let hid=0;document.addEventListener('visibilitychange',()=>{if(document.hidden){hid=Date.now();return}if(Date.now()-hid>5000||!clients.some(c=>c.live))clients.forEach(c=>c.reconnect())});
 addEventListener('online',()=>clients.forEach(c=>c.live||c.reconnect()));
 return{topic,doc:{
  async get(){await isReady;return snap()},
  async set(d){
   mine=fresh();cur={w:mine,d:JSON.parse(JSON.stringify(d))};ls.set(saveKey,JSON.stringify(cur));const sent=send(cur);sent.catch(()=>{});
   if(await Promise.race([sent.then(()=>true,()=>false),sleep(25000)])!==true)throw{code:'unavailable'}},
  async acquire({holder}){
   await isReady;const t0=Date.now(),old=claims.some(x=>x.h!==holder&&t0-x.at<1500);if(old)return{acquired:false};
   const m=await seal({h:holder});clients.forEach(c=>c.live&&c.publish(topic+'/lock',m,{qos:1}));await sleep(750);
   return{acquired:!claims.some(x=>x.h!==holder&&x.at>=t0&&x.h<holder)}},
  onSnapshot(f){subs.add(f);isReady.then(()=>f(snap()));return()=>subs.delete(f)}}}}

// ---- 화면
const $n=q=>document.querySelector(q);
document.body.insertAdjacentHTML('beforeend',`<div id="net" role="status" hidden>인터넷 연결을 기다리고 있어요</div>
<dialog id="room"><h2>둘이 하기</h2><p>방을 새로 만들어 초대 링크를 보내거나, 받은 초대 코드로 들어가요.</p>
<button class="pill" id="rnew">새 방 만들기</button><label for="rcode">받은 초대 코드</label><input id="rcode" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="14" placeholder="예: abcde-fgh23"><p id="rerr" role="alert"></p>
<button class="pill alt" id="rjoin">코드로 들어가기</button><button class="pill alt" id="rback">취소</button></dialog>
<dialog id="inst"><h2>앱으로 설치하기</h2><div id="ihow"></div><button class="pill" data-close>닫기</button></dialog>`);
const ask=()=>new Promise(f=>{const d=$n('#room'),done=c=>{d.close();if(c)keep(c);f(c)};d.oncancel=e=>{e.preventDefault();done(null)};
 $n('#rnew').onclick=()=>done(fresh());$n('#rback').onclick=()=>done(null);
 $n('#rjoin').onclick=()=>{const v=$n('#rcode').value,c=norm(v.includes('#')?v.split('#').pop():v);c?done(c):$n('#rerr').textContent='코드가 맞지 않아요. 글자와 숫자 10개를 다시 확인해 주세요.'};d.showModal()});
const url=()=>here+'#'+show(room);
const ua=navigator.userAgent,ios=/iPhone|iPad|iPod/.test(ua)||/Mac/.test(ua)&&navigator.maxTouchPoints>1,inapp=/KAKAOTALK|Instagram|FBAN|FBAV|Line\//i.test(ua),kakao=/KAKAOTALK/i.test(ua);
const installed=matchMedia('(display-mode:standalone)').matches||navigator.standalone===true;
// 아이폰은 설치한 앱과 사파리의 저장 공간이 달라서, 방 코드가 든 지금 주소를 그대로 홈 화면에 담게 함
if(!ios){const l=document.createElement('link');l.rel='manifest';l.href='manifest.webmanifest';document.head.append(l)}
let later=null;const foot=$n('#home footer'),b=document.createElement('button');b.className='pill alt';b.id='install';b.textContent='앱으로 설치하기';if(!installed)foot.prepend(b);
addEventListener('beforeinstallprompt',e=>{e.preventDefault();later=e});addEventListener('appinstalled',()=>b.remove());
const outside=()=>{location.href=kakao?'kakaotalk://web/openExternal?url='+encodeURIComponent(room?url():here):`intent://${location.host}${location.pathname}${room?'%23'+show(room):''}#Intent;scheme=https;package=com.android.chrome;end`};
const how=()=>{$n('#ihow').innerHTML=inapp?`<p>${kakao?'카카오톡':'이 앱'} 안에서는 설치할 수 없어요. ${ios?'사파리':'크롬'}에서 열어 주세요.</p>${kakao||!ios?'<button class="pill" id="out">'+(ios?'사파리':'크롬')+'로 열기</button>':''}<p>안 열리면 화면의 메뉴에서 ‘다른 브라우저로 열기’를 눌러 주세요.</p>`
  :ios?'<ol><li>사파리 화면의 <b>공유</b> 버튼을 눌러요.</li><li><b>홈 화면에 추가</b>를 눌러요.</li><li>오른쪽 위 <b>추가</b>를 누르면 끝이에요.</li></ol>'
  :'<ol><li>크롬 오른쪽 위 <b>점 세 개</b> 메뉴를 눌러요.</li><li><b>홈 화면에 추가</b>나 <b>앱 설치</b>를 눌러요.</li></ol>';
 const o=$n('#out');if(o)o.onclick=outside;$n('#inst').showModal()};
b.onclick=async()=>{if(!later||inapp)return how();later.prompt();const r=await later.userChoice.catch(()=>null);later=null;if(r?.outcome==='accepted')b.remove()};
const lw=$n('#lwait');lw.innerHTML='<p class="fine">초대 링크를 보내면 상대가 눌러서 바로 들어와요. 가입은 필요 없어요. 앱에서는 초대 코드를 입력해도 돼요.</p><p id="mycode"></p><button class="pill" id="copy">초대 링크 보내기</button>';
new MutationObserver(()=>{if(!lw.hidden&&room)$n('#mycode').textContent='초대 코드 '+show(room)}).observe(lw,{attributes:true,attributeFilter:['hidden']});
const sw=document.createElement('button');sw.className='pill alt';sw.id='swap';sw.textContent='다른 방으로';$n('#lback').before(sw);sw.onclick=()=>{ls.set('room',null);ls.set('again','1');history.replaceState(null,'',here);location.reload()};
window.INVITE=async btn=>{const text='뻥카 한 판 하자!';if(navigator.share)try{return await navigator.share({title:'뻥카',text,url:url()})}catch(e){if(e.name==='AbortError')return}
 try{await navigator.clipboard.writeText(text+' '+url());btn.textContent='링크를 복사했어요'}catch{btn.textContent=url();btn.style.fontSize='14px'}};
const again=ls.get('again');ls.set('again',null);
window.claude={use:async n=>{if(n!=='db')return null;if(!room&&!await ask())return null;link??=open(room);const l=await link;return{doc:()=>l.doc}},hot:{data:again||invited&&!inapp?{duo:1}:{}}};
if(invited&&inapp)how();
if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
