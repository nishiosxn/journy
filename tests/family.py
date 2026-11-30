from playwright.sync_api import sync_playwright
from datetime import datetime
import os,json
from pathlib import Path
URL=os.environ['JOURNY_TEST_URL']; BROWSER=os.environ.get('JOURNY_BROWSER','chromium')
ROOT=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
 b=getattr(p,BROWSER).launch(headless=True,**({'args':['--no-sandbox']} if BROWSER=='chromium' else {}))
 ctx=b.new_context(viewport={'width':1280,'height':800},timezone_id='Europe/Paris');page=ctx.new_page();page.clock.set_fixed_time(datetime.fromisoformat('2026-11-30T08:00:00+01:00'));errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(URL,wait_until='domcontentloaded');page.locator('header.bar').wait_for()
 def click(n):page.get_by_role('button',name=n,exact=True).click()
 def fits():
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1 && document.documentElement.scrollHeight <= innerHeight+1')
  assert page.locator('.content').evaluate('e=>e.scrollHeight<=e.clientHeight+1&&e.scrollWidth<=e.clientWidth+1'),page.locator('.content').evaluate('e=>[document.querySelector(".shell").className,innerWidth,innerHeight,e.scrollHeight,e.clientHeight,e.scrollWidth,e.clientWidth]')
 click('Famille')
 for width,height in [(1920,1080),(1280,800),(1024,600),(844,390),(390,844)]:
  page.set_viewport_size({'width':width,'height':height})
  for name in ['Vue d’ensemble','Calendrier','Rappels','Photos','Petits mots','Membres']:
   click(name);fits()
   if width in (1280,390,844):page.screenshot(path=str(ROOT/'tests'/f'family-{BROWSER}-{width}-{name.replace(" ","-")}.png'))
 print('PASS '+BROWSER+' six vues famille sur cinq formats sans défilement',flush=True)
 page.set_viewport_size({'width':390,'height':844});click('Petits mots')
 for i in range(5):
  click('Écrire');page.locator('textarea').fill('Message test '+str(i));click('Envoyer le petit mot')
 click('Messages (6)');fits();seen=page.locator('.family-list').inner_text()
 for i in range(2):page.get_by_role('button',name='Messages suivants').click();fits();seen+=page.locator('.family-list').inner_text()
 assert all('Message test '+str(i) in seen for i in range(5))
 print('PASS '+BROWSER+' pagination messages et formulaires sur mobile',flush=True)
 click('Photos');click('Ajouter');page.locator('input[name=caption]').fill('Souvenir test famille');click('Ajouter au carnet');page.locator('.gallery').get_by_text('Souvenir test famille').wait_for();fits();assert page.locator('.gallery').is_visible()
 click('Membres');click('＋ Ajouter un proche');page.get_by_label('Prénom du proche').fill('Nouveau proche');click('Ajouter');fits();page.get_by_role('button',name='Changer le rôle',exact=True).last.click();assert 'Lecteur' in page.locator('.family-list').inner_text()
 print('PASS '+BROWSER+' carnet photo et membres paginés',flush=True)
 assert not errors,errors;ctx.close();b.close()
