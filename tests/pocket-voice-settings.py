from datetime import datetime, timezone
from playwright.sync_api import sync_playwright,expect
import os
with sync_playwright() as p:
 b=getattr(p,os.environ["JOURNY_BROWSER"]).launch()
 page=b.new_page(viewport={"width":1024,"height":600},has_touch=True)
 page.clock.set_fixed_time(datetime(2026,12,14,7,0,tzinfo=timezone.utc))
 page.add_init_script("""localStorage.setItem('journy-natural-voice-choice-v1','F1');window.calls=[];window.SpeechSynthesisUtterance=function(text){this.text=text};const voices=[{name:'Google français',voiceURI:'google-fr',lang:'fr-FR',localService:true,default:true},{name:'Français Premium',voiceURI:'premium-fr',lang:'fr-FR',localService:true},{name:'Google distant',voiceURI:'remote-fr',lang:'fr-FR',localService:false}];Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{getVoices:()=>voices,cancel(){},speak(u){window.calls.push({voice:u.voice?.voiceURI,rate:u.rate});u.onstart?.();if(window.fail===u.voice?.voiceURI){u.onerror?.({error:'voice-unavailable'});return}u.onend?.()}}})""")
 page.goto(os.environ["JOURNY_TEST_URL"])
 page.get_by_role('button',name='Écouter ma journée',exact=True).click()
 page.wait_for_function("()=>window.calls.some(c=>c.voice==='google-fr')")
 def click(n):page.get_by_role("button",name=n,exact=True).click()
 def settings():click("Famille");click("Paramètres");page.locator("[data-setting=reminders]").click()
 settings()
 expect(page.get_by_role("heading",name="Voix",exact=True)).to_be_visible()
 assert not page.get_by_text("Supertonic",exact=False).count()
 sel=page.get_by_role("combobox",name="Voix",exact=True)
 assert "remote-fr" not in sel.locator("option").evaluate_all("els=>els.map(e=>e.value)")
 sel.select_option("@device-default")
 click("Écouter la voix")
 assert page.evaluate("window.calls.at(-1).voice")=="google-fr"
 sel.select_option("premium-fr")
 click("Écouter la voix")
 assert page.evaluate("window.calls.at(-1).voice")=="premium-fr"
 rate=page.get_by_role("combobox",name="Vitesse de la voix système",exact=True)
 expect(rate).to_have_value("0.9")
 rate.select_option("1")
 click("Écouter la voix")
 assert page.evaluate("window.calls.at(-1).rate")==1
 page.reload()
 settings()
 expect(page.get_by_role("combobox",name="Voix",exact=True)).to_have_value("premium-fr")
 assert page.locator(".journy-voice-settings").evaluate("e=>e.scrollWidth<=e.clientWidth+2")
 page.set_viewport_size({"width":390,"height":844})
 assert page.locator(".journy-voice-settings").evaluate("e=>e.scrollWidth<=e.clientWidth+2")
 print("PASS device default Google fixture, explicit local voice, remote exclusion, legacy engine hidden, rate and reload persistence, responsive layout")
 # Fresh device: empty voice enumeration and no downloaded pack.
 fresh=b.new_page()
 fresh.clock.set_fixed_time(datetime(2026,12,14,7,0,tzinfo=timezone.utc))
 fresh.add_init_script("""window.calls=[];window.SpeechSynthesisUtterance=function(text){this.text=text};Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{getVoices:()=>[],cancel(){},speak(u){window.calls.push({text:u.text,lang:u.lang});u.onstart?.();u.onend?.()}}})""")
 fresh.goto(os.environ["JOURNY_TEST_URL"])
 fresh.get_by_role("button",name="Écouter ma journée",exact=True).click()
 fresh.wait_for_function("()=>window.calls.some(c=>c.lang==='fr-FR')",timeout=6000)
 assert fresh.evaluate("localStorage.getItem('journy-pocket-choice-v1')") is None
 print("PASS fresh empty voice list: native default French speech without Estelle")
 b.close()
