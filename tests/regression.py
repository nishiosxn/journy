from pathlib import Path
from playwright.sync_api import sync_playwright
import json, os, re, sys
BASE_URL=os.environ.get('JOURNY_TEST_URL')
ROOT=Path(__file__).resolve().parents[1]
HTML=(ROOT/'preview/index.html').read_text()
results=[]
# Browser policy blocks navigations to file:// and local HTTP; use an in-memory Storage substitute.
def load(page, saved=None):
 if BASE_URL:
  page.goto(BASE_URL,wait_until='domcontentloaded');page.locator('header.bar').wait_for();page.evaluate("(saved)=>{const current=JSON.parse(localStorage.getItem('journy-beta-v091'));localStorage.clear();const d=saved['journy-beta-v091']?JSON.parse(saved['journy-beta-v091']):current;if(d){d.prefs.automatic=false;localStorage.setItem('journy-beta-v091',JSON.stringify(d));}}",saved or {});page.reload(wait_until='domcontentloaded');page.locator('header.bar').wait_for();return
 mock="<script>window.__storage="+json.dumps(saved or {})+";Object.defineProperty(window,'localStorage',{configurable:true,value:{getItem:k=>window.__storage[k]??null,setItem:(k,v)=>{window.__storage[k]=String(v)},removeItem:k=>{delete window.__storage[k]}}});</script>"
 page.set_content(HTML.replace('<main id="app"></main>','<main id="app"></main>'+mock),wait_until='domcontentloaded')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or (None if BASE_URL else '/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 ctx=b.new_context(viewport={'width':1280,'height':800}); page=ctx.new_page(); page.set_default_timeout(4000)
 errs=[];page.on('pageerror',lambda e: errs.append(str(e))); page.on('dialog',lambda d:d.accept())
 load(page)
 def btn(name):return page.get_by_role('button',name=name,exact=True)
 def click(name):btn(name).click()
 def check(name,fn):
  try: fn();results.append({'test':name,'ok':True});print('PASS',name,flush=True)
  except Exception as e: results.append({'test':name,'ok':False,'error':str(e)});print('FAIL',name,str(e)[:300],flush=True)
 def state():return page.evaluate("JSON.parse(localStorage.getItem('journy-beta-v091'))")
 def default_size():
  assert state()['prefs']['scale']=='1.15';assert page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--size').trim()")=='1.15';assert page.locator('.nav button:not(.active)').evaluate_all("els=>els.every(e=>getComputedStyle(e).borderTopWidth==='1px'&&getComputedStyle(e).borderTopStyle==='solid')")
 check('Taille Grande par défaut et contours de navigation',default_size)
 def migrate_size():
  old=state();old['prefs']['scale']='1';old['prefs'].pop('largeDefaultApplied',None)
  qc=b.new_context();q=qc.new_page();q.on('pageerror',lambda e:errs.append(str(e)));load(q,{'journy-beta-v091':json.dumps(old)})
  read=lambda p:p.evaluate("JSON.parse(localStorage.getItem('journy-beta-v091'))")
  assert read(q)['prefs']['scale']=='1.15';q.get_by_role('button',name='Famille',exact=True).click();q.get_by_role('button',name='Paramètres',exact=True).click();q.get_by_label('Taille du texte').select_option('1');saved=read(q);assert saved['prefs']['scale']=='1';qc.close()
  qc=b.new_context();q=qc.new_page();q.on('pageerror',lambda e:errs.append(str(e)));load(q,{'journy-beta-v091':json.dumps(saved)});assert read(q)['prefs']['scale']=='1';qc.close()
 check('Migration Grande et choix explicite conservé',migrate_size)
 def calendar():
  click('Ma semaine');assert page.locator('button.cal-head').count()==7; assert page.locator('.cal-event').count()>=3; assert float(page.locator('.cal-event').first.evaluate("e=>parseFloat(e.style.top)"))>=0;assert page.locator('.calendar-grid').evaluate("e=>parseFloat(getComputedStyle(e).getPropertyValue('--hour'))")>0
 check('Grille de 7 jours et position horaire',calendar)
 def add():
  day=page.locator('button.cal-head').nth(3);day.click();click('＋ Ajouter à ce jour');page.locator('#draftTitle').fill('Visite de test');click('Continuer');expected=page.locator('input[type=date]').input_value();assert expected;click('Continuer');page.locator('input[type=time]').fill('16:30');click('Continuer');click('Oui, enregistrer');assert any(e['title']=='Visite de test' and e['date']==expected and e['time']=='16:30' for e in state()['events']); assert page.locator('.cal-event').filter(has_text='Visite de test').count()==1
 check('Ajout guidé au jour choisi',add)
 def edit():
  page.locator('.cal-event').filter(has_text='Visite de test').click();page.locator('#title').fill('Visite modifiée');page.locator('#time').fill('17:30');click('Enregistrer');assert any(e['title']=='Visite modifiée' and e['time']=='17:30' for e in state()['events']);page.locator('.cal-event').filter(has_text='Visite modifiée').click();click('Annuler ce rendez-vous');assert not any(e['title']=='Visite modifiée' for e in state()['events'])
 check('Modification et annulation',edit)
 def message():
  click('Famille');click('Petits mots');page.locator('textarea').fill('Un message de régression fictif');click('Envoyer le petit mot');assert state()['messages'][-1]['text']=='Un message de régression fictif';click('Senior');assert page.locator('.family-note').inner_text().find('Un message de régression fictif')>=0;assert state()['messages'][-1]['text']=='Un message de régression fictif'
 check('Petit mot et enregistrement local simulé',message)
 def souvenir():
  click('Famille');click('Photos');page.locator('input[name=caption]').fill('Souvenir fictif de test');page.locator('input[name=names]').fill('Lina');click('Ajouter au carnet');page.locator('.gallery').get_by_text('Souvenir fictif de test',exact=False).wait_for();assert state()['photos'][-1]['names']=='Lina';assert 'Souvenir fictif de test' in page.locator('.gallery').inner_text()
 check('Ajout de souvenir et prénoms',souvenir)
 def settings():
  click('Paramètres');page.get_by_label('Ambiance de l’accueil').select_option('ocean');assert state()['prefs']['palette']=='ocean';page.get_by_label('Mode d’affichage').select_option('dark');assert page.locator('body').get_attribute('data-theme')=='dark';page.get_by_label('Petits mots de la famille').uncheck();assert not state()['prefs']['messages'];click('Aperçu senior du soir (simulation)');assert page.locator('.tomorrow-strip').count()==1;assert page.locator('.family-note').count()==0
 check('Réglages accueil, thème, aperçu demain',settings)
 def visit():
  assert page.locator('.visit-strip').count()==0; assert any(e['title']=='Visite de Camille' for e in state()['events'])
 check('Annonce de visite masquée, rendez-vous conservé',visit)
 def voice():
  page.evaluate("window.SpeechSynthesisUtterance=function(text){this.text=text}; Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{speak(u){window.__spoken=u.text;u.onend?.()},cancel(){}}})");click('Écouter ma journée');assert 'Kinésithérapeute' in page.evaluate('window.__spoken')
 check('Lecture vocale : appel simulé',voice)
 def member():
  click('Famille');click('Membres');click('＋ Ajouter un proche');page.get_by_label('Prénom du proche').fill('Nouveau proche');click('Ajouter');assert len(state()['members'])==3;btn('Changer le rôle').last.click();assert state()['members'][-1]['role']=='Lecteur';btn('Retirer').last.click();assert len(state()['members'])==2
 check('Gestion des membres simulés',member)
 if BASE_URL:
  def persisted():
   before=state();page.reload(wait_until='domcontentloaded');page.locator('header.bar').wait_for();assert state()==before
  check('Persistance locale réelle après rechargement',persisted)
 # fresh context for viewport and screenshots
 ctx.close();ctx=b.new_context();page=ctx.new_page();page.set_default_timeout(4000);page.on('pageerror',lambda e:errs.append(str(e)));load(page)
 responsive=[]
 def sidebar():
  for w,h in [(1280,800),(1440,900),(390,844)]:
   page.set_viewport_size({'width':w,'height':h});click('Famille');click('Vue d’ensemble');base=page.locator('.side').bounding_box();basebuttons=page.locator('.side button').evaluate_all('els=>els.map(e=>[e.getBoundingClientRect().x,e.getBoundingClientRect().y,e.getBoundingClientRect().width,e.getBoundingClientRect().height])');click('Calendrier');actual=page.locator('.side').bounding_box();actualbuttons=page.locator('.side button').evaluate_all('els=>els.map(e=>[e.getBoundingClientRect().x,e.getBoundingClientRect().y,e.getBoundingClientRect().width,e.getBoundingClientRect().height])');assert all(abs(base[k]-actual[k])<1 for k in ['x','y','width','height']), (w,base,actual);assert basebuttons==actualbuttons,(w,basebuttons,actualbuttons)
   if w==1280:page.screenshot(path=str(ROOT/'preview'/'1280-Famille-Calendrier.png'))
 check('Menu famille fixe : mêmes coordonnées et dimensions',sidebar)
 for w,h in [(1280,800),(1440,900),(390,844)]:
  page.set_viewport_size({'width':w,'height':h});click('Famille');click('Paramètres')
  for theme in ['light','dark','high']:
   page.get_by_label('Mode d’affichage').select_option(theme)
   for mode,screen in [('Senior','Aujourd’hui'),('Senior','Ma semaine'),('Famille','Vue d’ensemble'),('Famille','Calendrier')]:
    click(mode);click(screen); good=page.evaluate('document.documentElement.scrollWidth <= innerWidth+1');responsive.append({'viewport':f'{w}x{h}','theme':theme,'screen':mode+' '+screen,'ok':good});
    if theme=='light' and ((w==1280 and mode=='Senior') or (w==390 and mode=='Famille' and screen=='Vue d’ensemble')):page.screenshot(path=str(ROOT/'preview'/f'{w}-{mode}-{screen.replace(" ","-")}.png'))
   click('Famille');click('Paramètres')
 print('Responsive',sum(x['ok'] for x in responsive),'/',len(responsive),'errors',errs,flush=True)
 (ROOT/'tests/results.json').write_text(json.dumps({'scenarios':results,'responsive':responsive,'pageErrors':errs},ensure_ascii=False,indent=2)); b.close()
 if not all(x['ok'] for x in results+responsive) or errs:sys.exit(1)
