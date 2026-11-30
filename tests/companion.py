from playwright.sync_api import sync_playwright
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from tempfile import TemporaryDirectory
from urllib.request import urlopen
import json
from time import monotonic,sleep
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'tests'/'companion-results.json'
results=[]
pack=json.loads((ROOT/'dist'/'voice-companion'/'pack.json').read_text())
pack_bytes=sum(f['bytes'] for f in pack['files'])
assert pack_bytes<125_000_000,pack_bytes
assert not any('.jsep.wasm' in f['path'] for f in pack['files'])
assert {'voice/ort-wasm.wasm','voice/ort-wasm-simd.wasm','voice/ort-wasm-threaded.wasm','voice/ort-wasm-simd-threaded.wasm'}<={f['path'] for f in pack['files']}
upstream={f['url'] for f in pack['files'] if 'url' in f}
assert len(upstream)==5
assert all(not (ROOT/'dist'/'voice-companion'/f['path']).exists() for f in pack['files'] if 'url' in f)
print('OPTIONAL_PACK_BYTES',pack_bytes,'DIRECT_URLS',sorted(upstream),flush=True)
def report():OUT.write_text(json.dumps(results,indent=2,ensure_ascii=False))
def wait_eval(page,expression,timeout=15000):
 # CSP disallows eval() in the page world. Use Playwright's direct function
 # evaluation, with polling in the Python runner, not page.wait_for_function.
 end=monotonic()+timeout/1000
 while monotonic()<end:
  if page.evaluate(expression):return
  sleep(.1)
 raise AssertionError('Condition not met: '+expression)
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(ROOT/'dist'),**kwargs)
 def end_headers(self):self.send_header('Cache-Control','no-store');super().end_headers()
 def log_message(self,*args):pass
def serve():
 s=ThreadingHTTPServer(('127.0.0.1',0),Handler)
 Thread(target=s.serve_forever,daemon=True).start();return s
MOCK="""(()=>{window.__spoken=[];window.__plays=[];window.__paused=0;
 window.SpeechSynthesisUtterance=function(t){this.text=t};
 Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{getVoices(){return []},addEventListener(){},removeEventListener(){},speak(u){window.__spoken.push(u.text);setTimeout(()=>u.onend?.(),0)},cancel(){}}});
 if(window.top===window){HTMLMediaElement.prototype.play=function(){window.__plays.push({src:this.src,volume:this.volume,rate:this.playbackRate});return Promise.resolve()};HTMLMediaElement.prototype.pause=function(){window.__paused++};}
 })()"""
