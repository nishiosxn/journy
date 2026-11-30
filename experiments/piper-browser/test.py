from playwright.sync_api import sync_playwright
from pathlib import Path
import json
out=[]
def save():
 Path('piper-browser-results.json').write_text(json.dumps(out,indent=2,ensure_ascii=False))
with sync_playwright() as p:
 for browser in ['chromium','webkit']:
  item={'browser':browser};out.append(item);save();external=[]
  b=getattr(p,browser).launch(headless=True)
  c=b.new_context(service_workers='allow')
  try:
   page=c.new_page();page.set_default_timeout(12000)
   page.add_init_script("""window.__spoken=[];window.SpeechSynthesisUtterance=function(t){this.text=t};Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{speak(u){window.__spoken.push(u.text)},cancel(){}}})""")
   c.on('request',lambda r:external.append(r.url) if not r.url.startswith(('http://127.0.0.1:4173','blob:','data:')) else None)
   page.on('console',lambda msg:print('CONSOLE',browser,msg.type,msg.text[:1000],flush=True) if msg.type in ['error','warning'] else None)
   page.on('pageerror',lambda e:print('PAGE_ERROR',browser,str(e),flush=True))
   page.goto('http://127.0.0.1:4173/',wait_until='domcontentloaded')
   page.wait_for_function('!!window.piperExperiment')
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
   page.close()
   page=c.new_page();page.goto('http://127.0.0.1:4173/',wait_until='domcontentloaded');page.wait_for_function('!!window.piperExperiment')
   item['restart_offline']=page.evaluate("window.piperExperiment.speak('Bonjour. Il est neuf heures.',{cold:true})")
  except Exception as e:
   item['error']=str(e);print('PIPER_TEST_ERROR',browser,str(e),flush=True)
  finally:
   item['external']=sorted(set(external));print('PIPER_BROWSER',json.dumps(item,ensure_ascii=False),flush=True);save();c.close();b.close()
assert all(x.get('first',{}).get('engine')==x.get('warm',{}).get('engine')==x.get('offline',{}).get('engine')==x.get('restart_offline',{}).get('engine')=='piper' and x['warm']['ms']<=3000 and x['offline']['ms']<=3000 and not x['external'] for x in out), 'Piper offline/performance not confirmed on both browsers; do not integrate into release'
