from pathlib import Path
from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from tempfile import TemporaryDirectory
import json
ROOT=Path(__file__).resolve().parent
OUT=ROOT/'report';OUT.mkdir(exist_ok=True)
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw):super().__init__(*a,directory=str(ROOT/'dist'),**kw)
 def log_message(self,*a):pass
def serve():
 s=ThreadingHTTPServer(('127.0.0.1',0),Handler);Thread(target=s.serve_forever,daemon=True).start();return s
SYNTH="""async({text,voice})=>{const r=await window.testVoice.synth(text,voice);const d=new DataView(r.audio);let peak=0;for(let i=44;i+1<d.byteLength;i+=2)peak=Math.max(peak,Math.abs(d.getInt16(i,true)));return {ms:r.ms,bytes:d.byteLength,peak,seconds:(d.byteLength-44)/(2*d.getUint32(24,true)),riff:String.fromCharCode(...new Uint8Array(r.audio,0,4)),wav:Array.from(new Uint8Array(r.audio))}}"""
results=[]
with sync_playwright() as p:
 for name in ['chromium','webkit']:
  item={'browser':name};results.append(item);server=serve();url=f'http://127.0.0.1:{server.server_address[1]}/';ctx=None;stopped=False;external=[]
  try:
   with TemporaryDirectory() as profile:
    def launch():
     c=getattr(p,name).launch_persistent_context(profile,headless=True,service_workers='allow',viewport={'width':1000,'height':750});c.on('request',lambda r:external.append(r.url) if not r.url.startswith((url,'blob:','data:')) else None);return c
    ctx=launch();page=ctx.pages[0];page.goto(url);assert not page.evaluate('window.testVoice.installed()')
    page.evaluate('window.testVoice.install()');assert page.evaluate('window.testVoice.installed()')
    def check(label,text,voice):
     r=page.evaluate(SYNTH,{'text':text,'voice':voice});data=bytes(r.pop('wav'));assert r['riff']=='RIFF' and r['peak']>100 and r['seconds']>.3,r
     (OUT/f'{name}-{label}.wav').write_bytes(data);item[label]=r;print('PASS',name,label,r,flush=True)
    check('female','Bonjour Marie. Votre rendez-vous est à midi et demi.','F1')
    ctx.set_offline(True);check('male-offline','Aujourd’hui, anniversaire de Lucie.','M1')
    ctx.set_offline(False);page.screenshot(path=str(OUT/f'{name}-settings.png'))
    server.shutdown();server.server_close();stopped=True;ctx.close();ctx=launch();page=ctx.pages[0];page.goto(url);check('restart-offline','Demain, vous avez rendez-vous chez le kinésithérapeute.','F1')
    page.evaluate('window.testVoice.remove()');assert not page.evaluate('window.testVoice.installed()');assert not external,external
    item['passed']=True
  except Exception as e:
   item['error']=str(e);print('FAIL',name,str(e),flush=True)
  finally:
   if ctx:ctx.close()
   if not stopped:server.shutdown();server.server_close()
   item['external']=external;(OUT/'results.json').write_text(json.dumps(results,indent=2))
assert all(x.get('passed') for x in results),results
