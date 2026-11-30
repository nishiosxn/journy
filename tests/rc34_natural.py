from pathlib import Path
from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from tempfile import TemporaryDirectory
from time import monotonic,sleep
from urllib.request import urlopen
import json
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'tests'/'rc34-results.json'
pack=json.loads((ROOT/'dist'/'natural-voice'/'pack.json').read_text())
expected={f['url'] for f in pack['files']}
assert len(expected)==13 and sum(f['bytes'] for f in pack['files'])==440365514
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw):super().__init__(*a,directory=str(ROOT/'dist'),**kw)
 def log_message(self,*a):pass
def serve():
 s=ThreadingHTTPServer(('127.0.0.1',0),Handler);Thread(target=s.serve_forever,daemon=True).start();return s
MOCK="""(()=>{window.calls=[];window.plays=[];window.pauses=0;window.SpeechSynthesisUtterance=function(text){this.text=text};Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{getVoices(){return [{voiceURI:'local-fr',name:'Français',lang:'fr-FR',localService:true}]},addEventListener(){},removeEventListener(){},cancel(){},speak(u){window.calls.push(u.text);u.onstart?.();u.onend?.()}}});if(window.top===window){HTMLMediaElement.prototype.play=function(){window.plays.push({src:this.src,volume:this.volume,rate:this.playbackRate});return Promise.resolve()};HTMLMediaElement.prototype.pause=function(){window.pauses++}}})()"""
REQ="""async({action,text,voice})=>{const frame=document.querySelector('iframe[title="Moteur vocal naturel"]');if(!frame)throw Error('Missing engine');const c=new MessageChannel();return await new Promise((ok,fail)=>{const timer=setTimeout(()=>fail(Error('request deadline')),35000);c.port1.onmessage=e=>{if(e.data.progress)return;clearTimeout(timer);const d=e.data;if(d.audio){const v=new DataView(d.audio);let peak=0;for(let i=44;i+1<v.byteLength;i+=2)peak=Math.max(peak,Math.abs(v.getInt16(i,true)));d.peak=peak;d.riff=String.fromCharCode(...new Uint8Array(d.audio,0,4));d.wav=Array.from(new Uint8Array(d.audio));delete d.audio}c.port1.close();ok(d)};frame.contentWindow.postMessage({protocol:'journy-natural-v1',action,text,voice},location.origin,[c.port2])})}"""
READ="""()=>JSON.parse(localStorage.getItem('journy-beta-v091'))"""
def wait(page,expression,timeout=105000):
 end=monotonic()+timeout/1000
 while monotonic()<end:
  if page.evaluate(expression):return
  sleep(.15)
 raise AssertionError(expression)
