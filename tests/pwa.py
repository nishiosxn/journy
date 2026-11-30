from playwright.sync_api import sync_playwright
from pathlib import Path
import os,json
URL=os.environ['JOURNY_TEST_URL']
with sync_playwright() as p:
 b=p.chromium.launch(headless=True,args=['--no-sandbox'])
 ctx=b.new_context(viewport={'width':1280,'height':800})
 page=ctx.new_page(); errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(URL,wait_until='domcontentloaded');page.locator('header.bar').wait_for()
 page.wait_for_function("navigator.serviceWorker.controller !== null",timeout=30000)
 manifest=page.evaluate("async()=>await (await fetch(document.querySelector('link[rel=manifest]').href)).json()")
 assert manifest['display']=='standalone' and manifest['scope']=='./' and manifest['start_url']=='./'
 for icon in manifest['icons']:
  size=page.evaluate("async src=>{const i=new Image();i.src=new URL(src,document.baseURI);await i.decode();return [i.naturalWidth,i.naturalHeight]}",icon['src'])
  assert size==[int(icon['sizes'].split('x')[0])]*2
 print('PASS Manifest, icônes PNG et contrôle service worker',flush=True)
 page.get_by_role('button',name='Famille',exact=True).click();page.get_by_role('button',name='Petits mots',exact=True).click()
 page.locator('textarea').fill('Test hors connexion fictif');page.get_by_role('button',name='Envoyer le petit mot',exact=True).click()
 page.wait_for_function("""async()=>await new Promise((resolve,reject)=>{const r=indexedDB.open('journy-local',1);r.onsuccess=()=>{const db=r.result;const q=db.transaction('snapshots').objectStore('snapshots').get('current');q.onsuccess=()=>{resolve(q.result?.messages.some(m=>m.text==='Test hors connexion fictif'));db.close()};q.onerror=()=>reject(q.error)};r.onerror=()=>reject(r.error)})""")
 page.evaluate("localStorage.removeItem('journy-v04')")
 ctx.set_offline(True);page.reload(wait_until='domcontentloaded');page.locator('header.bar').wait_for()
 assert 'Test hors connexion fictif' in page.locator('.family-note').inner_text()
 page.get_by_role('button',name='Ma semaine',exact=True).click();assert page.locator('button.cal-head').count()==7
 print('PASS Restauration IndexedDB et calendrier après rechargement hors ligne',flush=True)
 page.get_by_role('button',name='Famille',exact=True).click();page.get_by_role('button',name='Paramètres',exact=True).click()
 assert page.get_by_label('Maintenir l’écran allumé en mode senior').is_checked()
 page.get_by_label('Maintenir l’écran allumé en mode senior').uncheck();assert page.evaluate("localStorage.getItem('journy-wake')")=='off'
 print('PASS Préférence maintien écran',flush=True)
 ctx.set_offline(False);assert not errors,errors
 ctx.close();b.close()
