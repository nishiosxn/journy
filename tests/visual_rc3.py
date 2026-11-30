from playwright.sync_api import sync_playwright
from datetime import datetime
from pathlib import Path
import os,json
URL=os.environ['JOURNY_TEST_URL']; BROWSER=os.environ.get('JOURNY_BROWSER','chromium')
ROOT=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
 b=getattr(p,BROWSER).launch(headless=True,**({'args':['--no-sandbox']} if BROWSER=='chromium' else {}))
 ctx=b.new_context(viewport={'width':1280,'height':800},timezone_id='Europe/Paris');page=ctx.new_page();page.clock.set_fixed_time(datetime.fromisoformat('2026-11-30T10:00:00+01:00'))
 page.route('https://api.open-meteo.com/**',lambda r:r.fulfill(json={'current':{'temperature_2m':12.6,'weather_code':2}}))
 page.goto(URL,wait_until='domcontentloaded');page.locator('header.bar').wait_for()
 page.evaluate("""()=>{const d=JSON.parse(localStorage.getItem('journy-beta-v091'));d.prefs.automatic=false;d.prefs.seniorName='Senior fictif';d.messages=[{id:'mtest',text:'Passe une belle journée, on pense à toi !',author:d.members[0].name,authorId:d.members[0].id,date:'2026-11-30'},{id:'mtest2',text:'À bientôt pour une promenade.',author:d.members[1].name,authorId:d.members[1].id,date:'2026-11-30'}];const c=document.createElement('canvas');c.width=1200;c.height=700;const g=c.getContext('2d');const grad=g.createLinearGradient(0,0,0,700);grad.addColorStop(0,'#a8cad3');grad.addColorStop(1,'#eee0ba');g.fillStyle=grad;g.fillRect(0,0,1200,700);g.fillStyle='#ffe9ad';g.beginPath();g.arc(930,145,60,0,Math.PI*2);g.fill();g.fillStyle='#9bb49a';g.beginPath();g.moveTo(0,470);g.lineTo(310,180);g.lineTo(680,500);g.lineTo(910,320);g.lineTo(1200,500);g.lineTo(1200,700);g.lineTo(0,700);g.fill();g.fillStyle='#547d67';g.beginPath();g.moveTo(0,600);g.quadraticCurveTo(400,370,800,575);g.quadraticCurveTo(1000,510,1200,570);g.lineTo(1200,700);g.lineTo(0,700);g.fill();d.photos=[{title:'Paysage de test',names:'',src:c.toDataURL('image/jpeg',.82)}];localStorage.setItem('journy-beta-v091',JSON.stringify(d));}""")
 page.reload(wait_until='domcontentloaded');page.locator('header.bar').wait_for()
 for w,h in [(1920,1080),(1280,800),(1024,600),(390,844),(844,390)]:
  page.set_viewport_size({'width':w,'height':h})
  page.locator('.weather-card').wait_for()
  page.screenshot(path=str(ROOT/'tests'/f'visual-{BROWSER}-{w}-home.png'))
  page.locator('.event').first.click();editor=page.locator('.event-editor')
  page.screenshot(path=str(ROOT/'tests'/f'visual-{BROWSER}-{w}-editor.png'))
  assert editor.evaluate('e=>e.scrollHeight<=e.clientHeight+1'),(BROWSER,w,h,editor.evaluate('e=>[e.scrollHeight,e.clientHeight]'))
  assert page.locator('#time').input_value()=='12:00';assert page.locator('.editor-date-label').inner_text()=='lundi 30 novembre'
  print('VISUAL_METRICS',BROWSER,w,h,editor.evaluate("e=>({height:e.clientHeight,scroll:e.scrollHeight,save:e.querySelector('[type=submit]').getBoundingClientRect().toJSON()})"),flush=True)
  editor.get_by_role('button',name='Calendrier',exact=True).click()
  page.screenshot(path=str(ROOT/'tests'/f'visual-{BROWSER}-{w}-calendar.png'))
  editor.get_by_role('button',name='Retour au rendez-vous',exact=True).click()
  editor.get_by_role('button',name='Retour',exact=True).click()
  if w<650 or h<500:
   page.get_by_role('button',name='Photos',exact=True).click();page.screenshot(path=str(ROOT/'tests'/f'visual-{BROWSER}-{w}-album.png'));page.get_by_role('button',name='Fermer',exact=True).click()
 ctx.close();b.close()
