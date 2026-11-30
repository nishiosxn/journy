from playwright.sync_api import sync_playwright
from pathlib import Path
import json
out=[]
with sync_playwright() as p:
 for browser in ['chromium','webkit']:
  b=getattr(p,browser).launch(headless=True)
  c=b.new_context()
  page=c.new_page()
  page.add_init_script("""window.__spoken=[];window.SpeechSynthesisUtterance=function(t){this.text=t};Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{speak(u){window.__spoken.push(u.text)},cancel(){}}})""")
  external=[]
  page.on('request',lambda r:external.append(r.url) if not r.url.startswith(('http://127.0.0.1:4173','blob:','data:')) else None)
  page.goto('http://127.0.0.1:4173/')
  page.wait_for_function('!!window.piperExperiment')
  fallback=page.evaluate("window.piperExperiment.speak('Bonjour.',{forceFallback:true})")
  assert fallback['engine']=='system' and page.evaluate('window.__spoken.length')==1
  first=page.evaluate("window.piperExperiment.speak('Bonjour. Votre rendez-vous est à midi et demi.')")
  warm=page.evaluate("window.piperExperiment.speak('Demain, vous avez un rendez-vous à quinze heures cinq.')")
  c.set_offline(True)
  offline=page.evaluate("window.piperExperiment.speak('Aujourd’hui, anniversaire de Lucie.')")
  out.append(dict(browser=browser,first=first,warm=warm,offline=offline,fallback=fallback,external=sorted(set(external))))
  print('PIPER_BROWSER',json.dumps(out[-1],ensure_ascii=False),flush=True)
  c.close();b.close()
Path('piper-browser-results.json').write_text(json.dumps(out,indent=2,ensure_ascii=False))
assert all(x['first']['engine']==x['warm']['engine']==x['offline']['engine']=='piper' for x in out), 'Piper offline not confirmed on both browsers; do not integrate into release'
