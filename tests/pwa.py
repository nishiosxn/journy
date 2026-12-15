from playwright.sync_api import sync_playwright, Error as PlaywrightError
from pathlib import Path
from datetime import datetime
import os,json,re
from urllib.parse import urlparse
URL=os.environ['JOURNY_TEST_URL']
# Playwright wait_for_function uses in-page eval and can conflict with strict CSP.
# Direct browser-protocol evaluation preserves CSP in the actual page.
from time import monotonic,sleep
def wait_eval(page,expression,timeout=30000):
 deadline=monotonic()+timeout/1000
 while monotonic()<deadline:
  try:
   if page.evaluate(expression):return
  except PlaywrightError as e:
   if 'Execution context was destroyed' not in str(e) and 'Cannot find context with specified id' not in str(e):raise
  sleep(0.05)
 raise AssertionError('Condition not met: '+expression)
with sync_playwright() as p:
 browser=os.environ.get('JOURNY_BROWSER','chromium')
 b=getattr(p,browser).launch(headless=True,**({'args':['--no-sandbox']} if browser=='chromium' else {}))
 ctx=b.new_context(viewport={'width':1280,'height':800})
 page=ctx.new_page(); errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.clock.set_fixed_time(datetime.fromisoformat('2026-11-30T10:30:00+00:00'));page.goto(URL,wait_until='domcontentloaded');page.locator('header.bar').wait_for()
 wait_eval(page,"()=>navigator.serviceWorker.controller !== null",timeout=30000)
 manifest=page.evaluate("async()=>await (await fetch(document.querySelector('link[rel=manifest]').href)).json()")
 assert manifest['id']=='./?channel=v11-rc1' and manifest['display']=='fullscreen' and manifest['scope']=='./' and manifest['start_url']=='./'
 for icon in manifest['icons']:
  size=page.evaluate("async src=>{const i=new Image();i.src=new URL(src,document.baseURI);await i.decode();return [i.naturalWidth,i.naturalHeight]}",icon['src'])
  assert size==[int(icon['sizes'].split('x')[0])]*2
 apple=page.evaluate("async()=>{const i=new Image();i.src=document.querySelector('link[rel=apple-touch-icon]').href;await i.decode();return [i.naturalWidth,i.naturalHeight]}");assert apple==[180,180]
 print('PASS Manifest, icônes PNG, Apple Touch et contrôle service worker',flush=True)
 # Stable-channel sentinels in this disposable browser, never real family data.
 page.evaluate("""async()=>{localStorage.setItem('journy-v04','stable-sentinel');localStorage.setItem('journy-wake','stable-wake');localStorage.setItem('journy-reminder:test','stable-reminder');localStorage.setItem('journy-weather:test','stable-weather');await new Promise((ok,fail)=>{const r=indexedDB.open('journy-local',1);r.onupgradeneeded=()=>r.result.createObjectStore('snapshots');r.onsuccess=()=>{const db=r.result;const tx=db.transaction('snapshots','readwrite');tx.objectStore('snapshots').put('stable-db','current');tx.oncomplete=()=>{db.close();ok()};tx.onerror=()=>fail(tx.error)};r.onerror=()=>fail(r.error)});const cache=await caches.open('journy-shell-stable-sentinel');await cache.put(new URL('stable-sentinel',location.href),new Response('stable-cache'));}""")
 page.get_by_role('button',name='Famille',exact=True).click();page.get_by_role('button',name='Petits mots',exact=True).click()
 page.locator('textarea').fill('Test hors connexion fictif');page.get_by_role('button',name='Envoyer le petit mot',exact=True).click()
 wait_eval(page,"""async()=>await new Promise((resolve,reject)=>{const r=indexedDB.open('journy-beta-local',1);r.onsuccess=()=>{const db=r.result;const q=db.transaction('snapshots').objectStore('snapshots').get('current');q.onsuccess=()=>{resolve(q.result?.messages.some(m=>m.text==='Test hors connexion fictif'));db.close()};q.onerror=()=>reject(q.error)};r.onerror=()=>reject(r.error)})""")
 page.evaluate("localStorage.removeItem('journy-beta-v091')")
 ctx.set_offline(True);page.reload(wait_until='domcontentloaded');page.locator('header.bar').wait_for()
 assert 'Test hors connexion fictif' in page.locator('.family-note').inner_text()
 page.get_by_role('button',name='Ma semaine',exact=True).click();assert page.locator('button.cal-head').count()==7
 print('PASS Restauration IndexedDB et calendrier après rechargement hors ligne',flush=True)
 page.get_by_role('button',name='Famille',exact=True).click();page.get_by_role('button',name='Paramètres',exact=True).click();page.locator('[data-setting=configuration]').click()
 assert page.get_by_label('Maintenir l’écran allumé en mode senior').is_checked()
 page.get_by_label('Maintenir l’écran allumé en mode senior').uncheck();assert page.evaluate("localStorage.getItem('journy-beta-wake')")=='off'
 print('PASS Préférence maintien écran',flush=True)
 page.get_by_role('button',name='Petits mots',exact=True).click();page.locator('textarea').fill('Ajout hors ligne fictif');page.get_by_role('button',name='Envoyer le petit mot',exact=True).click()
 wait_eval(page,"()=>JSON.parse(localStorage.getItem('journy-beta-v091')).messages.some(m=>m.text==='Ajout hors ligne fictif')")
 page.reload(wait_until='domcontentloaded');page.locator('header.bar').wait_for();assert 'Ajout hors ligne fictif' in page.locator('.family-note').inner_text()
 print('PASS Écriture locale et rechargement hors connexion',flush=True)
 ctx.set_offline(False)
 if urlparse(URL).hostname in ('127.0.0.1','localhost'):
  # Simulate a new build on the isolated preview server; never alter public files.
  sw=Path(__file__).resolve().parents[1]/'dist'/'sw.js';original=sw.read_text()
  try:
   changed=re.sub(r"journy-beta-shell-[0-9a-f]{20}", 'journy-beta-shell-update-test', original,count=1);assert changed!=original
   sw.write_text(changed+chr(10)+'// simulated next build'+chr(10))
   page.evaluate("async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update()}")
   wait_eval(page,"async()=>!!(await navigator.serviceWorker.getRegistration()).waiting",timeout=30000)
   button=page.get_by_role('button',name='Mettre à jour',exact=True);button.wait_for(timeout=15000)
   popup=page.get_by_role('dialog',name='Mise à jour de Journy')
   box=popup.bounding_box();assert box and abs(box['y']+box['height']/2-page.evaluate('innerHeight')/2)<3
   assert page.locator('#pwa-notices').evaluate('(el)=>getComputedStyle(el).backgroundColor')=='rgba(15, 24, 20, 0.66)'
   page.get_by_role('button',name='Plus tard',exact=True).click()
   page.get_by_role('button',name='Mise à jour disponible',exact=True).click()
   button.wait_for()
   # Mark the actual document, not localStorage, so a real navigation is required.
   page.evaluate("window.__oldJournyDocument=true")
   button.click()
   try:
    wait_eval(page,"()=>window.__oldJournyDocument!==true",timeout=30000)
    page.locator('header.bar').wait_for()
    assert 'Ajout hors ligne fictif' in page.locator('.family-note').inner_text()
    wait_eval(page,"async()=>{const r=await navigator.serviceWorker.getRegistration();const keys=await caches.keys();return !!navigator.serviceWorker.controller&&r.active?.state==='activated'&&!r.waiting&&keys.includes('journy-beta-shell-update-test')}")
   except Exception:
    print('PWA_UPDATE_DIAGNOSTIC',page.evaluate("async()=>{const r=await navigator.serviceWorker.getRegistration();return {old:window.__oldJournyDocument===true,active:r?.active?.state,waiting:r?.waiting?.state,installing:r?.installing?.state,controller:navigator.serviceWorker.controller?.state,cache:await caches.keys(),status:document.body.innerText.slice(0,1200)}}"),flush=True)
    raise
   print('PASS Mise à jour du service worker, redémarrage et conservation des données',flush=True)
  finally:sw.write_text(original)
 assert page.evaluate("""async()=>{const pairs={'journy-v04':'stable-sentinel','journy-wake':'stable-wake','journy-reminder:test':'stable-reminder','journy-weather:test':'stable-weather'};if(!Object.entries(pairs).every(([k,v])=>localStorage.getItem(k)===v))return false;const dbValue=await new Promise((ok,fail)=>{const r=indexedDB.open('journy-local',1);r.onsuccess=()=>{const db=r.result;const q=db.transaction('snapshots').objectStore('snapshots').get('current');q.onsuccess=()=>{db.close();ok(q.result)};q.onerror=()=>fail(q.error)};r.onerror=()=>fail(r.error)});const cache=await caches.open('journy-shell-stable-sentinel');const res=await cache.match(new URL('stable-sentinel',location.href));return dbValue==='stable-db'&&!!res&&await res.text()==='stable-cache';}""")
 print('PASS Isolation bêta : données, préférences, rappels, IndexedDB et cache stables intacts',flush=True)
 assert not errors,errors
 ctx.close();b.close()
