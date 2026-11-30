from playwright.sync_api import sync_playwright
from datetime import datetime
import os,json
URL=os.environ['JOURNY_TEST_URL']
with sync_playwright() as p:
 b=p.chromium.launch(headless=True,args=['--no-sandbox'])
 ctx=b.new_context(viewport={'width':1280,'height':800},service_workers='block',accept_downloads=True)
 page=ctx.new_page();page.clock.set_fixed_time(datetime.fromisoformat('2026-11-30T10:30:00+00:00'));errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
 page.route('https://geocoding-api.open-meteo.com/**',lambda r:r.fulfill(json={'results':[{'name':'Toulouse','country':'France','latitude':43.6,'longitude':1.44}]}))
 page.route('https://api.open-meteo.com/**',lambda r:r.fulfill(json={'current':{'temperature_2m':12.6,'weather_code':2}}))
 page.goto(URL,wait_until='domcontentloaded');page.locator('header.bar').wait_for()
 def click(n):page.get_by_role('button',name=n,exact=True).click()
 def saved():return page.evaluate("JSON.parse(localStorage.getItem('journy-beta-v091'))")
 click('Famille');click('Paramètres');page.get_by_label('Rechercher une ville').fill('Toulouse');click('Rechercher');click('Toulouse, France');click('Senior');page.locator('.weather').get_by_text('13 °C').wait_for();assert 'Open-Meteo' not in page.locator('.weather').inner_text();assert page.locator('.weather-asset').evaluate('e=>e.complete&&e.naturalWidth>0');assert page.locator('.weather-asset').get_attribute('src').endswith('/weather/partly-cloudy-day.svg')
 page.route('https://api.open-meteo.com/**',lambda r:r.abort());page.reload(wait_until='domcontentloaded');page.locator('.weather').get_by_text('13 °C').wait_for()
 print('PASS Météo, choix de ville, attribution et cache (API simulée)',flush=True)
 click('Famille');click('Paramètres')
 with page.expect_download() as info:click('Exporter mes données')
 download=info.value;raw=download.path().read_text();data=json.loads(raw);assert data['format']=='journy-local' and data['data']['events'];assert any(e.get('location')=='Cabinet dentaire' for e in data['data']['events']);original=saved()
 page.get_by_label('Restaurer une sauvegarde').set_input_files({'name':'invalid.json','mimeType':'application/json','buffer':b'{"bad":true}'})
 page.get_by_text('Import refusé',exact=False).wait_for();assert saved()==original
 data['data']['messages'].append({'id':'test-backup','text':'Sauvegarde fictive','author':'Test','date':'2026-11-30'})
 page.get_by_label('Restaurer une sauvegarde').set_input_files({'name':'valid.json','mimeType':'application/json','buffer':json.dumps(data).encode()})
 page.get_by_text('Sauvegarde restaurée.',exact=True).wait_for();assert any(e.get('location')=='Cabinet dentaire' for e in saved()['events']);click('Senior');assert 'Sauvegarde fictive' in page.locator('.family-note').inner_text()
 print('PASS Export JSON, refus fichier invalide et restauration confirmée',flush=True)
 click('Famille');click('Paramètres');click('Activer le mode mural');assert page.locator('.wall-mode').count()==1;assert page.locator('.nav').count()==0;page.reload(wait_until='domcontentloaded');page.get_by_role('button',name='Quitter le mode mural').wait_for();click('Quitter le mode mural');assert page.locator('.nav').count()==1
 print('PASS Mode mural persistant et sortie accessible',flush=True)
 click('Ma semaine');assert page.locator('.nav button[aria-current=page]').inner_text()=='Ma semaine';assert page.locator('.nav button').evaluate_all("els=>els.every(e=>e.getBoundingClientRect().height>=44)")
 click('Famille');click('Petits mots');page.locator('textarea').fill('Message JSX');click('Envoyer le petit mot');assert saved()['messages'][-1]['text']=='Message JSX'
 print('PASS Navigation accessible, commandes tactiles et messages JSX',flush=True)
 assert not errors,errors
 ctx.close();b.close()
