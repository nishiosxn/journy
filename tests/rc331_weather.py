from playwright.sync_api import sync_playwright
from pathlib import Path
import os,json
from time import sleep,monotonic
URL=os.environ['JOURNY_TEST_URL']; BROWSER=os.environ.get('JOURNY_BROWSER','chromium')
ROOT=Path(__file__).resolve().parents[1]
def wait(page,expression,timeout=10000):
 end=monotonic()+timeout/1000
 while monotonic()<end:
  if page.evaluate(expression):return
  sleep(.05)
 raise AssertionError(expression)
with sync_playwright() as p:
 b=getattr(p,BROWSER).launch();ctx=b.new_context(viewport={'width':1280,'height':800},service_workers='block');page=ctx.new_page()
 page.route('https://geocoding-api.open-meteo.com/**',lambda r:r.fulfill(json={'results':[{'name':'Castres','country':'France','latitude':43.6,'longitude':2.24}]}))
 weather={'temperature_2m':12.6,'weather_code':2,'is_day':1}
 page.route('https://api.open-meteo.com/**',lambda r:r.fulfill(json={'current':weather}))
 page.goto(URL);page.locator('header.bar').wait_for()
 def click(n):page.get_by_role('button',name=n,exact=True).click()
 click('Famille');click('Paramètres');page.get_by_label('Rechercher une ville').fill('Castres');click('Rechercher');click('Castres, France');click('Senior')
 card=page.locator('.weather-card')
 card.get_by_text('13 °C').wait_for()
 assert 'Open-Meteo' not in card.inner_text()
 assert card.locator('.weather-city').inner_text()=='Castres'
 wait(page,"()=>document.querySelector('.weather-asset')?.complete&&document.querySelector('.weather-asset')?.naturalWidth>0")
 assert card.locator('img').get_attribute('src').endswith('/weather/partly-cloudy-day.svg')
 for w,h in [(1920,1080),(1280,800),(1024,600),(390,844),(844,390)]:
  page.set_viewport_size({'width':w,'height':h})
  metrics=card.evaluate("""e=>{const r=e.getBoundingClientRect(),copy=e.querySelector('.weather-copy'),c=copy.getBoundingClientRect(),img=e.querySelector('img'),i=img.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(copy.querySelector('strong'));const t=range.getBoundingClientRect();return {w:r.width,h:r.height,city:parseFloat(getComputedStyle(copy.querySelector('.weather-city')).fontSize),temp:parseFloat(getComputedStyle(copy.querySelector('strong')).fontSize),fit:c.left>=r.left-1&&c.right<=r.right+1&&c.top>=r.top-1&&c.bottom<=r.bottom+1&&i.left>=r.left-1&&i.right<=r.right+1&&i.bottom<=r.bottom+1&&t.right<=i.left+1&&r.bottom<=innerHeight+1}}""")
  page.screenshot(path=str(ROOT/'tests'/f'rc331-{BROWSER}-{w}x{h}.png'))
  print('WEATHER_GEOMETRY',BROWSER,w,h,json.dumps(metrics),flush=True)
  assert metrics['fit'] and metrics['city']>=18 and metrics['temp']>=32,metrics
 print('PASS',BROWSER,'weather card readable on five formats, local image and no provider label',flush=True)
 page.set_viewport_size({'width':1280,'height':800})
 for code,day,icon in [(0,0,'clear-night'),(0,1,'clear-day'),(3,1,'overcast'),(45,1,'fog'),(61,1,'rain'),(71,1,'snow'),(95,1,'thunderstorms')]:
  weather.update(weather_code=code,is_day=day)
  page.evaluate("()=>Object.keys(localStorage).filter(k=>k.startsWith('journy-beta-weather:')).forEach(k=>localStorage.removeItem(k))")
  page.reload();page.locator('header.bar').wait_for()
  if not page.locator('.weather-card').count():click('Senior')
  wait(page,"()=>document.querySelector('.weather-asset')?.src.endsWith('/weather/"+icon+".svg')&&document.querySelector('.weather-asset')?.complete&&document.querySelector('.weather-asset')?.naturalWidth>0")
 print('PASS',BROWSER,'real WMO state and day/night asset mapping',flush=True)
 click('Famille');click('Paramètres');page.get_by_text('Sources et crédits météo',exact=True).click()
 assert page.get_by_role('link',name='Open-Meteo',exact=True).is_visible()
 assert page.get_by_role('link',name='CC BY 4.0',exact=True).is_visible()
 print('PASS',BROWSER,'accessible provider attribution moved to settings',flush=True)
 ctx.close();b.close()
