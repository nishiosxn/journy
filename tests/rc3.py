from playwright.sync_api import sync_playwright
from datetime import datetime
from pathlib import Path
import os,json,zlib,struct,random
URL=os.environ['JOURNY_TEST_URL']; BROWSER=os.environ.get('JOURNY_BROWSER','chromium')
ROOT=Path(__file__).resolve().parents[1]
def png(seed):
 w=h=1200;r=random.Random(seed)
 def chunk(k,d):return struct.pack('!I',len(d))+k+d+struct.pack('!I',zlib.crc32(k+d)&0xffffffff)
 raw=b''.join(b'\x00'+r.randbytes(w*3) for y in range(h))
 return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('!2I5B',w,h,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(raw,1))+chunk(b'IEND',b'')
READ_DB="""async()=>await new Promise((ok,fail)=>{const r=indexedDB.open('journy-beta-local',1);r.onsuccess=()=>{const db=r.result;const q=db.transaction('snapshots').objectStore('snapshots').get('current');q.onsuccess=()=>{db.close();ok(q.result)};q.onerror=()=>fail(q.error)};r.onerror=()=>fail(r.error)})"""
with sync_playwright() as p:
 b=getattr(p,BROWSER).launch(headless=True,**({'args':['--no-sandbox']} if BROWSER=='chromium' else {}))
 ctx=b.new_context(viewport={'width':1280,'height':800},timezone_id='Europe/Paris',accept_downloads=True);page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.clock.install(time=datetime.fromisoformat('2026-11-30T08:00:00+01:00'))
 page.add_init_script("""window.__spoken=[];window.SpeechSynthesisUtterance=function(text){this.text=text};Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{getVoices(){return [{voiceURI:'test-fr',lang:'fr-FR',name:'Voix française test',localService:true}]},speak(u){window.__spoken.push({text:u.text,voice:u.voice?.voiceURI});u.onend?.()},cancel(){}}})""")
 page.goto(URL,wait_until='domcontentloaded');page.locator('header.bar').wait_for()
 def click(n):page.get_by_role('button',name=n,exact=True).click(timeout=10000)
 def saved():return page.evaluate(READ_DB)
 click('Famille');click('Paramètres');page.get_by_label('Rappels automatiques en mode senior').uncheck();page.get_by_label('Voix',exact=True).select_option('test-fr')
 click('Petits mots')
 for i in range(4):
  if i and page.get_by_role('button',name='Écrire',exact=True).is_visible():click('Écrire')
  page.locator('textarea').fill('Message rotation '+str(i));click('Envoyer le petit mot')
 click('Photos');page.locator('input[name=photo]').set_input_files([{'name':'Image-'+str(i)+'.png','mimeType':'image/png','buffer':png(i)} for i in range(3)]);click('Ajouter au carnet');page.get_by_text('3 souvenirs ajoutés.',exact=True).wait_for(timeout=45000)
 data=saved();assert len([x for x in data['photos'] if x.get('src')])==3
 assert page.evaluate("localStorage.getItem('journy-beta-v091').startsWith('@journy-indexeddb')")
 click('Senior');note=page.locator('.note-body');album=page.locator('.album-picture');start=note.inner_text();first=album.locator('img').get_attribute('src')
 page.clock.run_for(31000);assert note.inner_text()!=start;assert album.locator('img').get_attribute('src')==first
 page.clock.run_for(30000);assert album.locator('img').get_attribute('src')!=first
 assert page.locator('.rotating-note button,.rotating-album button').count()==0
 assert album.locator('span').count()==0
 seen=set()
 for _ in range(5):seen.add(note.inner_text());page.clock.run_for(30000)
 assert len(seen)==5
 print('PASS '+BROWSER+' import multiple, 5 messages en boucle, albums 60 s sans boutons',flush=True)
 click('Écouter ma journée');spoken=page.evaluate('window.__spoken.at(-1)');assert 'midi' in spoken['text'] and 'zéro zéro' not in spoken['text'] and spoken['voice']=='test-fr'
 print('PASS '+BROWSER+' synthèse simulée : voix locale sélectionnée et midi sans zéro',flush=True)
 for width,height in [(1280,800),(1024,600),(390,844),(844,390)]:
  page.set_viewport_size({'width':width,'height':height});assert page.evaluate('document.documentElement.scrollHeight<=innerHeight+1');assert page.locator('.weather-card').is_visible();assert page.locator('.nav').evaluate('e=>e.getBoundingClientRect().bottom<=innerHeight+1')
  page.screenshot(path=str(ROOT/'tests'/f'rc3-{BROWSER}-{width}-home.png'))
  page.locator('.event').first.click();editor=page.locator('.event-editor');assert editor.is_visible();assert page.get_by_role('button',name='Enregistrer',exact=True).is_visible()
  page.screenshot(path=str(ROOT/'tests'/f'rc3-{BROWSER}-{width}-editor.png'))
  editor.get_by_role('button',name='Calendrier',exact=True).click();page.locator('.editor-days').get_by_role('button',name='mardi 1 décembre',exact=True).click();assert page.locator('#date').input_value()=='2026-12-01'
  click('Ajouter 15 minutes');assert page.locator('#time').input_value()=='12:15'
  if width<650 or height<480:click('Durée et lieu ›')
  editor.get_by_role('button',name='1 h 30',exact=True).click();page.locator('#location').fill('Lieu fictif')
  click('Retour')
 print('PASS '+BROWSER+' quatre formats, calendrier, heure, durée et lieu',flush=True)
 page.set_viewport_size({'width':1280,'height':800});click('Famille');click('Membres');page.once('dialog',lambda d:d.accept());page.get_by_role('button',name='Retirer',exact=True).first.click();page.wait_for_function("async()=>{const d=await ("+READ_DB+")();return d.members.length===1}");assert len(saved()['members'])==1
 print('PASS '+BROWSER+' retrait du premier proche',flush=True)
 # Large valid backup, using generated images only. No user data.
 click('Paramètres');data=saved();photo=next(x for x in data['photos'] if x.get('src'));data['photos']=[dict(photo,title='Image fictive '+str(i)) for i in range(32)]
 while len(json.dumps(data))<26_000_000:data['photos'].append(dict(photo,title='Image fictive '+str(len(data['photos']))))
 raw=json.dumps({'format':'journy-local','schema':1,'data':data}).encode()
 assert len(raw)>25_000_000
 page.once('dialog',lambda d:d.accept());page.get_by_label('Restaurer une sauvegarde').set_input_files({'name':'album-test.json','mimeType':'application/json','buffer':raw});page.get_by_text('Sauvegarde restaurée.',exact=True).wait_for(timeout=45000)
 with page.expect_download() as dl:click('Exporter mes données')
 assert os.path.getsize(dl.value.path())>25_000_000
 page.wait_for_function('()=>!!navigator.serviceWorker.controller')
 ctx.set_offline(True);page.reload(wait_until='domcontentloaded');page.locator('header.bar').wait_for();assert len(saved()['photos'])==len(data['photos'])
 assert saved()['prefs']['messageInterval']==30 and saved()['prefs']['photoInterval']==60
 assert not errors,errors
 print('PASS '+BROWSER+' sauvegarde >25 Mo, import, export et restauration IndexedDB hors ligne',flush=True)
 ctx.close();b.close()
