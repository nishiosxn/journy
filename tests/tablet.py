from playwright.sync_api import sync_playwright
from datetime import datetime
import os,json
from pathlib import Path
URL=os.environ['JOURNY_TEST_URL']; BROWSER=os.environ.get('JOURNY_BROWSER','chromium')
ROOT=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
 b=getattr(p,BROWSER).launch(headless=True,**({'args':['--no-sandbox']} if BROWSER=='chromium' else {}))
 ctx=b.new_context(viewport={'width':1280,'height':800},timezone_id='Europe/Paris');page=ctx.new_page();page.clock.set_fixed_time(datetime.fromisoformat('2026-11-30T10:00:00+01:00'))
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
 page.locator('.cal-lane').nth(5).get_by_role('button',name='Ajouter un créneau samedi 5 décembre à 10:00',exact=True).click();assert page.locator('#date').input_value()=='2026-12-05';assert page.locator('#time').input_value()=='10:00';page.locator('#title').fill('Visite test');page.locator('#location').fill('Castres — centre');click('Enregistrer');assert page.locator('.cal-event').filter(has_text='Visite test').count()==1
 d=page.evaluate("JSON.parse(localStorage.getItem('journy-beta-v091'))");assert any(e['title']=='Visite test' and e['location']=='Castres — centre' for e in d['events'])
 print('PASS '+BROWSER+' jour actuel distinct, créneau prérempli et lieu persisté',flush=True)
 ctx.close();b.close()
