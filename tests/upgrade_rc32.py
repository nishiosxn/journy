from playwright.sync_api import sync_playwright
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from datetime import datetime
from time import monotonic,sleep
import os,json,struct,zlib
def sample_png():
 def chunk(k,d):return struct.pack('!I',len(d))+k+d+struct.pack('!I',zlib.crc32(k+d)&0xffffffff)
 return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('!2I5B',2,2,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(b'\x00\xff\x00\x00\x00\xff\x00'*2))+chunk(b'IEND',b'')
root=Path(__file__).resolve().parents[1]
channel={'dir':root/'old-dist'}
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(channel['dir']),**kwargs)
 def end_headers(self):self.send_header('Cache-Control','no-store');super().end_headers()
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
thread=Thread(target=server.serve_forever,daemon=True);thread.start()
url=f'http://127.0.0.1:{server.server_address[1]}/'
def wait_eval(page,expr,seconds=30):
 deadline=monotonic()+seconds
 while monotonic()<deadline:
  if page.evaluate(expr):return
  sleep(.05)
 raise AssertionError('Condition not met: '+expr)
READ_DB="""async()=>await new Promise((ok,fail)=>{const r=indexedDB.open('journy-beta-local',1);r.onsuccess=()=>{const db=r.result;const q=db.transaction('snapshots').objectStore('snapshots').get('current');q.onsuccess=()=>{db.close();ok(q.result)};q.onerror=()=>fail(q.error)};r.onerror=()=>fail(r.error)})"""
try:
 with sync_playwright() as p:
  for name in ['chromium','webkit']:
   channel['dir']=root/'old-dist'
   b=getattr(p,name).launch(headless=True,**({'args':['--no-sandbox']} if name=='chromium' else {}))
   ctx=b.new_context(locale='fr-FR',viewport={'width':1280,'height':800},timezone_id='Europe/Paris');page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.clock.set_fixed_time(datetime.fromisoformat('2026-11-30T08:00:00+01:00'))
   page.goto(url,wait_until='domcontentloaded');page.locator('header.bar').wait_for();wait_eval(page,"()=>navigator.serviceWorker.controller!==null")
   assert 'V1.0 RC3.1' in page.title(),page.title()
   def click(s):page.get_by_role('button',name=s,exact=True).click()
   click('Famille');click('Membres');click('Modifier Madeleine');page.get_by_label('Prénom affiché').fill('Senior fictif');click('Enregistrer le prénom');click('Modifier Camille');page.get_by_label('Prénom affiché').fill('Proche fictif');click('Enregistrer le prénom');click('Vue d’ensemble');click('＋ Nouveau rendez-vous');page.locator('#title').fill('Rendez-vous avant mise à jour');page.locator('#time').fill('11:30');click('Enregistrer')
   click('Petits mots');page.locator('textarea').fill('Petit mot avant mise à jour');click('Envoyer le petit mot')
   click('Photos');page.locator('input[name=caption]').fill('Souvenir avant mise à jour');page.locator('input[name=names]').fill('Personne fictive');page.locator('input[name=photo]').set_input_files({'name':'test.png','mimeType':'image/png','buffer':sample_png()});click('Ajouter au carnet');page.locator('.gallery').get_by_text('Souvenir avant mise à jour',exact=False).wait_for()
   click('Paramètres');page.get_by_label('Mode d’affichage').select_option('dark');page.get_by_label('Taille du texte').select_option('1.3')
   wait_eval(page,"async()=>{const d=await ("+READ_DB+")();return d?.prefs.theme==='dark'&&d?.prefs.scale==='1.3'&&d.photos.some(x=>x.title==='Souvenir avant mise à jour')}")
   before=page.evaluate(READ_DB)
   assert any(x.get('src') for x in before['photos']);assert before['prefs']['seniorName']=='Senior fictif';assert all(x.get('id') for x in before['members'])
   assert any(e['title']=='Rendez-vous avant mise à jour' for e in before['events'])
   assert any(m['text']=='Petit mot avant mise à jour' for m in before['messages'])
   page.evaluate("""async()=>await new Promise((ok,fail)=>{const r=indexedDB.open('journy-beta-local',1);r.onsuccess=()=>{const db=r.result;const tx=db.transaction('snapshots','readwrite');tx.objectStore('snapshots').put(123456,'reminder:upgrade-proof');tx.oncomplete=()=>{db.close();ok()};tx.onerror=()=>fail(tx.error)};r.onerror=()=>fail(r.error)})""")
   channel['dir']=root/'new-dist'
   page.evaluate("async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update()}")
   wait_eval(page,"async()=>!!(await navigator.serviceWorker.getRegistration()).waiting")
   button=page.get_by_role('button',name='Mettre à jour',exact=True);button.wait_for(timeout=30000)
   with page.expect_navigation(wait_until='domcontentloaded',timeout=30000):button.click()
   page.locator('header.bar').wait_for();assert 'V1.0 RC3.2' in page.title(),page.title()
   after=page.evaluate("JSON.parse(localStorage.getItem('journy-beta-v091'))")
   for k in ['events','messages','photos','members']:assert after[k]==before[k],k
   for k in ['theme','scale','leadTimes','quietEnabled','voice','seniorName']:assert after['prefs'][k]==before['prefs'][k],k
   wait_eval(page,"async()=>{const d=await ("+READ_DB+")();return d?.prefs.tabletLayoutApplied===true}")
   assert page.evaluate("""async()=>await new Promise((ok,fail)=>{const r=indexedDB.open('journy-beta-local',1);r.onsuccess=()=>{const db=r.result;const q=db.transaction('snapshots').objectStore('snapshots').get('reminder:upgrade-proof');q.onsuccess=()=>{db.close();ok(q.result===123456)};q.onerror=()=>fail(q.error)};r.onerror=()=>fail(r.error)})""")
   click('Famille');click('Calendrier');click('Ajouter un anniversaire')
   page.get_by_label('Prénom ou nom').fill('Lucie fictive');page.get_by_label('Date de naissance').fill('1990-11-30');click('Enregistrer l’anniversaire')
   wait_eval(page,"async()=>{const d=await ("+READ_DB+")();return d?.birthdays?.some(b=>b.name==='Lucie fictive')}")
   created=page.evaluate(READ_DB)['birthdays']
   page.evaluate("localStorage.removeItem('journy-beta-v091')");ctx.set_offline(True)
   page.reload(wait_until='domcontentloaded');page.locator('header.bar').wait_for()
   restored=page.evaluate("JSON.parse(localStorage.getItem('journy-beta-v091'))")
   for k in ['events','messages','photos','members']:assert restored[k]==before[k],k
   assert restored['birthdays']==created
   assert page.evaluate("localStorage.getItem('journy-voice-companion-enabled-v1')!=='on'")
   assert page.locator('iframe[title="Compagnon vocal local"]').count()==0
   assert 'Aujourd’hui, anniversaire de Lucie fictive' in page.locator('.events').inner_text()
   assert not errors,errors
   print('PASS '+name+' actual V1.0 RC3.1 → V1.0 RC3.2 service-worker upgrade; events, messages, photos, members, prefs and reminder ledger conserved; new birthdays persist through offline IndexedDB restore',flush=True)
   ctx.close();b.close()
finally:server.shutdown();server.server_close()
