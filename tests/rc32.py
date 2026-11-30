from playwright.sync_api import sync_playwright
from datetime import datetime
from pathlib import Path
import os,json
URL=os.environ['JOURNY_TEST_URL']; BROWSER=os.environ.get('JOURNY_BROWSER','chromium')
ROOT=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
 b=getattr(p,BROWSER).launch(headless=True,**({'args':['--no-sandbox']} if BROWSER=='chromium' else {}))
 c=b.new_context(viewport={'width':1280,'height':800},timezone_id='Europe/Paris',accept_downloads=True);page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.clock.install(time=datetime.fromisoformat('2026-11-30T08:00:00+01:00'))
 page.goto(URL,wait_until='domcontentloaded');page.locator('header.bar').wait_for()
 def click(n):page.get_by_role('button',name=n,exact=True).click()
 def saved():return page.evaluate("JSON.parse(localStorage.getItem('journy-beta-v091'))")
 click('Famille');click('Paramètres');page.get_by_label('Rappels automatiques en mode senior').uncheck()
 click('Calendrier');click('Ajouter un anniversaire')
 page.get_by_label('Prénom ou nom').fill('Lucie fictive');page.get_by_label('Date de naissance').fill('1990-11-30');click('Enregistrer l’anniversaire')
 page.get_by_text('Anniversaire de Lucie fictive',exact=False).first.wait_for()
 click('Senior');assert 'Aujourd’hui, anniversaire de Lucie fictive' in page.locator('.events').first.locator('button').first.inner_text()
 click('Ma semaine');click('Ajouter un anniversaire');page.get_by_label('Prénom ou nom').fill('Alex fictif');page.get_by_label('Date de naissance').fill('2000-12-01');click('Enregistrer l’anniversaire')
 click('Aujourd’hui');assert 'Demain, anniversaire de Alex fictif' in page.locator('.events').inner_text()
 assert len(saved()['birthdays'])==2
 assert page.locator('.rotating-album button,.rotating-note button,.album-picture span').count()==0
 assert page.get_by_role('button',name='Écouter ma journée').is_visible()
 for w,h in [(1920,1080),(1280,800),(1024,600),(390,844),(844,390)]:
  page.set_viewport_size({'width':w,'height':h});assert page.locator('.weather-card').is_visible();assert page.locator('.nav').evaluate('e=>e.getBoundingClientRect().bottom<=innerHeight+1')
  assert page.locator('.birthday-card').count()==2
  # Bounding-box checks prevent false positives from merely existing but clipped DOM nodes.
  metrics=page.evaluate("""()=>{const q=s=>document.querySelector(s),rect=e=>e.getBoundingClientRect(),box=e=>({x:rect(e).x,y:rect(e).y,w:rect(e).width,h:rect(e).height,b:rect(e).bottom,r:rect(e).right}),fits=(e,p)=>{const a=rect(e),b=rect(p);return a.top>=b.top-1&&a.bottom<=b.bottom+1&&a.left>=b.left-1&&a.right<=b.right+1};const audio=q('.audio-day'),weather=q('.weather-card'),list=q('.day-list');return {audio:box(audio),label:fits(audio.querySelector('span'),audio),weather:fits(q('.weather-copy'),weather),all:[...q('.events').children].every(e=>fits(e,list)),list:box(list),rows:[...q('.events').children].map(box),overflow:list.scrollHeight-list.clientHeight}}""")
  print('HOME_GEOMETRY '+BROWSER+' '+str(w)+'x'+str(h)+' '+json.dumps(metrics),flush=True)
  page.screenshot(path=str(ROOT/'tests'/f'rc32-{BROWSER}-{w}-home.png'))
  assert metrics['audio']['w']>=110 and metrics['label'] and metrics['weather'],metrics
  assert metrics['all'],metrics
  assert page.evaluate("""()=>[...document.querySelectorAll('.rc32-today .event')].every(e=>{const time=e.querySelector('.time'),title=e.querySelector('.ename'),r=document.createRange();r.selectNodeContents(time);const a=r.getBoundingClientRect(),b=title.getBoundingClientRect();return a.right<=b.left-1&&a.left>=e.getBoundingClientRect().left&&a.bottom<=e.getBoundingClientRect().bottom+1})"""), 'Time glyphs overlap appointment title'
 print('PASS '+BROWSER+' anniversaires depuis les deux calendriers, priorité du jour, veille, album et carte sans boutons',flush=True)
 page.set_viewport_size({'width':1280,'height':800});page.reload(wait_until='domcontentloaded');page.locator('header.bar').wait_for();assert len(saved()['birthdays'])==2
 click('Famille');click('Paramètres')
 with page.expect_download() as dl:click('Exporter mes données')
 raw=Path(dl.value.path()).read_bytes();assert len(json.loads(raw)['data']['birthdays'])==2
 page.once('dialog',lambda d:d.accept());page.get_by_label('Restaurer une sauvegarde').set_input_files({'name':'test.json','mimeType':'application/json','buffer':raw});page.get_by_text('Sauvegarde restaurée.',exact=True).wait_for()
 assert len(saved()['birthdays'])==2
 print('PASS '+BROWSER+' anniversaires persistants et sauvegarde compatible',flush=True)
 click('Calendrier');page.get_by_role('button',name='Ajouter un anniversaire').click();page.screenshot(path=str(ROOT/'tests'/f'rc32-{BROWSER}-birthday.png'));click('Retour')
 click('Paramètres');page.get_by_label('Rappels automatiques en mode senior').check();click('Senior')
 page.get_by_role('dialog',name='Rappel de rendez-vous').wait_for(timeout=10000);assert 'anniversaire de Lucie fictive' in page.get_by_role('dialog').inner_text();click('J’ai bien compris')
 page.get_by_role('dialog',name='Rappel de rendez-vous').wait_for(timeout=10000);assert 'anniversaire de Alex fictif' in page.get_by_role('dialog').inner_text();click('J’ai bien compris')
 page.clock.run_for(60000);assert page.get_by_role('dialog').count()==0
 print('PASS '+BROWSER+' rappels J-1/J, déduplication persistante',flush=True)
 assert not errors,errors;c.close();b.close()
