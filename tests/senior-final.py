from playwright.sync_api import sync_playwright,expect
from datetime import datetime
from pathlib import Path
import os,re
URL=os.environ["JOURNY_TEST_URL"]
ENGINE=os.environ.get("JOURNY_BROWSER","chromium")
with sync_playwright() as p:
    browser=getattr(p,ENGINE).launch()
    ctx=browser.new_context(viewport={"width":1024,"height":600},timezone_id="Europe/Paris",has_touch=True)
    page=ctx.new_page()
    # Instrument the actual WebAudio call sites, without requiring speakers on CI.
    page.add_init_script("""window.__alarm={started:0,stopped:0,trace:[]};class AudioFake{constructor(){this.state='suspended';this.currentTime=0;this.destination={}}resume(){this.state='running';return Promise.resolve()}createOscillator(){return {frequency:{value:0},connect(){},disconnect(){},start(){window.__alarm.started++;window.__alarm.trace.push({at:Date.now(),speech:window.__speech?.length,stack:new Error().stack?.slice(0,500)})},stop(){window.__alarm.stopped++}}}createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){}}}}Object.defineProperty(window,'AudioContext',{value:AudioFake,configurable:true})""")
    page.add_init_script("""window.__speech=[];window.__voiceTrace=[];window.SpeechSynthesisUtterance=function(text){this.text=text};Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{getVoices(){return [{name:'Voix fictive',voiceURI:'local',lang:'fr-FR',localService:true,default:true}]},speak(u){window.__speech.push(u);window.__voiceTrace.push({kind:'speak',at:Date.now()});u.onstart?.()},cancel(){window.__voiceTrace.push({kind:'cancel',at:Date.now()});window.__speech.at(-1)?.onerror?.({error:'canceled'})}}})""")
    page.clock.install(time=datetime.fromisoformat("2026-12-03T08:00:00+01:00"))
    page.goto(URL,wait_until="domcontentloaded")
    page.locator("header.bar").wait_for()
    def button(name):return page.get_by_role("button",name=name,exact=True)
    def click(name):button(name).click()
    def setting(name):page.locator("[data-setting="+name+"]").click()
    def lock_check():
        assert page.evaluate("""()=>{const h=document.documentElement,b=document.body;window.scrollTo(0,1000);return getComputedStyle(h).overflowY==='hidden'&&getComputedStyle(b).overflowY==='hidden'&&window.scrollY===0&&document.querySelector('.shell.senior').getBoundingClientRect().bottom<=innerHeight+1}""")
        assert page.evaluate("""()=>!document.querySelector('.rc32-today').dispatchEvent(new Event('touchmove',{bubbles:true,cancelable:true}))""")
    for w,h in [(390,844),(844,390),(1024,600),(1180,820)]:
        page.set_viewport_size({"width":w,"height":h});lock_check()
    # Full-display is device-local, non-editable, and cannot be exited with a tap.
    before=page.locator(".rc32-today").bounding_box()["height"]
    click("Activer l’affichage plein écran")
    expect(page.locator("header.bar")).to_have_count(0)
    expect(page.locator(".senior-bottom-nav")).to_be_visible()
    assert page.locator(".senior-bottom-nav button").all_text_contents()==["Ma semaine","Aujourd’hui","Ajouter"]
    assert page.locator(".senior-bottom-nav button svg").count()==3
    expect(page.locator(".focus-display")).to_be_visible()
    assert page.locator(".rc32-today").bounding_box()["height"]>before
    assert page.locator(".day-pages button.event").count()==0
    # Finger direction matches physical tab positions; two real panels animate in opposite directions.
    def swipe(selector,dx,dy=0):
        page.locator(selector).evaluate("""(el,{dx,dy})=>{const x=innerWidth/2,y=innerHeight/2;const t=(a,b)=>({identifier:1,clientX:a,clientY:b});const fire=(name,touches,changed)=>{const e=new Event(name,{bubbles:true,cancelable:true});Object.defineProperties(e,{touches:{value:touches},changedTouches:{value:changed}});el.dispatchEvent(e)};fire('touchstart',[t(x,y)],[t(x,y)]);fire('touchmove',[t(x+dx,y+dy)],[t(x+dx,y+dy)]);fire('touchend',[],[t(x+dx,y+dy)])}""",{"dx":dx,"dy":dy})
    def active(selector):return page.locator(".senior-slide-page:not([data-slide-ghost]) "+selector)
    def nav(name):page.locator(".senior-bottom-nav").get_by_role("button",name=name,exact=True).click()
    def settled():
        expect(page.locator("[data-slide-ghost]")).to_have_count(0,timeout=5000)
    def sliding(direction):
        assert page.evaluate("""dir=>{const v=document.querySelector('.senior-slide-viewport'),g=v?.querySelector('[data-slide-ghost]'),n=v?.querySelector('.senior-slide-page:not([data-slide-ghost])');return v?.dataset.slideDirection===dir&&g?.inert&&g.getAnimations().length>0&&n.getAnimations().length>0}""",direction),direction
        settled()
    swipe(".rc32-today",180,10);expect(page.locator(".focus-display.page-week")).to_be_visible();sliding("right")
    expect(page.locator("header.bar")).to_have_count(0)
    # A horizontal gesture may begin inside a tappable calendar cell.
    swipe(".calendar-scroll .cal-slot >> nth=0",-180,10);expect(page.locator(".focus-display.page-today")).to_be_visible();sliding("left")
    expect(page.locator(".appointment-overlay")).to_have_count(0)
    swipe(".rc32-today",-180,10);expect(page.locator(".focus-display.page-add")).to_be_visible();sliding("left")
    expect(page.locator("header.bar")).to_have_count(0)
    # Input gestures do not navigate; a deliberate gesture on the page returns to Today.
    page.get_by_label("Nom du rendez-vous").fill("Brouillon fictif")
    swipe("#draftTitle",180,10);expect(page.get_by_label("Nom du rendez-vous")).to_have_value("Brouillon fictif")
    page.get_by_label("Nom du rendez-vous").fill("")
    swipe(".wizard",180,10);expect(page.locator(".focus-display.page-today")).to_be_visible();sliding("right")
    swipe(".rc32-today",-15,120);expect(page.locator(".focus-display.page-today")).to_be_visible()
    nav("Ma semaine");expect(page.locator(".focus-display.page-week")).to_be_visible();settled()
    # Tap a slot still opens the form; a deliberate swipe on its heading closes the empty form and returns home.
    active(".cal-slot").first.click();expect(page.get_by_role("dialog",name="Nouveau rendez-vous")).to_be_visible()
    swipe(".appointment-overlay h2",-180,10);expect(page.locator(".focus-display.page-today")).to_be_visible();settled()
    expect(page.locator(".appointment-overlay")).to_have_count(0)
    # At varied sizes, all four creation steps and the calendar fit without scroll.
    for w,h in [(390,844),(844,390),(1024,600),(1180,820),(800,450)]:
        page.set_viewport_size({"width":w,"height":h})
        nav("Ma semaine");settled()
        assert page.evaluate("""()=>{const v=document.querySelector('.senior-slide-viewport'),c=document.querySelector('.calendar-scroll');window.scrollTo(0,1000);c.scrollTop=1000;c.scrollLeft=1000;return window.scrollY===0&&getComputedStyle(c).overflowY==='clip'&&c.scrollTop===0&&c.scrollLeft===0&&c.getBoundingClientRect().bottom<=v.getBoundingClientRect().bottom+1}"""),(w,h,"week fit",page.evaluate("""()=>{const v=document.querySelector('.senior-slide-viewport'),c=document.querySelector('.calendar-scroll');return {windowY:window.scrollY,overflow:getComputedStyle(c).overflowY,x:c.scrollLeft,y:c.scrollTop,calendar:c.getBoundingClientRect().toJSON(),viewport:v.getBoundingClientRect().toJSON()}}"""))
        nav("Ajouter");settled()
        def wizard_fit():
            assert page.evaluate("""()=>{const v=document.querySelector('.senior-slide-viewport'),c=document.querySelector('.wizard');window.scrollTo(0,1000);c.scrollTop=1000;const r=v.getBoundingClientRect();return window.scrollY===0&&getComputedStyle(c).overflowY==='clip'&&c.scrollTop===0&&Array.from(c.querySelectorAll('button,input,select')).filter(e=>e.getClientRects().length).every(e=>{const b=e.getBoundingClientRect();return b.top>=r.top-2&&b.bottom<=r.bottom+2&&b.left>=r.left-2&&b.right<=r.right+2})}"""),(w,h,page.locator(".wizard").inner_text())
        wizard_fit();page.get_by_label("Nom du rendez-vous").fill("Test fictif");click("Continuer");wizard_fit();click("Continuer");wizard_fit();click("Continuer");wizard_fit()
        nav("Aujourd’hui");settled()
    print("PASS",ENGINE,"natural swipe directions with two-panel motion, slot tap and swipe return, fixed week and all wizard steps at five viewports",flush=True)
    exit_button=page.locator(".focus-exit")
    exit_button.click();expect(page.locator(".focus-display")).to_be_visible()
    page.reload(wait_until="domcontentloaded");expect(page.locator(".focus-display")).to_be_visible()
    for w,h in [(390,844),(844,390),(1024,600),(1180,820)]:
        page.set_viewport_size({"width":w,"height":h});lock_check()
    r=exit_button.bounding_box();page.mouse.move(r["x"]+r["width"]/2,r["y"]+r["height"]/2);page.mouse.down()
    page.clock.run_for(1600);expect(exit_button).to_have_attribute("data-ready","true");page.mouse.up()
    expect(page.locator("header.bar")).to_be_visible();expect(page.locator(".focus-display")).to_have_count(0)
    print("PASS",ENGINE,"full display uses extra height, survives reload, ignores tap, exits only after sustained press",flush=True)
    click("Famille");click("Paramètres");setting("configuration")
    assert page.locator(".family.page-settings .content").evaluate("e=>['auto','scroll'].includes(getComputedStyle(e).overflowY)")
    click("Activer le mode mural");lock_check();click("Quitter le mode mural")
    click("Famille");click("Rappels")
    page.get_by_role("button",name="Modifier Kinésithérapeute").click()
    dialog=page.get_by_role("dialog",name="Modifier rendez-vous")
    if dialog.get_by_role("button",name="‹ Date et heure").is_visible():dialog.get_by_role("button",name="‹ Date et heure").click()
    dialog.get_by_label("Heure du rendez-vous",exact=True).select_option("13")
    dialog.get_by_label("Minutes du rendez-vous",exact=True).select_option("00")
    if dialog.get_by_role("button",name="Durée, lieu et rappels ›").is_visible():dialog.get_by_role("button",name="Durée, lieu et rappels ›").click()
    dialog.get_by_label("Délais de rappel",exact=True).select_option("custom");dialog.get_by_role("button",name="＋ 3 h",exact=True).click()
    dialog.get_by_role("button",name="Enregistrer",exact=True).click()
    assert page.evaluate("""()=>{const e=JSON.parse(localStorage.getItem('journy-beta-v091')).events.find(e=>e.id==='b');return e.time==='13:00'&&e.reminderLeads.includes(180)}""")
    print("PASS",ENGINE,"senior and wall scroll lock, settings scroll, exact appointment time and custom reminder",flush=True)
    click("Paramètres");setting("reminders");page.get_by_label("Type de rappel",exact=True).select_option("sound");page.get_by_label("Sonnerie",exact=True).select_option("chime")
    # 3h before 13:00. No dismissal when appointment time arrives.
    click("Senior");page.clock.fast_forward(2*60*60*1000)
    reminder=page.get_by_role("dialog",name="Rappel de rendez-vous");expect(reminder).to_contain_text("Kinésithérapeute",timeout=15000)
    page.clock.run_for(3000);before=page.evaluate("window.__alarm.started");assert before>=3,before
    page.keyboard.press("Escape");expect(reminder).to_be_visible()
    page.clock.run_for(3000);assert page.evaluate("window.__alarm.started")>before
    page.clock.fast_forward(3*60*60*1000);expect(reminder).to_be_visible()
    reminder.get_by_role("button",name="J’ai bien compris").click();expect(reminder).to_have_count(0)
    stopped=page.evaluate("window.__alarm.started");page.clock.run_for(8000);assert page.evaluate("window.__alarm.started")==stopped
    print("PASS",ENGINE,"repeating local alarm remains until acknowledgment, Escape ignored and all tones stop",flush=True)
    # Combined mode: speech first, then alarm; cancel and voice failure must not leak callbacks.
    click("Famille");click("Paramètres");setting("reminders")
    page.get_by_label("Type de rappel",exact=True).select_option("combined");page.get_by_label("Sonnerie",exact=True).select_option("bell")
    click("Rappels")
    count=page.evaluate("window.__alarm.started");click("Tester un rappel")
    expect(reminder).to_be_visible()
    assert page.evaluate("window.__speech.length")>=1
    assert page.evaluate("window.__alarm.started")==count
    page.evaluate("window.__speech.at(-1).onend()")
    page.clock.run_for(3000);assert page.evaluate("window.__alarm.started")>count
    reminder.get_by_role("button",name="J’ai bien compris").click()
    expect(reminder).to_have_count(0)
    count=page.evaluate("window.__alarm.started")
    speech_count=page.evaluate("window.__speech.length")
    page.clock.run_for(3000)
    assert page.evaluate("window.__alarm.started")==count,("previous alarm restarted after acknowledgment",count,page.evaluate("window.__alarm"))
    click("Tester un rappel")
    expect(reminder).to_be_visible()
    assert page.evaluate("window.__speech.length")==speech_count+1,("missing new speech",speech_count,page.evaluate("window.__speech.length"))
    assert page.evaluate("window.__alarm.started")==count,("alarm started before speech completed",count,page.evaluate("window.__alarm"))
    page.evaluate("window.__lateSpeechEnd=window.__speech.at(-1).onend;window.__lateSpeechError=window.__speech.at(-1).onerror;window.__voiceTrace.push({kind:'before-ack',at:Date.now()})")
    reminder.get_by_role("button",name="J’ai bien compris").click()
    expect(reminder).to_have_count(0)
    assert page.evaluate("window.__alarm.started")==count,("alarm started during acknowledgment",count,page.evaluate("window.__alarm"),page.evaluate("window.__voiceTrace"))
    page.evaluate("window.__lateSpeechEnd();window.__lateSpeechError({error:'not-allowed'})");page.clock.run_for(46000)
    assert page.evaluate("window.__alarm.started")==count,("late speech callback restarted alarm",count,page.evaluate("window.__alarm"),page.locator("body").inner_text()[:1000])
    click("Tester un rappel");page.evaluate("window.__speech.at(-1).onend()");reminder.get_by_role("button",name="J’ai bien compris").click();page.clock.run_for(3000)
    assert page.evaluate("window.__alarm.started")==count,("handoff was not canceled",page.evaluate("window.__alarm"))
    click("Tester un rappel");page.evaluate("window.__speech.at(-1).onerror({error:'not-allowed'})");page.clock.run_for(3000)
    assert page.evaluate("window.__alarm.started")>count
    reminder.get_by_role("button",name="J’ai bien compris").click()
    print("PASS",ENGINE,"combined speech then alarm, cancellation ignores late callback, speech failure falls back to tone",flush=True)
    click("Senior")
    # Verify a real waiting worker is discovered without the settings button.
    page.clock.run_for(1000)
    page.evaluate("async()=>await navigator.serviceWorker.ready")
    sw=Path(__file__).resolve().parents[1]/"dist"/"sw.js";original=sw.read_text()
    try:
        changed=re.sub(r"journy-beta-shell-[0-9a-f]{20}","journy-beta-shell-senior-auto-update-fixture",original,count=1)
        assert changed!=original
        sw.write_text(changed+"\n// isolated automatic update fixture\n")
        page.clock.fast_forward(65000)
        popup=page.get_by_role("dialog",name="Mise à jour de Journy")
        expect(popup).to_be_visible(timeout=45000)
        popup.get_by_role("button",name="Plus tard").click()
        click("Mise à jour disponible")
        expect(popup).to_be_visible()
        page.evaluate("window.__oldJournyDocument=true")
        # Synchronize with the actual replacement document rather than reading a context while it is being destroyed.
        with page.expect_navigation(wait_until="domcontentloaded",timeout=45000):
            popup.get_by_role("button",name="Mettre à jour",exact=True).click()
        expect(page.locator("header.bar")).to_be_visible(timeout=30000)
        assert page.evaluate("window.__oldJournyDocument!==true")
        assert page.evaluate("""()=>JSON.parse(localStorage.getItem('journy-beta-v091')).events.find(e=>e.id==='b').reminderLeads.includes(180)""")
        print("PASS",ENGINE,"automatic update popup, defer, apply, actual reload and preserved event",flush=True)
    finally:sw.write_text(original)
    ctx.close();browser.close()
