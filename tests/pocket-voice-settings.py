from playwright.sync_api import sync_playwright,expect
import os
with sync_playwright() as p:
 b=getattr(p,os.environ["JOURNY_BROWSER"]).launch()
 page=b.new_page(viewport={"width":1024,"height":600},has_touch=True)
 page.add_init_script("""localStorage.setItem('journy-natural-voice-choice-v1','F1');window.calls=[];window.SpeechSynthesisUtterance=function(text){this.text=text};const voices=[{name:'Google français',voiceURI:'google-fr',lang:'fr-FR',localService:true,default:true},{name:'Français Premium',voiceURI:'premium-fr',lang:'fr-FR',localService:true},{name:'Google distant',voiceURI:'remote-fr',lang:'fr-FR',localService:false}];Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{getVoices:()=>voices,cancel(){},speak(u){window.calls.push({voice:u.voice?.voiceURI,rate:u.rate});u.onstart?.();if(window.fail===u.voice?.voiceURI){u.onerror?.({error:'voice-unavailable'});return}u.onend?.()}}})""")
 page.goto(os.environ["JOURNY_TEST_URL"])
 def click(n):page.get_by_role("button",name=n,exact=True).click()
 def settings():click("Famille");click("Paramètres");page.locator("[data-setting=comfort]").click()
 settings()
 expect(page.get_by_role("heading",name="Voix",exact=True)).to_be_visible()
 assert not page.get_by_text("Supertonic",exact=False).count()
 sel=page.get_by_label("Voix",exact=True)
 assert "remote-fr" not in sel.locator("option").evaluate_all("els=>els.map(e=>e.value)")
 sel.select_option("@device-default")
 click("Écouter la voix")
 assert page.evaluate("window.calls.at(-1).voice")=="google-fr"
 sel.select_option("premium-fr")
 click("Écouter la voix")
 assert page.evaluate("window.calls.at(-1).voice")=="premium-fr"
 page.get_by_label("Vitesse de lecture",exact=True).select_option("1")
 click("Écouter la voix")
 assert page.evaluate("window.calls.at(-1).rate")==1
 page.reload()
 settings()
 expect(page.get_by_label("Voix",exact=True)).to_have_value("premium-fr")
 assert page.locator(".journy-voice-settings").evaluate("e=>e.scrollWidth<=e.clientWidth+2")
 page.set_viewport_size({"width":390,"height":844})
 assert page.locator(".journy-voice-settings").evaluate("e=>e.scrollWidth<=e.clientWidth+2")
 print("PASS device default Google fixture, explicit local voice, remote exclusion, legacy engine hidden, rate and reload persistence, responsive layout")
 b.close()