results=[]
with sync_playwright() as p:
 for name in ['chromium','webkit']:
  item={'browser':name};results.append(item);server=serve();url=f'http://127.0.0.1:{server.server_address[1]}/';ctx=None;stopped=False;requests=[];errors=[]
  with TemporaryDirectory() as profile:
   def setup():
    c=getattr(p,name).launch_persistent_context(profile,headless=True,service_workers='allow',viewport={'width':1280,'height':800},locale='fr-FR');c.add_init_script(MOCK);c.on('request',lambda r:requests.append(r.url));return c
   def init(c):
    pg=c.pages[0] if c.pages else c.new_page();pg.set_default_timeout(15000);pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('console',lambda m:print(name,m.type,m.text[:400],flush=True) if m.type=='error' else None);return pg
   try:
    ctx=setup();page=init(ctx);page.goto(url);page.locator('header.bar').wait_for()
    def click(n):page.get_by_role('button',name=n,exact=True).click()
    def settings():click('Famille');click('Paramètres')
    settings();page.get_by_label('Rappels automatiques en mode senior').uncheck();before=page.evaluate(READ)
    click('Écouter la voix');wait(page,'()=>window.calls.length>0')
    assert not [r for r in requests if r in expected or '/natural-voice/' in r],requests
    assert page.get_by_role('button',name='Installer la voix naturelle').is_disabled()
    page.get_by_label('J’accepte les conditions du modèle',exact=False).check()
    click('Installer la voix naturelle')
    page.get_by_text('Voix naturelle installée. Prête hors ligne.',exact=True).wait_for(timeout=600000)
    assert expected.issubset(set(requests)),set(expected)-set(requests)
    assert page.evaluate("localStorage.getItem('journy-natural-voice-choice-v1')==='F1'")
    page.get_by_role('heading',name='Voix naturelle (IA locale)').evaluate("e=>e.scrollIntoView({block:'start'})")
    page.screenshot(path=str(ROOT/'tests'/f'rc34-{name}-settings.png'))
    print('PASS',name,'explicit opt-in, real direct download, verified cache; default had no download',flush=True)
    def synth(label,text,voice):
     r=page.evaluate(REQ,dict(action='synthesize',text=text,voice=voice));assert r['ok'] and r['riff']=='RIFF' and r['peak']>100,r.get('error')
     (ROOT/'tests'/f'rc34-{name}-{label}.wav').write_bytes(bytes(r.pop('wav')));item[label]=r
    synth('female','Bonjour Marie. Vous avez rendez-vous à midi et demi.','F1')
    page.get_by_label('Moteur de lecture').select_option('M1')
    click('Senior');click('Écouter ma journée');wait(page,'()=>window.plays.length>0')
    assert page.evaluate("window.plays.at(-1).src.startsWith('blob:')")
    assert abs(page.evaluate("window.plays.at(-1).volume")-before['prefs']['volume']/100)<.01
    page.screenshot(path=str(ROOT/'tests'/f'rc34-{name}-reading.png'));click('Arrêter la lecture')
    ctx.set_offline(True);synth('male-offline','Aujourd’hui, anniversaire de Lucie.','M1')
    ctx.set_offline(False);count=len([r for r in requests if r in expected]);server.shutdown();server.server_close();stopped=True
    try:
     with urlopen(url,timeout=2):raise AssertionError('Server still reachable')
    except OSError:pass
    ctx.close();ctx=None;ctx=setup();page=init(ctx);page.goto(url);page.locator('header.bar').wait_for()
    # Reproduce the original failing cold full-day read without prewarming the worker.
    cold_start=monotonic()
    click('Écouter ma journée')
    wait(page,'()=>window.plays.length>0||window.calls.length>0')
    item['cold_day_seconds']=round(monotonic()-cold_start,3)
    item['cold_native_calls']=page.evaluate('window.calls.length')
    assert page.evaluate('window.plays.length>0'),{'native_calls':item['cold_native_calls'],'elapsed':item['cold_day_seconds'],'body':page.locator('body').inner_text()[:1000]}
    assert item['cold_native_calls']==0,item
    click('Arrêter la lecture');synth('restart','Demain, rendez-vous chez le kinésithérapeute.','M1')
    assert len([r for r in requests if r in expected])==count
    print('PASS',name,'actual natural WAV and host route after browser restart without server',flush=True)
    settings();click('Supprimer les ressources vocales');page.get_by_text('Cache vocal supprimé. Données familiales conservées.',exact=True).wait_for()
    page.evaluate("localStorage.setItem('journy-natural-voice-choice-v1','F1');window.calls=[]");click('Écouter la voix');wait(page,'()=>window.calls.length>0')
    assert page.evaluate('window.calls.length')==1
    after=page.evaluate(READ)
    for k in ['events','messages','members','photos','birthdays','prefs']:assert after.get(k)==before.get(k),k
    assert not errors,errors
    print('PASS',name,'cache deletion, fallback exactly once and family data preserved',flush=True);item['passed']=True
   except Exception as e:
    item['error']=str(e);print('FAIL',name,str(e),flush=True)
    if ctx:
     try:page.screenshot(path=str(ROOT/'tests'/f'rc34-{name}-failure.png'))
     except:pass
   finally:
    item['errors']=errors;item['upstream_requests']=len([r for r in requests if r in expected]);OUT.write_text(json.dumps(results,indent=2))
    if ctx:ctx.close()
    if not stopped:server.shutdown();server.server_close()
assert all(x.get('passed') for x in results),results
