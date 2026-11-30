from playwright.sync_api import sync_playwright
from datetime import datetime
import os,json
from pathlib import Path
URL=os.environ['JOURNY_TEST_URL']
BROWSER=os.environ.get('JOURNY_BROWSER','chromium')
ROOT=Path(__file__).resolve().parents[1]
# Playwright wait_for_function uses in-page eval and can conflict with strict CSP.
# Direct browser-protocol evaluation preserves CSP in the actual page.
from time import monotonic,sleep
def wait_eval(page,expression,timeout=30000):
 deadline=monotonic()+timeout/1000
 while monotonic()<deadline:
  if page.evaluate(expression):return
  sleep(0.05)
 raise AssertionError('Condition not met: '+expression)
with sync_playwright() as p:
 browser=getattr(p,BROWSER).launch(headless=True,**({'args':['--no-sandbox']} if BROWSER=='chromium' else {}))
 ctx=browser.new_context(viewport={'width':1280,'height':800},timezone_id='Europe/Paris')
 page=ctx.new_page();page.set_default_timeout(10000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.clock.install(time=datetime.fromisoformat('2026-11-30T14:00:00+01:00'))
 page.add_init_script("""window.__spoken=[];window.SpeechSynthesisUtterance=function(text){this.text=text};Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{speak(u){window.__spoken.push(u.text);u.onend?.()},cancel(){}}});""")
 page.goto(URL,wait_until='domcontentloaded');page.locator('header.bar').wait_for()
 def click(n):page.get_by_role('button',name=n,exact=True).click()
 def dialog():return page.get_by_role('dialog',name='Rappel de rendez-vous')
 dialog().wait_for();assert 'Kinésithérapeute' in dialog().inner_text();assert page.locator('.shell').evaluate('e=>e.inert')
 page.keyboard.press('Tab');assert dialog().evaluate('e=>e.contains(document.activeElement)')
 click('J’ai bien compris');assert not page.locator('.shell').evaluate('e=>e.inert')
 print('PASS '+BROWSER+' focus modal et clavier',flush=True)
 page.clock.fast_forward(45*60000);dialog().wait_for();click('J’ai bien compris')
 # Jump over midnight without a late reminder, then trigger next day market.
 page.clock.fast_forward(16*3600000+15*60000);wait_eval(page,"()=>document.querySelector('.today .date')?.textContent.includes('mardi 1 décembre')");dialog().wait_for();assert 'Marché' in dialog().inner_text();click('J’ai bien compris')
 page.clock.fast_forward(45*60000);dialog().wait_for();assert 'Marché' in dialog().inner_text();click('J’ai bien compris')
 page.clock.fast_forward(25*3600000+15*60000);dialog().wait_for();assert 'Courses' in dialog().inner_text();click('J’ai bien compris')
 print('PASS '+BROWSER+' trois journées, passage de mois, rattrapage et délais',flush=True)
 # Native today: keep focus/node across minute refresh.
 page.get_by_role('button',name='▷ Lire ma journée',exact=True).focus();page.evaluate("window.__home=document.querySelector('.today')");page.clock.fast_forward(61000);assert page.evaluate("document.activeElement.textContent.includes('Lire ma journée')&&window.__home===document.querySelector('.today')")
 click('Ma semaine');assert page.locator('button.cal-head').count()==7;assert '2' in page.locator('.today-head').inner_text()
 page.clock.fast_forward(5*24*3600000);wait_eval(page,"()=>document.querySelector('.today-head')?.textContent.includes('7')");assert page.locator('.cal-head.selected').inner_text()==page.locator('.today-head').inner_text()
 print('PASS '+BROWSER+' accueil natif, focus stable et changement de semaine',flush=True)
 click('Famille');click('Paramètres');page.get_by_label('Rappels automatiques en mode senior').uncheck();click('Petits mots');page.locator('textarea').fill('<img src=x onerror=alert(1)>');click('Envoyer le petit mot');click('Senior');assert '<img src=x onerror=alert(1)>' in page.locator('.family-note').inner_text();assert page.locator('.family-note img').count()==0
 print('PASS '+BROWSER+' contenu utilisateur rendu en texte',flush=True)
 page.screenshot(path=str(ROOT/'tests'/('audit-'+BROWSER+'-home.png')))
 click('Ma semaine');page.screenshot(path=str(ROOT/'tests'/('audit-'+BROWSER+'-week.png')))
 assert not errors,errors
 ctx.close()
 # Corruption: preserve the original bytes instead of silently seeding demo data.
 ctx=browser.new_context();page=ctx.new_page();page.add_init_script("localStorage.setItem('journy-beta-v091','{invalid')");page.goto(URL,wait_until='domcontentloaded');page.get_by_text('Journy ne peut pas lire les données locales.',exact=True).wait_for();assert page.evaluate("localStorage.getItem('journy-beta-v091')")=='{invalid';ctx.close()
 print('PASS '+BROWSER+' stockage corrompu non écrasé',flush=True)
 browser.close()
