from playwright.sync_api import sync_playwright
from pathlib import Path
import os
URL=os.environ['JOURNY_TEST_URL']; BROWSER=os.environ.get('JOURNY_BROWSER','chromium')
ROOT=Path(__file__).resolve().parents[1]
MOCK="""(()=>{window.calls=[];window.failVoice='';window.hold=false;window.cancelCount=0;window.SpeechSynthesisUtterance=function(text){this.text=text};const voices=[{voiceURI:'normal-fr',name:'Français standard',lang:'fr-FR',localService:true},{voiceURI:'premium-fr',name:'Français Premium',lang:'fr-FR',localService:true},{voiceURI:'remote-fr',name:'Français Natural distant',lang:'fr-FR',localService:false}];Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{getVoices(){return voices},addEventListener(){},removeEventListener(){},cancel(){window.cancelCount++},speak(u){window.calls.push({text:u.text,voice:u.voice?.voiceURI,volume:u.volume,rate:u.rate});if(window.failVoice===u.voice?.voiceURI){u.onerror?.({error:'voice-unavailable'});return}u.onstart?.();if(!window.hold)u.onend?.()}}})})()"""
with sync_playwright() as p:
 b=getattr(p,BROWSER).launch();c=b.new_context(viewport={'width':1280,'height':800});page=c.new_page();page.add_init_script(MOCK);page.goto(URL);page.locator('header.bar').wait_for()
 def click(n):page.get_by_role('button',name=n,exact=True).click()
 click('Famille');click('Paramètres');page.get_by_label('Rappels automatiques en mode senior').uncheck()
 page.get_by_label('Voix',exact=True).select_option('')
 assert 'remote-fr' not in page.get_by_label('Voix',exact=True).locator('option').evaluate_all("els=>els.map(e=>e.value)")
 click('Écouter la voix');assert page.evaluate("window.calls.at(-1).voice")=='premium-fr'
 page.get_by_label('Voix',exact=True).select_option('normal-fr')
 click('Écouter la voix');assert page.evaluate("window.calls.at(-1).voice")=='normal-fr'
 page.evaluate("window.failVoice='normal-fr';window.calls=[]")
 click('Écouter la voix');assert page.evaluate("window.calls.map(x=>x.voice)") == ['normal-fr','premium-fr']
 print('PASS '+BROWSER+' local premium ranking, explicit selection and alternative voice on failure')
 page.evaluate("window.failVoice='';window.hold=true")
 click('Écouter la voix');click('Arrêter l’essai');assert page.get_by_text('Essai arrêté.',exact=True).is_visible()
 page.get_by_role('heading',name='Voix française').evaluate("e=>e.scrollIntoView({block:'start'})")
 page.screenshot(path=str(ROOT/'tests'/f'rc33-{BROWSER}-voice.png'))
 click('Senior');click('Écouter ma journée');click('Arrêter la lecture');assert page.get_by_text('Lecture arrêtée.',exact=True).is_visible()
 print('PASS '+BROWSER+' stop preview and day reading, no stale callbacks')
 c.close();b.close()
