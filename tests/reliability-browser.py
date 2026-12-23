"""Fixture only: missed reminders, day-long notes and audio diagnostics on both engines."""
from playwright.sync_api import sync_playwright,expect
from datetime import datetime
import os,json
URL=os.environ["JOURNY_TEST_URL"]
ENGINE=os.environ["JOURNY_BROWSER"]
with sync_playwright() as p:
    browser=getattr(p,ENGINE).launch()
    ctx=browser.new_context(viewport={"width":1024,"height":600},timezone_id="Europe/Paris")
    page=ctx.new_page()
    fixture={"events":[
        {"id":"day","title":"Voyage toute la journée","date":"2027-01-05","time":"00:00","allDay":True,"duration":1440,"cat":"Famille","author":"Fixture","reminder":False},
        {"id":"timed","title":"Rendez-vous fictif à rattraper","date":"2027-01-05","time":"15:00","duration":60,"cat":"Santé","author":"Fixture","reminder":True,"reminderLeads":[60,15]},
        {"id":"past","title":"Rendez-vous déjà passé","date":"2027-01-05","time":"12:00","duration":60,"cat":"Autre","author":"Fixture","reminder":True}],
        "prefs":{"seniorName":"Senior fictif","scale":"1.15","theme":"light","automatic":True,"leadTimes":[60,15],"quietEnabled":False,"voice":True,"read":True,"volume":80,"reminderSound":"voice-chime","weather":False},
        "members":[],"photos":[],"messages":[]}
    page.add_init_script("if(!localStorage.getItem('journy-beta-v091'))localStorage.setItem('journy-beta-v091',"+json.dumps(json.dumps(fixture))+")")
    page.add_init_script("""window.__spoken=[];window.__tones=0;window.SpeechSynthesisUtterance=function(text){this.text=text};Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{getVoices(){return [{name:'Voix fictive locale',voiceURI:'local',lang:'fr-FR',localService:true,default:true}]},speak(u){window.__spoken.push(u.text);u.onstart?.();u.onend?.()},cancel(){}}});class AudioFake{constructor(){this.state='suspended';this.currentTime=0;this.destination={}}resume(){this.state='running';return Promise.resolve()}createOscillator(){return {frequency:{value:0},connect(){},disconnect(){},start(){window.__tones++},stop(){}}}createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){}}}}Object.defineProperty(window,'AudioContext',{value:AudioFake,configurable:true})""")
    page.clock.install(time=datetime.fromisoformat("2027-01-05T14:50:00+01:00"))
    page.goto(URL,wait_until="domcontentloaded")
    reminder=page.get_by_role("dialog",name="Rappel de rendez-vous")
    expect(reminder).to_contain_text("Rendez-vous fictif à rattraper",timeout=15000)
    assert "Rendez-vous déjà passé" not in reminder.inner_text()
    reminder.get_by_role("button",name="J’ai bien compris").click()
    expect(reminder).to_have_count(0)
    page.clock.run_for(3000)
    expect(reminder).to_have_count(0)
    page.reload(wait_until="domcontentloaded")
    expect(page.locator(".shell.senior")).to_be_visible(timeout=15000)
    page.clock.run_for(3000)
    expect(reminder).to_have_count(0)
    day=page.locator(".event").filter(has_text="Voyage toute la journée")
    expect(day).to_be_visible()
    expect(day).to_contain_text("Aujourd’hui")
    expect(day).to_contain_text("Toute la journée")
    assert "past" not in (day.get_attribute("class") or "").split()
    page.get_by_role("button",name="Écouter ma journée",exact=True).click()
    spoken=page.evaluate("window.__spoken.at(-1)")
    assert "Toute la journée : Voyage toute la journée" in spoken,spoken
    assert "Toute la journée : Voyage toute la journée, horaire passé" not in spoken,spoken
    page.get_by_role("button",name="Famille",exact=True).click()
    page.get_by_role("button",name="Paramètres",exact=True).click()
    page.locator("[data-setting=reminders]").click()
    page.get_by_text("Diagnostic audio",exact=True).click()
    diagnostic=page.locator("section.panel.settings").filter(has=page.get_by_role("heading",name="Diagnostic audio de la tablette",exact=True)).last
    expect(diagnostic).to_contain_text("Voix française locale : 1 disponible(s)")
    diagnostic.get_by_role("button",name="Tester la voix française locale",exact=True).click()
    expect(diagnostic.get_by_role("status")).to_contain_text("Lecture terminée")
    before=page.evaluate("window.__tones")
    diagnostic.get_by_role("button",name="Tester le son de la tablette",exact=True).click()
    expect(diagnostic.get_by_role("status")).to_contain_text("Sonnerie envoyée au système audio")
    assert page.evaluate("window.__tones")>before
    # Manual test is synthetic, uses configured audio, and never saves or acknowledges an event.
    page.get_by_role("button",name="Rappels",exact=True).click()
    before=page.evaluate("window.__tones")
    page.get_by_role("button",name="Tester un rappel",exact=True).click()
    expect(reminder).to_contain_text("Rappel de test")
    expect(reminder).to_contain_text("Repas familial ce midi")
    assert "Rappel de test" in page.evaluate("window.__spoken.at(-1)")
    page.clock.run_for(1000)
    assert page.evaluate("window.__tones")>before
    reminder.get_by_role("button",name="J’ai bien compris").click()
    expect(reminder).to_have_count(0)
    saved=page.evaluate("JSON.parse(localStorage.getItem('journy-beta-v091')).events")
    assert saved==fixture["events"],saved
    print("PASS",ENGINE,"missed latest reminder, no duplicates after reload, day-long visual and speech, local audio diagnosis without calendar changes",flush=True)
    ctx.close();browser.close()
