# ../index.html(아티팩트 버전)에서 설치형 웹앱을 만들어 site/ 에 넣음. 실행: python3 src/build.py
import re,hashlib,json,pathlib
R=pathlib.Path(__file__).resolve().parents[1];S=R/'site';s=(R.parent/'index.html').read_text()
def r(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a);s=s.replace(a,b)
s=re.sub(r'<meta name="claude:search"[^>]*>\n','<meta name="description" content="속이거나, 들키거나. 둘이 하는 블러핑 카드 게임">\n<meta name="robots" content="noindex">\n<meta name="theme-color" content="#2a0f18">\n<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="뻥카">\n<link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-180.png">\n<meta property="og:title" content="뻥카 한 판"><meta property="og:description" content="속이거나, 들키거나. 둘이 하는 카드 게임">\n',s,count=1)
r('</style></head>','''#net{position:fixed;z-index:30;left:50%;transform:translateX(-50%);top:calc(58px + env(safe-area-inset-top,0px));background:#fff;color:var(--ink);font-weight:700;font-size:14px;border-radius:12px;padding:8px 14px;white-space:nowrap}
#home footer{flex-wrap:wrap}#mycode{font:400 24px Jua,sans-serif;text-align:center;user-select:text;-webkit-user-select:text}
dialog label{display:block;font-weight:700;margin:18px 0 6px}dialog input{width:100%;height:50px;border-radius:12px;border:2px solid var(--ink);padding:0 14px;font:500 18px "Noto Sans KR",sans-serif;background:#fff;color:var(--ink)}#rerr{color:#a3182c;font-weight:700}
</style></head>''')
r("navigator.clipboard.writeText(LINK);b.textContent='복사했어요'}catch{b.textContent=LINK;b.style.fontSize='14px'}","INVITE(b)}catch{}")
r("'여기서는 둘이 하기를 쓸 수 없어요. Claude에 로그인한 뒤 받은 링크로 열어 주세요.'","'아직 방을 정하지 않았어요. 처음으로 돌아가 다시 눌러 주세요.'")
r("const LINK='https://claude.ai/artifact/6y8z46pEVDN3v6KdeTDcs7',BLANK","const BLANK")
r("공유 메뉴에서 편집자로 초대받아야 해요.","")
r('<script>\n{','<script src="mqtt.min.js"></script>\n<script src="net.js"></script>\n<script>\n{')
# 게임의 #copy 처리기는 net.js가 버튼을 만든 뒤에 붙음
assert 'claude.ai' not in s
(S/'index.html').write_text(s);(S/'net.js').write_text((R/'src/net.js').read_text())
(S/'manifest.webmanifest').write_text(json.dumps({"name":"뻥카 한 판","short_name":"뻥카","id":"./","start_url":"./","scope":"./","display":"standalone","orientation":"portrait","lang":"ko","background_color":"#35121f","theme_color":"#2a0f18","icons":[{"src":"icon-192.png","sizes":"192x192","type":"image/png"},{"src":"icon-512.png","sizes":"512x512","type":"image/png"},{"src":"icon-512.png","sizes":"512x512","type":"image/png","purpose":"maskable"}]},ensure_ascii=False,indent=1))
files=['index.html','net.js','mqtt.min.js','manifest.webmanifest','icon-192.png','icon-512.png','icon-180.png']
v=hashlib.sha256(b''.join((S/f).read_bytes() for f in files if (S/f).exists())).hexdigest()[:10]
(S/'sw.js').write_text("const V='bbungka-"+v+"',FILES="+json.dumps(['./']+files[1:])+""";
addEventListener('install',e=>{skipWaiting();e.waitUntil(caches.open(V).then(c=>c.addAll(FILES)))});
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V&&x!=='bbungka-font').map(x=>caches.delete(x)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET')return;
 if(/^fonts\\.(googleapis|gstatic)\\.com$/.test(u.host))return e.respondWith(caches.open('bbungka-font').then(async c=>await c.match(e.request)||fetch(e.request).then(r=>{c.put(e.request,r.clone());return r})));
 if(u.origin!==location.origin)return;
 // 새 버전이 있으면 새 것을, 인터넷이 없으면 저장해 둔 것을 씀
 e.respondWith(fetch(e.request).then(r=>{if(r.ok)caches.open(V).then(c=>c.put(e.request,r.clone()));return r.clone()}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('./'))))});
""")
print('ok',v)