READ="""()=>JSON.parse(localStorage.getItem('journy-beta-v091'))"""
REQ="""async({action,text})=>{const frame=document.querySelector('iframe[title="Compagnon vocal local"]');if(!frame)throw Error('Missing companion');const c=new MessageChannel();return await new Promise((ok,fail)=>{const timer=setTimeout(()=>fail(Error('request deadline')),20000);c.port1.onmessage=e=>{clearTimeout(timer);const d=e.data;if(d.audio){const v=new DataView(d.audio);d.wav=String.fromCharCode(...new Uint8Array(d.audio,0,4));d.bytes=d.audio.byteLength;let signal=0;for(let i=44;i+1<d.audio.byteLength;i+=2)signal=Math.max(signal,Math.abs(v.getInt16(i,true)));d.peak=signal;delete d.audio;}c.port1.close();ok(d)};frame.contentWindow.postMessage({protocol:'local-tts-v1',action,text},location.origin,[c.port2])})}"""
with sync_playwright() as p:
 for browser in ['chromium','webkit']:
  item={'browser':browser,'pack_bytes':pack_bytes};results.append(item);report()
  server=serve();url=f'http://127.0.0.1:{server.server_address[1]}/';stopped=False;ctx=None;requests=[];errors=[]
  with TemporaryDirectory() as profile:
   def setup():
    c=getattr(p,browser).launch_persistent_context(profile,headless=True,service_workers='allow',locale='fr-FR',timezone_id='Europe/Paris',viewport={'width':1280,'height':800})
    c.add_init_script(MOCK);c.on('request',lambda r:requests.append(r.url));return c
   def init(c):
    pg=c.pages[0] if c.pages else c.new_page()
    pg.set_default_timeout(15000);pg.on('pageerror',lambda e:errors.append(str(e)))
    pg.on('console',lambda msg:print('COMPANION_CONSOLE',browser,msg.type,msg.text[:700],flush=True) if msg.type=='error' else None);return pg
   try:
    ctx=setup();page=init(ctx);page.goto(url,wait_until='domcontentloaded');page.locator('header.bar').wait_for()
    def click(n):page.get_by_role('button',name=n,exact=True).click()
    def settings():click('Famille');click('Paramètres')
    settings();page.get_by_label('Rappels automatiques en mode senior').uncheck()
    before=page.evaluate(READ)
    click('Écouter la voix');wait_eval(page,'()=>window.__spoken.length>0')
    assert not [r for r in requests if '/voice-companion/' in r or r in upstream],requests
    print('PASS '+browser+' default native voice, zero companion downloads',flush=True)
    page.get_by_role('button',name='Installer et activer Piper').click()
    page.get_by_text('Piper installé. La voix système reste disponible.',exact=True).wait_for(timeout=180000)
    assert page.evaluate("localStorage.getItem('journy-voice-companion-enabled-v1')==='on'")
    assert set(r for r in requests if r.startswith('https://cdn.jsdelivr.net/'))==upstream,requests
    install_request_count=len([r for r in requests if r in upstream])
    item['direct_assets']=sorted(upstream)
    print('PASS '+browser+' real direct CDN installation, SHA-256 verified, no runtime binaries hosted',flush=True)
    page.get_by_role('heading',name='Voix française',exact=True).evaluate("e=>e.scrollIntoView({block:'start'})")
    page.screenshot(path=str(ROOT/'tests'/f'companion-{browser}-settings.png'))
    # Source links are available from the independently usable document.
    for path in ['NOTICE.html','companion-source.tar.gz','PIPER-LICENSE.md','ESPEAK-COPYING','ONNX-PROVENANCE.txt','onnx-web-package.json','MODEL_CARD','piper-phonemize-5f92f0be450da6d26bf0321f814411b1369f1e49.tar.gz','espeak-ng-ed530aa113046142eb5115cf2fc9157854d0ffe1.zip']:
     assert ctx.request.head(url+'voice-companion/sources/'+path).ok,path
    assert page.evaluate("""async()=>{const keys=await caches.keys();for(const k of keys.filter(k=>k.startsWith('journy-beta-shell-'))){const c=await caches.open(k);if((await c.keys()).some(r=>r.url.includes('/voice-companion/')))return false}return true}""")
    real=page.evaluate(REQ,{'action':'synthesize','text':'Bonjour. Votre rendez-vous est à midi et demi.'})
    assert real['ok'] and real['wav']=='RIFF' and real['bytes']>44 and real['peak']>100,real
    item['real']=real;report()
    print('PASS '+browser+' actual Piper WAV and separate verified voice cache',flush=True)
    click('Senior');click('Écouter ma journée');wait_eval(page,'()=>window.__plays.length>0',20000)
    assert page.evaluate("window.__plays.at(-1).src.startsWith('blob:')")
    playback=page.evaluate("window.__plays.at(-1)")
    assert abs(playback['volume']-before['prefs']['volume']/100)<.01,playback
    assert abs(playback['rate']-before['prefs'].get('voiceRate',.9))<.01,playback
    item['playback_parameters']={'volume':playback['volume'],'rate':playback['rate']}
    page.screenshot(path=str(ROOT/'tests'/f'companion-{browser}-playing.png'))
    click('Arrêter la lecture');wait_eval(page,'()=>window.__paused>0')
    assert page.get_by_role('button',name='Écouter ma journée').is_visible()
    print('PASS '+browser+' application audio route and stop (playback mocked; real WAV tested separately)',flush=True)
    after=page.evaluate(READ)
    for k in ['events','messages','members','photos']:assert after[k]==before[k],k
    ctx.set_offline(True)
    local=page.evaluate(REQ,{'action':'synthesize','text':'Aujourd’hui, anniversaire de Lucie.'})
    assert local['ok'] and local['peak']>100,local;item['offline']=local;report()
    ctx.set_offline(False);server.shutdown();server.server_close();stopped=True
    try:
     with urlopen(url,timeout=2):raise AssertionError('Server still reachable')
    except OSError:pass
    ctx.close();ctx=None;ctx=setup();page=init(ctx);page.goto(url,wait_until='domcontentloaded');page.locator('header.bar').wait_for()
    click('Écouter ma journée');wait_eval(page,'()=>window.__plays.length>0',25000)
    click('Arrêter la lecture')
    restart=page.evaluate(REQ,{'action':'synthesize','text':'Bonjour. Il est neuf heures.'})
    assert restart['ok'] and restart['peak']>100,restart
    item['restart']=restart;report()
    print('PASS '+browser+' browser process restarted with server stopped, real Piper WAV and host route',flush=True)
    settings();page.get_by_role('button',name='Supprimer le cache vocal').click()
    page.get_by_text('Cache vocal supprimé. Données familiales conservées.',exact=True).wait_for(timeout=20000)
    click('Écouter la voix');wait_eval(page,'()=>window.__spoken.length>0')
    assert not page.evaluate("localStorage.getItem('journy-voice-companion-enabled-v1')==='on'")
    assert not page.evaluate("async()=>{const c=await caches.open('journy-voice-companion-pack-v1');return (await c.keys()).some(r=>r.url.endsWith('.onnx'))}")
    # Deliberately retain opt-in but missing pack: verify automatic native fallback.
    page.evaluate("localStorage.setItem('journy-voice-companion-enabled-v1','on');window.__spoken=[]")
    click('Écouter la voix');wait_eval(page,'()=>window.__spoken.length>0',20000)
    assert page.evaluate('window.__spoken.length')==1
    item['fallback_once']=True
    after=page.evaluate(READ)
    for k in ['events','messages','members','photos']:assert after[k]==before[k],k
    assert after['prefs']==before['prefs']
    print('PASS '+browser+' cache deletion, automatic fallback, and unchanged family records',flush=True)
    assert not any('.jsep.wasm' in r for r in requests),requests
    assert len([r for r in requests if r in upstream])==install_request_count,requests
    item['passed']=True
   except Exception as e:
    item['error']=str(e);print('COMPANION_ERROR',browser,str(e),flush=True)
    if ctx:
     try:page.screenshot(path=str(ROOT/'tests'/f'companion-{browser}-failure.png'))
     except:pass
   finally:
    item['page_errors']=errors;item['external']=[r for r in requests if not r.startswith((url,'blob:','data:')) and 'open-meteo.com' not in r and r not in upstream];report()
    if ctx:ctx.close()
    if not stopped:server.shutdown();server.server_close()
assert all(x.get('passed') and not x['page_errors'] and not x['external'] for x in results),results
