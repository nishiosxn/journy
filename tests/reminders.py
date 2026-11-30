from playwright.sync_api import sync_playwright
from datetime import datetime
import os,json
URL=os.environ['JOURNY_TEST_URL']
with sync_playwright() as p:
 b=p.chromium.launch(headless=True,args=['--no-sandbox'])
 ctx=b.new_context(viewport={'width':1280,'height':800},timezone_id='Europe/Paris')
 page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.clock.install(time=datetime.fromisoformat('2026-11-30T14:00:00+01:00'))
 page.add_init_script("""window.__spoken=[];window.SpeechSynthesisUtterance=function(text){this.text=text};Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{speak(u){window.__spoken.push({text:u.text,volume:u.volume});u.onend?.()},cancel(){}}});""")
 page.goto(URL,wait_until='domcontentloaded');page.locator('header.bar').wait_for()
 def click(n):page.get_by_role('button',name=n,exact=True).click()
 def saved():return page.evaluate("JSON.parse(localStorage.getItem('journy-beta-v091'))")
 def overlay():return page.get_by_role('dialog',name='Rappel de rendez-vous')
 overlay().wait_for(timeout=10000);assert 'Kinésithérapeute' in overlay().inner_text();assert len(page.evaluate('window.__spoken'))==1
 click('J’ai bien compris');page.clock.run_for(3000);assert overlay().count()==0
 page.reload(wait_until='domcontentloaded');page.locator('header.bar').wait_for();page.clock.run_for(3000);assert overlay().count()==0
 print('PASS Rappel automatique, voix et déduplication persistante',flush=True)
 click('Famille');click('Paramètres');page.get_by_label('Début du silence').fill('13:00');page.get_by_label('Fin du silence').fill('16:00');page.get_by_label('Volume de la voix').select_option('40');assert saved()['prefs']['volume']==40
 click('Senior');page.clock.fast_forward(45*60000);overlay().wait_for(timeout=10000);assert 'Mode silencieux' in overlay().inner_text();assert len(page.evaluate('window.__spoken'))==0;click('J’ai bien compris')
 print('PASS Heures silencieuses et deuxième délai',flush=True)
 click('Famille');click('Paramètres');page.get_by_role('button',name='10 min',exact=True).click();assert 10 in saved()['prefs']['leadTimes'];page.get_by_label('Rappels automatiques en mode senior').uncheck();click('Aperçu senior du soir (simulation)');click('▷ Lire demain');assert 'Demain' in page.evaluate('window.__spoken.at(-1).text');assert page.evaluate('window.__spoken.at(-1).volume')==0.4
 print('PASS Réglages, lecture de demain et volume',flush=True)
 page.evaluate("""()=>{window.SpeechRecognition=class{start(){setTimeout(()=>{this.onresult({results:[[{transcript:'Kiné demain à 15h30'}]]});this.onend?.()},10)}abort(){}};}""")
 click('＋ Ajouter');page.get_by_role('button',name='Dicter le rendez-vous').click();page.clock.run_for(100);assert page.locator('#draftTitle').input_value()=='Kiné';click('Continuer');assert page.locator('input[type=date]').input_value()=='2026-12-01';click('Continuer');assert page.locator('input[type=time]').input_value()=='15:30';click('Continuer');click('Oui, enregistrer');assert any(e['title']=='Kiné' and e['date']=='2026-12-01' and e['time']=='15:30' for e in saved()['events'])
 print('PASS Dictée simulée avec date et heure, confirmation',flush=True)
 assert not errors,errors
 ctx.close();b.close()
