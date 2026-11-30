from playwright.sync_api import sync_playwright, Error as PlaywrightError
from datetime import datetime,timedelta
from zoneinfo import ZoneInfo
from time import monotonic,sleep
from pathlib import Path
import os,json
URL=os.environ['JOURNY_TEST_URL']; BROWSER=os.environ.get('JOURNY_BROWSER','chromium')
TZ=ZoneInfo('Europe/Paris'); ROOT=Path(__file__).resolve().parents[1]
def wait_eval(page,expression,timeout=10000):
 deadline=monotonic()+timeout/1000
 while monotonic()<deadline:
  if page.evaluate(expression):return
  sleep(.05)
 raise AssertionError('Condition not met: '+expression)
def stamp(s):return datetime.fromisoformat(s).replace(tzinfo=TZ)
def go_time(page,d):
 page.clock.set_system_time(d);page.clock.run_for(1100)
def evt(id,date,time,title):
 return {'id':id,'date':date,'time':time,'title':title,'cat':'Famille','author':'Test','duration':60,'reminder':True}
with sync_playwright() as p:
 b=getattr(p,BROWSER).launch(headless=True,**({'args':['--no-sandbox']} if BROWSER=='chromium' else {}))
 errors=[]
 def setup(initial,events):
  ctx=b.new_context(viewport={'width':1280,'height':800},timezone_id='Europe/Paris')
  page=ctx.new_page();page.set_default_timeout(10000);page.on('pageerror',lambda e:errors.append(str(e)))
  page.clock.install(time=initial)
  page.add_init_script("""window.__spoken=[];window.SpeechSynthesisUtterance=function(text){this.text=text};Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{speak(u){window.__spoken.push(u.text);u.onend?.()},cancel(){}}});""")
  page.goto(URL,wait_until='domcontentloaded');page.locator('header.bar').wait_for()
  page.evaluate("""events=>{const d=JSON.parse(localStorage.getItem('journy-v04'));d.events=events;d.prefs.automatic=true;d.prefs.leadTimes=[60,15];d.prefs.voice=true;localStorage.setItem('journy-v04',JSON.stringify(d));}""",events)
  page.reload(wait_until='domcontentloaded');page.locator('header.bar').wait_for();return ctx,page
 def click(page,n):page.get_by_role('button',name=n,exact=True).click()
 def dialog(page):return page.get_by_role('dialog',name='Rappel de rendez-vous')
 def expect_reminder(page,title):
  dialog(page).wait_for();assert title in dialog(page).inner_text(),dialog(page).inner_text();click(page,'J’ai bien compris')
 def no_reminder(page):
  page.clock.run_for(2100);assert dialog(page).count()==0
 start=stamp('2026-11-30T08:00:00')
 dates=[(start+timedelta(days=i)).date().isoformat() for i in range(7)]
 events=[evt('beta-'+str(i),d,'10:00','Rendez-vous fictif '+str(i+1)) for i,d in enumerate(dates)]
 ctx,page=setup(start,events)
 wait_eval(page,"()=>navigator.serviceWorker.controller!==null")
 baseline=page.evaluate("JSON.parse(localStorage.getItem('journy-v04')).events")
 delivered=0
 for i,d in enumerate(dates):
  title=events[i]['title'];go_time(page,stamp(d+'T08:30:00'))
  assert title in page.locator('.events').inner_text(),(d,page.locator('.events').inner_text())
  assert dialog(page).count()==0
  if i==1:
   go_time(page,stamp(d+'T09:08:00'));no_reminder(page)
  elif i==3:
   click(page,'Famille');go_time(page,stamp(d+'T09:02:00'));no_reminder(page);click(page,'Senior');expect_reminder(page,title);delivered+=1
  else:
   if i==2:ctx.set_offline(True)
   go_time(page,stamp(d+'T09:00:00'));expect_reminder(page,title);delivered+=1
  # Reopening within the same reminder window must not repeat it.
  try:
   page.reload(wait_until='domcontentloaded')
  except PlaywrightError as exc:
   if i!=2 or BROWSER!='webkit' or 'internal error' not in str(exc).lower():raise
   print('LIMITATION webkit rechargement hors ligne: erreur interne du moteur; reprise après reconnexion testée',flush=True)
   ctx.set_offline(False);page.goto(URL,wait_until='domcontentloaded')
  page.locator('header.bar').wait_for();no_reminder(page)
  go_time(page,stamp(d+'T09:48:00' if i==1 else d+'T09:45:00'));expect_reminder(page,title);delivered+=1
  if i==2:ctx.set_offline(False)
  # Late or elapsed reminders must not appear.
  go_time(page,stamp(d+'T10:01:00'));no_reminder(page)
  assert page.evaluate("JSON.parse(localStorage.getItem('journy-v04')).events")==baseline
  print('DAY '+BROWSER+' '+d+' OK',flush=True)
 assert delivered==13
 print('PASS '+BROWSER+' sept jours, 13 rappels attendus, 1 expiré, aucun doublon',flush=True)
 # New week and durable state after 7 days.
 go_time(page,stamp('2026-12-07T08:00:00'));click(page,'Ma semaine');assert page.locator('button.cal-head').count()==7;assert '7' in page.locator('.today-head').inner_text()
 assert page.evaluate("JSON.parse(localStorage.getItem('journy-v04')).events")==baseline
 print('PASS '+BROWSER+' changement de semaine et données intactes',flush=True)
 ctx.close()
 # Spring transition: nonexistent 02:30 is not silently shifted to 03:30.
 ctx,page=setup(stamp('2027-03-28T00:55:00'),[evt('spring-gap','2027-03-28','02:30','Heure inexistante'),evt('spring-valid','2027-03-28','04:00','Après le passage à l’été')])
 assert 'Heure à corriger' in page.locator('.event').filter(has_text='Heure inexistante').inner_text()
 go_time(page,datetime.fromisoformat('2027-03-28T03:00:00+02:00'));expect_reminder(page,'Après le passage à l’été')
 go_time(page,datetime.fromisoformat('2027-03-28T03:15:00+02:00'));no_reminder(page)
 go_time(page,datetime.fromisoformat('2027-03-28T03:45:00+02:00'));expect_reminder(page,'Après le passage à l’été')
 click(page,'＋ Ajouter');page.locator('#draftTitle').fill('Test heure inexistante');click(page,'Continuer');page.locator('input[type=date]').fill('2027-03-28');click(page,'Continuer');page.locator('input[type=time]').fill('02:30');click(page,'Continuer');assert 'Cette heure n’existe pas' in page.locator('.wizard .status').inner_text()
 click(page,'Famille');click(page,'Calendrier');page.locator('.cal-event').filter(has_text='Heure inexistante').click();click(page,'Enregistrer');assert page.locator('#time').evaluate('e=>!e.validity.valid');page.locator('#date').fill('2027-03-29');click(page,'Enregistrer');assert any(e['id']=='spring-gap' and e['date']=='2027-03-29' for e in page.evaluate("JSON.parse(localStorage.getItem('journy-v04')).events"))
 print('PASS '+BROWSER+' heure d’été, horaire inexistant signalé et refusé (senior et famille)',flush=True);ctx.close()
 # Autumn transition: the first occurrence of 02:30 is used; the repeated hour must not duplicate.
 ctx,page=setup(stamp('2027-10-31T01:00:00'),[evt('fall-repeat','2027-10-31','02:30','Heure répétée')])
 go_time(page,datetime.fromisoformat('2027-10-31T01:30:00+02:00'));expect_reminder(page,'Heure répétée')
 go_time(page,datetime.fromisoformat('2027-10-31T02:15:00+02:00'));expect_reminder(page,'Heure répétée')
 go_time(page,datetime.fromisoformat('2027-10-31T02:15:00+01:00'));no_reminder(page)
 go_time(page,datetime.fromisoformat('2027-10-31T02:30:00+01:00'));no_reminder(page)
 print('PASS '+BROWSER+' heure d’hiver, première occurrence et aucun doublon',flush=True);ctx.close()
 # Senior legibility and main touch controls.
 ctx,page=setup(stamp('2026-11-30T08:00:00'),events)
 for width,height in [(1024,600),(1280,800),(1440,900)]:
  page.set_viewport_size({'width':width,'height':height})
  click(page,'Famille');click(page,'Paramètres');page.get_by_label('Taille du texte').select_option('1.3');click(page,'Senior')
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
  assert page.locator('.nav button').evaluate_all("els=>els.every(e=>e.getBoundingClientRect().height>=44&&e.getBoundingClientRect().width>=44)")
  assert page.locator('#clock').evaluate("e=>parseFloat(getComputedStyle(e).fontSize)>=48")
  page.screenshot(path=str(ROOT/'tests'/('beta-'+BROWSER+'-'+str(width)+'.png')))
 print('PASS '+BROWSER+' grande lisibilité et commandes principales sur 3 formats',flush=True)
 assert not errors,errors
 ctx.close();b.close()
