from playwright.sync_api import sync_playwright
from datetime import datetime
import os,json
from pathlib import Path
URL=os.environ['JOURNY_TEST_URL']; BROWSER=os.environ.get('JOURNY_BROWSER','chromium')
ROOT=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
 b=getattr(p,BROWSER).launch(headless=True,**({'args':['--no-sandbox']} if BROWSER=='chromium' else {}))
 ctx=b.new_context(viewport={'width':1280,'height':800},timezone_id='Europe/Paris',has_touch=True);page=ctx.new_page();page.clock.set_fixed_time(datetime.fromisoformat('2026-11-30T10:00:00+01:00'))
 page.route('https://api.open-meteo.com/**',lambda r:r.fulfill(json={'current':{'temperature_2m':12.6,'weather_code':2}}))
 page.goto(URL,wait_until='domcontentloaded');page.locator('header.bar').wait_for()
 def click(n):page.get_by_role('button',name=n,exact=True).click()
 def fits():
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1 && document.documentElement.scrollHeight <= innerHeight+1')
  assert page.locator('.nav').evaluate('e=>e.getBoundingClientRect().bottom<=innerHeight+1')
 for width,height in [(1920,1080),(1280,800),(1024,600),(844,390),(390,844)]:
  page.set_viewport_size({'width':width,'height':height});click('Aujourd’hui');fits();assert page.locator('.weather-card').count()==1;assert page.locator('.memory-label,.today .photo,.demo,.footer').count()==0
  page.screenshot(path=str(ROOT/'tests'/f'tablet-{BROWSER}-{width}-home.png'))
  click('Ma semaine');fits();assert page.locator('button.cal-head').count()==7;assert page.locator('.calendar-scroll').evaluate('e=>e.scrollWidth<=e.clientWidth+1&&e.scrollHeight<=e.clientHeight+1')
  page.screenshot(path=str(ROOT/'tests'/f'tablet-{BROWSER}-{width}-week.png'))
 print('PASS '+BROWSER+' cinq formats accueil et semaine sans défilement',flush=True)
 page.set_viewport_size({'width':1280,'height':800});page.locator('button.cal-head').nth(3).click();assert page.locator('.today-head').get_attribute('aria-current')=='date';assert page.locator('.today-head').get_attribute('aria-pressed')=='false'
 slot=page.locator('.cal-lane').nth(5).get_by_role('button',name='Ajouter un créneau samedi 5 décembre à 10:00',exact=True);slot.hover();assert slot.locator('span').evaluate('e=>getComputedStyle(e).opacity')=='1';slot.tap();assert page.locator('#date').input_value()=='2026-12-05';assert page.locator('#time').input_value()=='10:00';page.locator('#title').fill('Visite test');page.locator('#location').fill('Castres — centre');click('Enregistrer');assert page.locator('.cal-event').filter(has_text='Visite test').count()==1
 d=page.evaluate("JSON.parse(localStorage.getItem('journy-beta-v091'))");assert any(e['title']=='Visite test' and e['location']=='Castres — centre' for e in d['events'])
 print('PASS '+BROWSER+' jour actuel distinct, créneau prérempli et lieu persisté',flush=True)
 page.set_viewport_size({'width':390,'height':844});page.locator('button.cal-head').nth(5).tap();detail=page.locator('.day-detail');assert detail.is_visible();detail.get_by_role('button',name='＋ 11h',exact=True).tap();assert page.locator('#date').input_value()=='2026-12-05';assert page.locator('#time').input_value()=='11:00';click('Retour');detail.get_by_role('button',name='Fermer le détail du jour').tap()
 print('PASS '+BROWSER+' sélection tactile portrait et créneau accessible',flush=True)
 click('Aujourd’hui')
 page.evaluate("""()=>{const d=JSON.parse(localStorage.getItem('journy-beta-v091'));d.prefs.automatic=false;for(let i=0;i<5;i++)d.events.push({id:'extra-'+i,title:'Rendez-vous supplémentaire '+i,date:'2026-11-30',time:'21:0'+i,cat:'Autre',author:'Test',duration:30,reminder:false});localStorage.setItem('journy-beta-v091',JSON.stringify(d))}""")
 page.reload(wait_until='domcontentloaded');page.locator('header.bar').wait_for();fits();seen=page.locator('.events').inner_text();page.get_by_role('button',name='Rendez-vous suivants').tap();fits();seen+=page.locator('.events').inner_text();page.get_by_role('button',name='Rendez-vous suivants').tap();fits();seen+=page.locator('.events').inner_text();assert all('Rendez-vous supplémentaire '+str(i) in seen for i in range(5))
 print('PASS '+BROWSER+' pagination des rendez-vous nombreux sans défilement',flush=True)
 # The whole guided form must stay reachable on short landscape and portrait.
 for width,height in [(844,390),(568,320),(390,844)]:
  page.set_viewport_size({'width':width,'height':height});click('Aujourd’hui');click('＋ Ajouter')
  def wizard_fits():
   fits()
   assert page.locator('.wizard').evaluate("e=>e.scrollHeight<=e.clientHeight+1"),(width,height,page.locator('.wizard').evaluate("e=>[e.className,e.scrollHeight,e.clientHeight]"))
   assert page.get_by_role('button',name='Continuer',exact=True).count()==1 or page.get_by_role('button',name='Oui, enregistrer',exact=True).count()==1
  wizard_fits();page.locator('#draftTitle').fill('Test assistant');click('Continuer');wizard_fits();click('Continuer');wizard_fits();click('Continuer');wizard_fits();click('Oui, enregistrer');fits()
 print('PASS '+BROWSER+' assistant quatre étapes sans défilement sur mobile paysage et portrait',flush=True)
 ctx.close();b.close()
