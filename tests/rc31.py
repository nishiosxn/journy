from playwright.sync_api import sync_playwright
from pathlib import Path
import os
URL=os.environ['JOURNY_TEST_URL']
BROWSER=os.environ.get('JOURNY_BROWSER','chromium')
ROOT=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
 b=getattr(p,BROWSER).launch(headless=True,**({'args':['--no-sandbox']} if BROWSER=='chromium' else {}))
 c=b.new_context(viewport={'width':1280,'height':800},timezone_id='Europe/Paris');page=c.new_page()
 page.goto(URL,wait_until='domcontentloaded');page.locator('header.bar').wait_for()
 def click(name):page.get_by_role('button',name=name,exact=True).click()
 def header():
  return page.locator('header.bar').evaluate("""e=>Array.from(e.querySelectorAll('.brand,.mark,.actions button')).map(x=>{const r=x.getBoundingClientRect();return [r.x,r.y,r.width,r.height]})""")
 for w,h in [(1920,1080),(1280,800),(1024,600),(390,844),(844,390)]:
  page.set_viewport_size({'width':w,'height':h})
  before=header();click('Famille');after=header()
  assert len(before)==len(after) and all(abs(x-y)<=1 for a,z in zip(before,after) for x,y in zip(a,z)),(w,h,before,after)
  page.screenshot(path=str(ROOT/'tests'/f'rc31-{BROWSER}-{w}-family.png'))
  click('Senior');assert header()==before
  page.screenshot(path=str(ROOT/'tests'/f'rc31-{BROWSER}-{w}-senior.png'))
 print('PASS '+BROWSER+' en-tête Senior/Famille stable sur cinq formats',flush=True)
 page.set_viewport_size({'width':1280,'height':800})
 assert page.locator('.album-picture svg').is_visible()
 assert 'Illustration' in page.locator('.album-picture').inner_text()
 assert page.locator('.note-body').is_visible()
 click('Famille');click('Paramètres')
 assert page.get_by_test_id('installed-version').inner_text()=='Journy V1.0 RC3.1'
 assert page.locator('.content > section').first.get_attribute('aria-label')=='Version installée'
 assert page.get_by_role('button',name='Vérifier les mises à jour',exact=True).count()==1
 page.screenshot(path=str(ROOT/'tests'/f'rc31-{BROWSER}-settings.png'))
 page.get_by_label('Afficher les photos').uncheck()
 page.get_by_label('Petits mots de la famille').uncheck()
 click('Senior');assert page.locator('.rotating-album').count()==0 and page.locator('.rotating-note').count()==0
 click('Famille');click('Paramètres')
 page.get_by_label('Afficher les photos').check()
 page.get_by_label('Petits mots de la famille').check()
 click('Senior');assert page.locator('.album-picture svg').is_visible() and page.locator('.note-body').is_visible()
 page.reload(wait_until='domcontentloaded');page.locator('header.bar').wait_for()
 assert page.locator('.album-picture svg').is_visible() and page.locator('.note-body').is_visible()
 print('PASS '+BROWSER+' version en tête des réglages, illustrations existantes, préférences respectées et conservées',flush=True)
 c.close();b.close()
