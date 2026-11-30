"""Independent actual origin outage; no offline emulation, no reconnect, no mocks."""
from playwright.sync_api import sync_playwright, Error
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from pathlib import Path
from threading import Thread
from time import monotonic,sleep
from datetime import datetime
import socket,os
ROOT=Path(__file__).resolve().parents[1]
BROWSER=os.environ.get('JOURNY_BROWSER','chromium')
class Handler(SimpleHTTPRequestHandler):
 def end_headers(self):
  self.send_header('Cache-Control','no-store')
  super().end_headers()
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(ROOT/'dist')))
port=server.server_address[1];url=f'http://127.0.0.1:{port}/'
thread=Thread(target=server.serve_forever,daemon=True);thread.start()
def wait_eval(page,expr,seconds=15):
 deadline=monotonic()+seconds
 while monotonic()<deadline:
  if page.evaluate(expr):return
  sleep(.05)
 raise AssertionError('Condition not met: '+expr)
def port_closed():
 with socket.socket() as s:
  s.settimeout(.5);return s.connect_ex(('127.0.0.1',port))!=0
try:
 with sync_playwright() as p:
  b=getattr(p,BROWSER).launch(headless=True,**({'args':['--no-sandbox']} if BROWSER=='chromium' else {}))
  ctx=b.new_context(viewport={'width':1280,'height':800},timezone_id='Europe/Paris');page=ctx.new_page()
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.clock.install(time=datetime.fromisoformat('2026-11-30T08:00:00+01:00'))
  page.add_init_script("""window.SpeechSynthesisUtterance=function(text){this.text=text};Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{speak(u){u.onend?.()},cancel(){}}});""")
  page.goto(url,wait_until='domcontentloaded');page.locator('header.bar').wait_for()
  wait_eval(page,"()=>navigator.serviceWorker.controller!==null")
  page.evaluate("""()=>{const d=JSON.parse(localStorage.getItem('journy-beta-v091'));d.events=[{id:'actual-cut',title:'Rendez-vous réseau coupé',date:'2026-11-30',time:'10:00',cat:'Famille',author:'Test',duration:60,reminder:true}];d.prefs.automatic=true;d.prefs.leadTimes=[60,15];localStorage.setItem('journy-beta-v091',JSON.stringify(d));}""")
  page.reload(wait_until='domcontentloaded');page.locator('header.bar').wait_for()
  assert 'Rendez-vous réseau coupé' in page.locator('.events').inner_text()
  assert not port_closed()
  # Stop the real HTTP listener. Do not reconnect until after all assertions.
  server.shutdown();server.server_close();thread.join(timeout=3);assert port_closed()
  fresh=b.new_context(service_workers='block');q=fresh.new_page()
  try:q.goto(url,timeout=5000)
  except Error:pass
  else:raise AssertionError('Negative control unexpectedly loaded')
  fresh.close()
  print('PASS '+BROWSER+' serveur réellement arrêté, témoin sans service worker inaccessible',flush=True)
  page.clock.set_system_time(datetime.fromisoformat('2026-11-30T09:00:00+01:00'));page.clock.run_for(1100)
  dialog=page.get_by_role('dialog',name='Rappel de rendez-vous');dialog.wait_for();assert 'Rendez-vous réseau coupé' in dialog.inner_text();page.get_by_role('button',name='J’ai bien compris',exact=True).click()
  r=page.reload(wait_until='domcontentloaded');assert r and r.status==200;page.locator('header.bar').wait_for();assert port_closed();assert page.evaluate('navigator.serviceWorker.controller!==null');page.clock.run_for(2100);assert dialog.count()==0
  page.clock.set_system_time(datetime.fromisoformat('2026-11-30T09:45:00+01:00'));page.clock.run_for(1100);dialog.wait_for();page.get_by_role('button',name='J’ai bien compris',exact=True).click()
  print('PASS '+BROWSER+' rechargement hors serveur, deux rappels et aucun doublon',flush=True)
  page.get_by_role('button',name='Famille',exact=True).click();page.get_by_role('button',name='Petits mots',exact=True).click();page.locator('textarea').fill('Écriture sans serveur');page.get_by_role('button',name='Envoyer le petit mot',exact=True).click()
  wait_eval(page,"()=>JSON.parse(localStorage.getItem('journy-beta-v091')).messages.some(m=>m.text==='Écriture sans serveur')")
  # Wait for the durable IndexedDB write as well.
  wait_eval(page,"""async()=>await new Promise((ok,fail)=>{const r=indexedDB.open('journy-beta-local',1);r.onsuccess=()=>{const db=r.result;const q=db.transaction('snapshots').objectStore('snapshots').get('current');q.onsuccess=()=>{db.close();ok(q.result?.messages.some(m=>m.text==='Écriture sans serveur'))};q.onerror=()=>fail(q.error)};r.onerror=()=>fail(r.error)})""")
  page.evaluate("localStorage.removeItem('journy-beta-v091')")
  r=page.reload(wait_until='domcontentloaded');assert r and r.status==200;page.locator('header.bar').wait_for();assert port_closed();assert 'Écriture sans serveur' in page.locator('.family-note').inner_text();assert 'Rendez-vous réseau coupé' in page.locator('.events').inner_text()
  print('PASS '+BROWSER+' restauration IndexedDB et écriture sans serveur jusqu’à la fin',flush=True)
  assert not errors,errors
  ctx.close();b.close()
finally:
 if thread.is_alive():server.shutdown();server.server_close()
