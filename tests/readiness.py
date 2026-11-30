from playwright.sync_api import sync_playwright
from datetime import datetime
from time import monotonic,sleep
from zoneinfo import ZoneInfo
import os,json
URL=os.environ['JOURNY_TEST_URL']; BROWSER=os.environ.get('JOURNY_BROWSER','chromium')
TZ=ZoneInfo('Europe/Paris')
def wait_eval(page,expr,seconds=15):
 deadline=monotonic()+seconds
 while monotonic()<deadline:
  if page.evaluate(expr):return
  sleep(.05)
 raise AssertionError('Condition not met: '+expr)
with sync_playwright() as p:
 b=getattr(p,BROWSER).launch(headless=True,**({'args':['--no-sandbox']} if BROWSER=='chromium' else {}))
 # Storage inaccessible with no readable mirror: do not silently initialize demo data.
 ctx=b.new_context();page=ctx.new_page()
 page.add_init_script("""Object.defineProperty(IDBFactory.prototype,'open',{value(){throw new Error('test: storage unavailable')}});""")
 page.goto(URL,wait_until='domcontentloaded');page.get_by_text('Journy ne peut pas lire les données locales.',exact=True).wait_for()
 assert page.evaluate("localStorage.getItem('journy-beta-v091')===null")
 ctx.close()
 print('PASS '+BROWSER+' stockage inaccessible : aucune initialisation destructive',flush=True)
 # Recover from corrupt mirror if the durable snapshot exists.
 ctx=b.new_context(timezone_id='Europe/Paris');page=ctx.new_page()
 page.clock.set_fixed_time(datetime(2026,11,30,8,tzinfo=TZ))
 page.goto(URL,wait_until='domcontentloaded');page.locator('header.bar').wait_for()
 data=page.evaluate("JSON.parse(localStorage.getItem('journy-beta-v091'))")
 page.evaluate("localStorage.setItem('journy-beta-v091','{invalid')")
 page.reload(wait_until='domcontentloaded');page.locator('header.bar').wait_for()
 assert page.evaluate("JSON.parse(localStorage.getItem('journy-beta-v091')).events")==data['events']
 page.get_by_role('button',name='Famille',exact=True).click();page.get_by_role('button',name='Paramètres',exact=True).click();page.get_by_role('button',name='Modifier Madeleine',exact=True).click();page.get_by_label('Prénom affiché').fill('Test Senior');page.get_by_role('button',name='Enregistrer le prénom',exact=True).click();page.get_by_role('button',name='Senior',exact=True).click();assert 'Test Senior' in page.locator('.daily-heading h1').inner_text();page.reload(wait_until='domcontentloaded');page.locator('header.bar').wait_for();assert 'Test Senior' in page.locator('.daily-heading h1').inner_text()
 ctx.close()
 print('PASS '+BROWSER+' miroir corrompu restauré et prénom personnalisé persistant',flush=True)
 # Two windows sharing the same origin: simultaneous claims must produce a single reminder.
 ctx=b.new_context(timezone_id='Europe/Paris');pages=[ctx.new_page(),ctx.new_page()];errors=[]
 for page in pages:
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.clock.install(time=datetime(2026,11,30,8,tzinfo=TZ))
  page.add_init_script("""Object.defineProperty(document,'visibilityState',{configurable:true,get:()=> 'visible'});window.SpeechSynthesisUtterance=function(text){this.text=text};Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{speak(u){u.onend?.()},cancel(){}}});""")
  page.goto(URL,wait_until='domcontentloaded');page.locator('header.bar').wait_for()
 # Old and future records exercise the date prefilter without dropping due events.
 events=[{'id':'past-'+str(i),'title':'Ancien '+str(i),'date':'2025-01-01','time':'12:00','cat':'Autre','author':'Test','reminder':True} for i in range(1500)]
 events += [{'id':'future-'+str(i),'title':'Futur '+str(i),'date':'2028-01-01','time':'12:00','cat':'Autre','author':'Test','reminder':True} for i in range(1500)]
 events += [{'id':'shared','title':'Rappel partagé','date':'2026-11-30','time':'10:00','cat':'Famille','author':'Test','duration':60,'reminder':True}]
 pages[0].evaluate("""events=>{const d=JSON.parse(localStorage.getItem('journy-beta-v091'));d.events=events;d.prefs.automatic=true;d.prefs.leadTimes=[60,15];localStorage.setItem('journy-beta-v091',JSON.stringify(d));}""",events)
 for page in pages:
  page.reload(wait_until='domcontentloaded');page.locator('header.bar').wait_for();assert 'Rappel partagé' in page.locator('.events').inner_text()
 for page in pages:page.clock.set_system_time(datetime(2026,11,30,9,tzinfo=TZ))
 for page in pages:page.clock.run_for(1500)
 dialogs=[page.get_by_role('dialog',name='Rappel de rendez-vous') for page in pages]
 deadline=monotonic()+10
 while monotonic()<deadline and sum(d.count() for d in dialogs)==0:sleep(.05)
 assert sum(d.count() for d in dialogs)==1
 winner=next(i for i,d in enumerate(dialogs) if d.count());assert 'Rappel partagé' in dialogs[winner].inner_text()
 pages[winner].get_by_role('button',name='J’ai bien compris').click()
 for page in pages:page.clock.run_for(3000)
 assert sum(d.count() for d in dialogs)==0
 for page in pages:
  page.clock.set_system_time(datetime(2026,11,30,9,45,tzinfo=TZ));page.clock.run_for(1500)
 deadline=monotonic()+10
 while monotonic()<deadline and sum(d.count() for d in dialogs)==0:sleep(.05)
 assert sum(d.count() for d in dialogs)==1
 assert not errors,errors
 ctx.close()
 print('PASS '+BROWSER+' 3001 rendez-vous et deux fenêtres : deux rappels, aucun doublon',flush=True)
 b.close()
