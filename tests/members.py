from playwright.sync_api import sync_playwright
from datetime import datetime
import os,json
URL=os.environ['JOURNY_TEST_URL']; BROWSER=os.environ.get('JOURNY_BROWSER','chromium')
with sync_playwright() as p:
 b=getattr(p,BROWSER).launch(headless=True,**({'args':['--no-sandbox']} if BROWSER=='chromium' else {}))
 ctx=b.new_context(viewport={'width':1280,'height':800},timezone_id='Europe/Paris',accept_downloads=True);page=ctx.new_page();page.clock.set_fixed_time(datetime.fromisoformat('2026-11-30T08:00:00+01:00'));errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(URL,wait_until='domcontentloaded');page.locator('header.bar').wait_for()
 def click(n):page.get_by_role('button',name=n,exact=True).click()
 def saved():return page.evaluate("JSON.parse(localStorage.getItem('journy-beta-v091'))")
 click('Famille');click('Paramètres');section=page.locator('.member-settings');assert section.locator('.frow').first.inner_text().startswith('Madeleine')
 click('Modifier Madeleine');page.get_by_label('Prénom affiché').fill('Senior Test');click('Enregistrer le prénom')
 click('Modifier Camille');page.get_by_label('Prénom affiché').fill('Proche Test');click('Enregistrer le prénom')
 assert saved()['messages'][0]['author']=='Proche Test';assert saved()['events'][0]['author']=='Proche Test';assert saved()['events'][0]['location']=='Chez Senior Test'
 click('＋ Ajouter un proche');page.get_by_label('Prénom du proche').fill('Nouveau Test');click('Ajouter')
 click('Petits mots');page.locator('select[name=author]').select_option(label='Nouveau Test');page.locator('textarea').fill('Un petit mot fictif');click('Envoyer le petit mot')
 click('Membres');click('Modifier Nouveau Test');page.get_by_label('Prénom affiché').fill('Renommé Test');click('Enregistrer le prénom')
 click('Vue d’ensemble');assert 'Agenda de Senior Test' in page.locator('h1').inner_text()
 click('Senior');assert 'Senior Test' in page.locator('.daily-heading h1').inner_text();assert 'Renommé Test' in page.locator('.family-note').inner_text()
 page.reload(wait_until='domcontentloaded');page.locator('header.bar').wait_for();assert 'Senior Test' in page.locator('.daily-heading h1').inner_text();assert 'Renommé Test' in page.locator('.family-note').inner_text()
 print('PASS '+BROWSER+' senior et proches renommés partout, anciens auteurs et lieu lié conservés',flush=True)
 click('Famille');click('Paramètres')
 with page.expect_download() as dl:click('Exporter mes données')
 data=json.loads(open(dl.value.path(),encoding='utf-8').read());assert data['data']['prefs']['seniorName']=='Senior Test';assert any(m['name']=='Renommé Test' and m['id'] for m in data['data']['members'])
 page.once('dialog',lambda d:d.accept());page.get_by_label('Restaurer une sauvegarde').set_input_files({'name':'test.json','mimeType':'application/json','buffer':json.dumps(data).encode()});page.get_by_text('Sauvegarde restaurée.',exact=True).wait_for();assert saved()['messages'][-1]['author']=='Renommé Test';assert saved()['messages'][-1]['authorId']==data['data']['messages'][-1]['authorId']
 print('PASS '+BROWSER+' profils et identifiants conservés dans export/import',flush=True)
 assert not errors,errors;ctx.close();b.close()
