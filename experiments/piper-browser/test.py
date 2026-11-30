from playwright.sync_api import sync_playwright
from pathlib import Path
import json,time,sys
out=[]
def save():
 Path('piper-browser-results.json').write_text(json.dumps(out,indent=2,ensure_ascii=False))
with sync_playwright() as p:
 for browser in ['chromium','webkit']:
  item={'browser':browser};out.append(item);save();external=[]
  b=getattr(p,browser).launch(headless=True)
  c=b.new_context()
  try:
   page=c.new_page();page.set_default_timeout(12000)
   page.add_init_script("""window.__spoken=[];window.SpeechSynthesisUtterance=function(t){this.text=t};Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{speak(u){window.__spoken.push(u.text)},cancel(){}}})""")
   page.on('console',lambda msg:print('CONSOLE',browser,msg.type,msg.text[:1200],flush=True) if msg.type in ['error','warning'] or 'PIPER_' in msg.text else None)
   page.on('pageerror',lambda e:print('PAGE_ERROR',browser,str(e),flush=True))
   page.on('requestfailed',lambda r:print('REQUEST_FAILED',browser,r.url,r.failure,flush=True))
   page.on('request',lambda r:external.append(r.url) if not r.url.startswith(('http://127.0.0.1:4173','blob:','data:')) else None)
   page.goto('http://127.0.0.1:4173/',wait_until='domcontentloaded')
   page.wait_for_function('!!window.piperExperiment')
   item['fallback']=page.evaluate("window.piperExperiment.speak('Bonjour.',{forceFallback:true})")
   assert item['fallback']['engine']=='system' and page.evaluate('window.__spoken.length')==1
   print('PIPER_FALLBACK_CONFIRMED',browser,flush=True);save()
   item['download']=page.evaluate("window.piperExperiment.prepare()")
   print('PIPER_DOWNLOAD_RESULT',browser,json.dumps(item['download']),flush=True);save()
   if not item['download']['ok']:continue
   item['first']=page.evaluate("window.piperExperiment.speak('Bonjour. Votre rendez-vous est à midi et demi.',{cold:true})");save()
   if item['first']['engine']!='piper':continue
   item['warm']=page.evaluate("window.piperExperiment.speak('Demain, vous avez un rendez-vous à quinze heures cinq.')");save()
   c.set_offline(True)
   item['offline']=page.evaluate("window.piperExperiment.speak('Aujourd’hui, anniversaire de Lucie.')");save()
   c.set_offline(False)
   # Restart JavaScript with local shell available but block every external request.
   c.route('**/*',lambda r:r.continue_() if r.request.url.startswith('http://127.0.0.1:4173/') else r.abort())
   page.reload(wait_until='domcontentloaded');page.wait_for_function('!!window.piperExperiment')
   item['restart_external_blocked']=page.evaluate("window.piperExperiment.speak('Bonjour. Il est neuf heures.',{cold:true})")
  except Exception as e:
   item['error']=str(e);print('PIPER_TEST_ERROR',browser,str(e),flush=True)
  finally:
   item['external']=sorted(set(external));print('PIPER_BROWSER',json.dumps(item,ensure_ascii=False),flush=True);save();c.close();b.close()
assert all(x.get('first',{}).get('engine')==x.get('warm',{}).get('engine')==x.get('offline',{}).get('engine')==x.get('restart_external_blocked',{}).get('engine')=='piper' and x['warm']['ms']<=3000 and x['offline']['ms']<=3000 for x in out), 'Piper offline/performance not confirmed on both browsers; do not integrate into release'
