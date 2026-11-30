from playwright.sync_api import sync_playwright
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from tempfile import TemporaryDirectory
from urllib.request import urlopen
import json
out=[]
ROOT=Path(__file__).resolve().parent
def save():Path('piper-browser-results.json').write_text(json.dumps(out,indent=2,ensure_ascii=False))
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(ROOT/'dist'),**kwargs)
 def end_headers(self):
  self.send_header('Cache-Control','no-store')
  self.send_header('Vary','Origin')
  super().end_headers()
 def log_message(self,*args):pass
def serve():
 s=ThreadingHTTPServer(('127.0.0.1',0),Handler)
 Thread(target=s.serve_forever,daemon=True).start()
 return s
mock="""window.__spoken=[];window.SpeechSynthesisUtterance=function(t){this.text=t};Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{speak(u){window.__spoken.push(u.text)},cancel(){}}})"""
with sync_playwright() as p:
 for browser in ['chromium','webkit']:
  item={'browser':browser};out.append(item);save();external=[]
  server=serve();url=f'http://127.0.0.1:{server.server_address[1]}/';stopped=False;c=None
  with TemporaryDirectory() as profile:
   def setup():
    ctx=getattr(p,browser).launch_persistent_context(profile,headless=True,service_workers='allow',locale='fr-FR')
    ctx.add_init_script(mock)
    ctx.on('request',lambda r:external.append(r.url) if not r.url.startswith((url,'blob:','data:')) else None)
    ctx.on('requestfailed',lambda r:print('REQUEST_FAILED',browser,r.url,r.failure,flush=True))
    return ctx
   def init_page(ctx):
    pg=ctx.pages[0] if ctx.pages else ctx.new_page()
    pg.set_default_timeout(12000)
    pg.on('console',lambda msg:print('CONSOLE',browser,msg.type,msg.text[:1000],flush=True) if msg.type in ['error','warning'] else None)
    pg.on('pageerror',lambda e:print('PAGE_ERROR',browser,str(e),flush=True))
    return pg
   try:
    c=setup();page=init_page(c)
    page.goto(url,wait_until='domcontentloaded');page.wait_for_function('!!window.piperExperiment')
    item['fallback']=page.evaluate("window.piperExperiment.speak('Bonjour.',{forceFallback:true})")
    assert item['fallback']['engine']=='system' and page.evaluate('window.__spoken.length')==1
    item['download']=page.evaluate("window.piperExperiment.prepare()")
    print('PIPER_CACHE',browser,json.dumps(item['download']),flush=True);save()
    if not item['download']['ok']:continue
    item['first']=page.evaluate("window.piperExperiment.speak('Bonjour. Votre rendez-vous est à midi et demi.',{cold:true})");save()
    if item['first']['engine']!='piper':continue
    item['warm']=page.evaluate("window.piperExperiment.speak('Demain, vous avez un rendez-vous à quinze heures cinq.')");save()
    c.set_offline(True)
    item['offline']=page.evaluate("window.piperExperiment.speak('Aujourd’hui, anniversaire de Lucie.')");save()
    c.set_offline(False)
    server.shutdown();server.server_close();stopped=True
    try:
     with urlopen(url,timeout=2) as res:raise AssertionError('Server still reachable')
    except OSError:item['server_stopped']=True
    c.close();c=None
    # True browser process restart, same persistent profile, server stopped.
    c=setup();page=init_page(c)
    response=page.goto(url,wait_until='domcontentloaded')
    item['restart_navigation']={'status':response.status if response else None,'service_worker':page.evaluate('!!navigator.serviceWorker?.controller'),'html':page.content()[:600]}
    print('PIPER_RESTART_NAV',browser,json.dumps(item['restart_navigation']),flush=True);save()
    page.wait_for_function('!!window.piperExperiment')
    assert item['restart_navigation']['service_worker']
    item['restart_offline']=page.evaluate("window.piperExperiment.speak('Bonjour. Il est neuf heures.',{cold:true})")
   except Exception as e:
    item['error']=str(e);print('PIPER_TEST_ERROR',browser,str(e),flush=True)
   finally:
    item['external']=sorted(set(external));print('PIPER_BROWSER',json.dumps(item,ensure_ascii=False),flush=True);save()
    if c:c.close()
    if not stopped:server.shutdown();server.server_close()
assert all(x.get('first',{}).get('engine')==x.get('warm',{}).get('engine')==x.get('offline',{}).get('engine')==x.get('restart_offline',{}).get('engine')=='piper' and x['warm']['ms']<=3000 and x['offline']['ms']<=3000 and x.get('server_stopped') and not x['external'] for x in out), 'Piper offline/performance not confirmed on both browsers; do not integrate into release'
