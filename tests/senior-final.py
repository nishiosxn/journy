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
    # A tap on an appointment now reads it without opening an editor.
    expect(page.locator(".day-pages button.event").first).to_be_visible()
    expect(page.locator(".day-pages .event.next")).to_contain_text(re.compile(r"Dans \d"))
    page.locator(".day-pages button.event").first.click()
    assert page.evaluate("window.__speech.length")>=1
    assert page.evaluate("window.__speech.at(-1).text").strip()
    expect(page.locator(".appointment-overlay")).to_have_count(0)
    expect(page.locator(".speech-status")).to_have_count(0)
    page.evaluate("window.__speech.at(-1).onend()")
    expect(page.locator(".speech-status")).to_have_count(0)
    print("PASS",ENGINE,"appointment tap reads locally and next appointment displays countdown",flush=True)
    # Shuffle without replacement; keep the active photo on navigation, including a passive swipe preview.
    album=page.locator(".album-picture[data-photo-key]")
    first_photo=album.get_attribute("data-photo-key")
    page.locator('.senior-bottom-nav button[data-gift-nav="week"]').tap()
    expect(page.locator(".focus-display.page-week")).to_be_visible()
    expect(page.locator("[data-slide-ghost]")).to_have_count(0)
    page.locator('.senior-bottom-nav button[data-gift-nav="today"]').tap()
    expect(page.locator("[data-slide-ghost]")).to_have_count(0)
    expect(album).to_have_attribute("data-photo-key",first_photo)
    # Start just after a page return, so every simulated interval is a complete slot.
    seen=[first_photo]
    for _ in range(2):
        page.clock.fast_forward(60000)
        seen.append(album.get_attribute("data-photo-key"))
    assert len(set(seen))==3,seen
    page.clock.fast_forward(60000)
    assert album.get_attribute("data-photo-key")!=seen[-1],seen
    print("PASS",ENGINE,"photo shuffle without replacement and same photo after navigation",flush=True)
    # Real touch tap opens and closes the photo frame; its clock is independent of the dashboard.
    page.locator(".album-open").tap();expect(page.get_by_role("dialog",name="Cadre photo plein écran")).to_be_visible()
    expect(page.locator(".photo-frame-weekday")).to_have_text("jeudi")
    expect(page.locator(".photo-frame-time")).to_have_text(re.compile(r"08:0[34]"))
    expect(page.locator(".photo-frame-date")).to_have_text("3 décembre")
    assert page.locator(".photo-frame").evaluate("e=>getComputedStyle(e).animationName==='photo-frame-in'&&e.getAnimations().length>0")
    expect(page.locator(".photo-frame")).to_have_attribute("data-photo-zoom","false")
    assert page.locator(".photo-frame-current svg").evaluate("e=>getComputedStyle(e).animationName==='none'&&getComputedStyle(e).transform==='none'")
    assert page.locator(".photo-frame-current").evaluate("e=>getComputedStyle(e).animationName==='photo-frame-fade'")
    page.screenshot(path=f"tests/settings-photos-{ENGINE}-photo-frame.png",animations="disabled")
    page.locator(".photo-frame-close").tap();expect(page.locator(".photo-frame")).to_have_count(0)
    expect(page.locator(".focus-display.page-today")).to_be_visible()
    page.emulate_media(reduced_motion="reduce")
    page.locator(".album-open").tap();expect(page.locator(".photo-frame")).to_be_visible()
    assert page.locator(".photo-frame").evaluate("e=>getComputedStyle(e).animationName==='none'")
    page.locator(".photo-frame-close").tap();expect(page.locator(".photo-frame")).to_have_count(0)
    page.emulate_media(reduced_motion="no-preference")
    # Finger direction matches physical tab positions; two real panels animate in opposite directions.
    def swipe(selector,dx,dy=0):
        page.locator(selector).evaluate("""(el,{dx,dy})=>{const x=innerWidth/2,y=innerHeight/2;const t=(a,b)=>({identifier:1,clientX:a,clientY:b});const fire=(name,touches,changed)=>{const e=new Event(name,{bubbles:true,cancelable:true});Object.defineProperties(e,{touches:{value:touches},changedTouches:{value:changed}});el.dispatchEvent(e)};fire('touchstart',[t(x,y)],[t(x,y)]);fire('touchmove',[t(x+dx,y+dy)],[t(x+dx,y+dy)]);fire('touchend',[],[t(x+dx,y+dy)])}""",{"dx":dx,"dy":dy})
    def active(selector):return page.locator(".senior-slide-page:not([data-slide-ghost]) "+selector)
    def nav(name):page.locator(".senior-bottom-nav").get_by_role("button",name=name,exact=True).click()
    def settled():
        expect(page.locator("[data-slide-ghost]")).to_have_count(0,timeout=5000)
    def sliding(direction):
        assert page.evaluate("""dir=>{const v=document.querySelector('.senior-slide-viewport'),g=v?.querySelector('[data-slide-ghost]'),n=v?.querySelector('.senior-slide-page:not([data-slide-ghost])');return v?.dataset.slideDirection===dir&&g?.inert&&g.getAnimations().some(a=>a.effect.getTiming().duration===520)&&n.getAnimations().some(a=>a.effect.getTiming().duration===520)}""",direction),direction
        settled()
    page.locator('.senior-bottom-nav button[data-gift-nav="week"]').tap();expect(page.locator(".focus-display.page-week")).to_be_visible();settled()
    expect(page.locator(".appointment-overlay")).to_have_count(0)
    page.locator('.senior-bottom-nav button[data-gift-nav="today"]').tap();expect(page.locator(".focus-display.page-today")).to_be_visible();settled()
    # The CSS fallback is exercised with the native animation API disabled, not merely mocked success.
    page.evaluate("window.__nativeAnimate=Element.prototype.animate;Element.prototype.animate=undefined")
    page.locator('.senior-bottom-nav button[data-gift-nav="week"]').tap()
    expect(page.locator(".focus-display.page-week")).to_be_visible()
    expect(page.locator("[data-slide-ghost]")).to_have_count(1)
    settled()
    page.locator('.senior-bottom-nav button[data-gift-nav="today"]').tap();settled()
    page.evaluate("()=>{Element.prototype.animate=window.__nativeAnimate}")
    # Pause midway, reverse the finger, then release a short gesture. Both panels must move pixel-for-pixel.
    partial=page.locator(".rc32-today").evaluate("""el=>{const x=innerWidth/2,y=innerHeight/2,t=a=>({identifier:1,clientX:x+a,clientY:y});const fire=(name,a,end=false)=>{const e=new Event(name,{bubbles:true,cancelable:true});Object.defineProperties(e,{touches:{value:end?[]:[t(a)]},changedTouches:{value:[t(a)]}});el.dispatchEvent(e)};const measure=()=>{const v=document.querySelector('.senior-slide-viewport'),a=v.querySelector('.senior-slide-page:not([data-slide-preview])'),b=v.querySelector('[data-slide-preview]');return {x:a.getBoundingClientRect().left-v.getBoundingClientRect().left,edge:b?.getBoundingClientRect().right-v.getBoundingClientRect().left,inert:b?.inert,page:b?.dataset.seniorPage}};fire('touchstart',0);fire('touchmove',120);const first=measure();fire('touchmove',40);const second=measure();fire('touchend',40,true);return {first,second}}""")
    assert partial["first"]["inert"] and partial["first"]["page"]=="week" and abs(partial["first"]["x"]-120)<2 and abs(partial["first"]["edge"]-120)<2,partial
    assert abs(partial["second"]["x"]-40)<2 and abs(partial["second"]["edge"]-40)<2,partial
    expect(page.locator(".focus-display.page-today")).to_be_visible()
    expect(page.locator("[data-slide-preview]")).to_have_count(0,timeout=5000)
    assert abs(page.locator(".senior-slide-page").evaluate("e=>e.getBoundingClientRect().left-e.parentElement.getBoundingClientRect().left"))<2
    print("PASS",ENGINE,"adjacent real page tracks finger and reversed short gesture animates back",flush=True)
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
    # At tablet size each hour is centered in its corresponding slot, controls are large.
    page.set_viewport_size({"width":1024,"height":768})
    nav("Ma semaine");settled()
    assert page.evaluate("""()=>{const a=[...document.querySelectorAll('.cal-axis span')],s=[...document.querySelector('.cal-lane').querySelectorAll('.cal-slot')];return a.length===s.length&&a.every((e,i)=>{const x=e.getBoundingClientRect(),y=s[i].getBoundingClientRect();return Math.abs(x.top+x.height/2-y.top-y.height/2)<2&&parseFloat(getComputedStyle(e).fontSize)>=14})}""")
    assert active(".weekhead button[aria-label='Semaine précédente']").bounding_box()["width"]>=48
    expect(active(".week-range")).to_contain_text("Semaine du")
    page.screenshot(path=f"tests/settings-photos-{ENGINE}-1024-week.png")
    nav("Aujourd’hui");settled()
    click("Écouter ma journée")
    expect(page.locator(".speech-status")).to_have_count(0)
    expect(page.get_by_role("button",name="Arrêter la lecture",exact=True)).to_be_visible()
    page.evaluate("window.__speech.at(-1).onend()")
    expect(page.locator(".speech-status")).to_have_count(0)
    expect(page.get_by_role("button",name="Écouter ma journée",exact=True)).to_be_visible()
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
    nav("Ma semaine");settled()
    page.clock.fast_forward(121000);expect(page.locator(".focus-display.page-today")).to_be_visible();settled()
    print("PASS",ENGINE,"idle week automatically returns to Today",flush=True)
    exit_button=page.locator(".focus-exit")
    exit_button.click();expect(page.locator(".focus-display")).to_be_visible()
    page.reload(wait_until="domcontentloaded");expect(page.locator(".focus-display")).to_be_visible()
    for w,h in [(390,844),(844,390),(1024,600),(1024,768),(1180,820)]:
        page.set_viewport_size({"width":w,"height":h});lock_check()
        for name in ("Ma semaine","Ajouter","Aujourd’hui"):
            nav(name);settled()
            assert page.evaluate("""()=>{const r=document.querySelector('.focus-exit').getBoundingClientRect(),n=document.querySelector('.senior-bottom-nav button:last-child').getBoundingClientRect();return Math.abs(r.top+r.height/2-n.top-n.height/2)<1&&r.left>=n.right&&r.bottom<=innerHeight&&r.right<=innerWidth}"""),(w,h,name,"centered focus exit")
        if w==1180:page.screenshot(path=f"tests/settings-photos-{ENGINE}-focus-exit-centered.png")
    r=exit_button.bounding_box();page.mouse.move(r["x"]+r["width"]/2,r["y"]+r["height"]/2);page.mouse.down()
    page.clock.run_for(1600);expect(exit_button).to_have_attribute("data-ready","true");page.mouse.up()
    expect(page.locator("header.bar")).to_be_visible();expect(page.locator(".focus-display")).to_have_count(0)
    print("PASS",ENGINE,"full display uses extra height, survives reload, ignores tap, exits only after sustained press",flush=True)
    click("Famille");click("Paramètres");setting("configuration")
    assert page.locator(".family.page-settings .content").evaluate("e=>['auto','scroll'].includes(getComputedStyle(e).overflowY)")
    # The photo zoom preference is local, off by default, persists, and does not remove other animations.
    click("Paramètres");setting("comfort")
    zoom=page.get_by_label("Zoom automatique des photos",exact=True)
    expect(zoom).not_to_be_checked();zoom.check()
    click("Senior");page.locator(".album-open").tap()
    expect(page.locator(".photo-frame")).to_have_attribute("data-photo-zoom","true")
    assert page.locator(".photo-frame-current svg").evaluate("""e=>{const a=e.getAnimations().find(a=>a.animationName==='photo-frame-drift');if(!a)return false;const k=a.effect.getKeyframes();return a.effect.getTiming().duration===60000&&k[0].transform.includes('1.075')}""")
    page.locator(".photo-frame-close").tap();expect(page.locator(".photo-frame")).to_have_count(0)
    page.reload(wait_until="domcontentloaded")
    click("Famille");click("Paramètres");setting("comfort")
    expect(zoom).to_be_checked();zoom.uncheck()
    click("Senior");page.reload(wait_until="domcontentloaded");page.locator(".album-open").tap()
    expect(page.locator(".photo-frame")).to_have_attribute("data-photo-zoom","false")
    assert page.locator(".photo-frame-current svg").evaluate("e=>getComputedStyle(e).animationName==='none'")
    assert page.locator(".photo-frame").evaluate("e=>getComputedStyle(e).animationName==='photo-frame-in'")
    assert page.locator(".photo-frame-current").evaluate("e=>getComputedStyle(e).animationName==='photo-frame-fade'")
    old_photo=page.locator(".photo-frame-current").get_attribute("data-photo-key")
    page.clock.fast_forward(60000)
    assert page.locator(".photo-frame-current").get_attribute("data-photo-key")!=old_photo
    assert page.locator(".photo-frame-current svg").evaluate("e=>getComputedStyle(e).animationName==='none'")
    page.locator(".photo-frame-close").tap();expect(page.locator(".photo-frame")).to_have_count(0)
    click("Famille");click("Paramètres");setting("configuration")
    print("PASS",ENGINE,"photo zoom off by default, reversible, survives reload and preserves rotation and other animations",flush=True)
    # The weekday banner is a device-local color-only preference.
    banner=page.get_by_label("Bandeau vert du jour",exact=True)
    expect(banner).to_be_checked();banner.uncheck()
    click("Senior");expect(page.locator(".bento-clock")).to_have_attribute("data-day-banner","false")
    page.set_viewport_size({"width":1024,"height":768})
    def clock_geometry():
        return page.locator(".bento-clock").evaluate("""e=>[...e.children].map(c=>{const r=c.getBoundingClientRect();return [r.x,r.y,r.width,r.height]})""")
    plain_geometry=clock_geometry()
    page.screenshot(path=f"tests/settings-photos-{ENGINE}-clock-plain.png",animations="disabled")
    page.reload(wait_until="domcontentloaded");expect(page.locator(".bento-clock")).to_have_attribute("data-day-banner","false")
    click("Famille");click("Paramètres");setting("configuration")
    expect(banner).not_to_be_checked();banner.check()
    click("Senior");expect(page.locator(".bento-clock")).to_have_attribute("data-day-banner","true")
    assert clock_geometry()==plain_geometry
    page.screenshot(path=f"tests/settings-photos-{ENGINE}-clock-banner.png",animations="disabled")
    for w,h in [(390,844),(844,390),(1024,600),(1024,768),(1180,820)]:
        page.set_viewport_size({"width":w,"height":h})
        assert page.locator(".bento-clock").evaluate("""e=>{const r=e.getBoundingClientRect(),a=[...e.children];return a.every(c=>{const b=c.getBoundingClientRect();return b.top>=r.top-1&&b.bottom<=r.bottom+1&&c.scrollWidth<=c.clientWidth+1})&&a.every((c,i)=>!i||c.getBoundingClientRect().top>=a[i-1].getBoundingClientRect().bottom-1)}"""),(w,h,"clock containment")
    click("Famille");click("Paramètres");setting("configuration")
    # Device-local options preserve manual theme and detailed calendar.
    page.get_by_label("Vue semaine simplifiée",exact=True).check()
    page.get_by_label("Début du mode nuit",exact=True).fill("07:00")
    page.get_by_label("Fin du mode nuit",exact=True).fill("09:00")
    assert page.locator("body").get_attribute("data-theme")=="light"
    click("Senior");expect(page.locator("body")).to_have_attribute("data-theme","dark")
    nav("Ma semaine");settled()
    expect(page.locator(".simple-week")).to_be_visible()
    assert page.locator(".simple-week-days button").count()==7
    for w,h in [(390,844),(844,390),(1024,600)]:
        page.set_viewport_size({"width":w,"height":h})
        assert page.evaluate("""()=>{const s=document.querySelector('.simple-week'),v=document.querySelector('.senior-slide-viewport');return s.getBoundingClientRect().bottom<=v.getBoundingClientRect().bottom+1&&getComputedStyle(s).overflowY==='clip'&&s.scrollTop===0}""")
    nav("Aujourd’hui");settled();click("Famille");click("Paramètres");setting("configuration")
    page.get_by_label("Vue semaine simplifiée",exact=True).uncheck()
    page.get_by_label("Début du mode nuit",exact=True).fill("21:00")
    page.get_by_label("Fin du mode nuit",exact=True).fill("07:00")
    print("PASS",ENGINE,"simplified week fits small screens and night theme is device-local",flush=True)
    click("Activer le mode mural");lock_check();click("Quitter le mode mural")
    click("Famille");click("Rappels")
    page.get_by_role("button",name="Modifier Kinésithérapeute").click()
    dialog=page.get_by_role("dialog",name="Modifier rendez-vous")
    if dialog.get_by_role("button",name="‹ Date et heure").is_visible():dialog.get_by_role("button",name="‹ Date et heure").click()
    dialog.get_by_label("Heure du rendez-vous",exact=True).select_option("13")
    dialog.get_by_label("Minutes du rendez-vous",exact=True).select_option("00")
    expect(dialog.get_by_label("Unité de durée")).to_be_visible()
    dialog.get_by_label("Délais de rappel",exact=True).select_option("custom");dialog.get_by_role("button",name="＋ 3 h",exact=True).click()
    dialog.get_by_role("button",name="Enregistrer",exact=True).click()
    page.wait_for_function("""()=>{const e=JSON.parse(localStorage.getItem('journy-beta-v091')).events.find(e=>e.id==='b');return e.time==='13:00'&&e.reminderLeads.includes(180)}""")
    print("PASS",ENGINE,"senior and wall scroll lock, settings scroll, exact appointment time and custom reminder",flush=True)
    click("Paramètres");setting("reminders");page.get_by_label("Type de rappel",exact=True).select_option("sound");page.get_by_label("Sonnerie",exact=True).select_option("chime")
    # 3h before 13:00. No dismissal when appointment time arrives.
    click("Senior");page.clock.fast_forward(max(1,page.evaluate("()=>new Date().setHours(10,0,1,0)-Date.now()")))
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
    # The gift is armed locally, opens full-screen, resumes after reload and never writes an event.
    page.set_viewport_size({"width":1024,"height":768})
    click("Famille");click("Paramètres");setting("device");page.get_by_text("Sauvegarde et options avancées",exact=True).click()
    page.get_by_label("Signature",exact=True).fill("Bapt")
    click("Préparer le cadeau");expect(page.get_by_text("Cadeau prêt sur cet appareil. Passez en mode senior.",exact=True)).to_be_visible()
    before_events=page.evaluate("JSON.stringify(JSON.parse(localStorage.getItem('journy-beta-v091')).events)")
    click("Senior");gift=page.get_by_role("dialog",name=re.compile("Bonjour"))
    expect(gift).to_be_visible();expect(page.locator("header.bar")).to_have_count(0)
    def gift_capture(name,spot=False):
        card=page.locator(".gift-card")
        expect(card).to_be_visible()
        try:
            page.wait_for_function("""()=>{const e=document.querySelector('.gift-card');if(!e)return false;const r=e.getBoundingClientRect();return r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&e.scrollHeight<=e.clientHeight+1}""",timeout=5000)
        except Exception:
            page.screenshot(path=f"tests/settings-photos-{ENGINE}-gift-{name}-failure.png",animations="disabled")
            raise AssertionError((name,card.evaluate("e=>({rect:e.getBoundingClientRect().toJSON(),scroll:e.scrollHeight,client:e.clientHeight,width:innerWidth,height:innerHeight})")))
        if spot:expect(page.locator(".gift-spotlight")).to_be_visible()
        # Wait for the real spotlight rectangle, not a stale rectangle from the previous viewport.
        page.wait_for_function("""()=>{const overlay=document.querySelector('.gift-overlay'),sel=overlay?.dataset.giftTarget;if(!sel)return true;const target=document.querySelector('.shell.senior '+sel),r=target?.getBoundingClientRect(),s=overlay.querySelector('.gift-spotlight')?.getBoundingClientRect();if(!r||!r.width||!r.height)return !s;const x=Math.max(4,r.left-4),y=Math.max(4,r.top-4),right=Math.min(innerWidth-4,r.right+4),bottom=Math.min(innerHeight-4,r.bottom+4);return !!s&&Math.abs(s.left-x)<2&&Math.abs(s.top-y)<2&&Math.abs(s.right-right)<2&&Math.abs(s.bottom-bottom)<2}""",timeout=5000)
        page.wait_for_function("""()=>{const e=document.querySelector('.gift-card');return e&&e.getAnimations().every(a=>a.playState!=='running')}""",timeout=5000)
        page.screenshot(path=f"tests/settings-photos-{ENGINE}-gift-{name}.png",animations="disabled")
    gift_capture("welcome")
    expect(page.locator(".gift-overlay").get_by_role("button",name=re.compile("Écouter"))).to_have_count(0)
    speech_before=page.evaluate("window.__speech.length")
    page.add_init_script("""window.__giftSlides=[];new MutationObserver(records=>{for(const r of records){if(r.attributeName==='data-gift-sliding'&&r.target.hasAttribute('data-gift-sliding'))window.__giftSlides.push(r.target.dataset.slideDirection)}}).observe(document,{subtree:true,attributes:true,attributeFilter:['data-gift-sliding']})""")
    button("Ouvrir mon cadeau").tap();expect(page.locator(".gift-overlay")).to_have_attribute("data-gift-stage","0")
    selectors=[".bento-clock",".weather-card",".rotating-album",".daily-heading",".rotating-note",".day-list"]
    names=["01-clock","02-weather","03-photos","04-hello","05-note","06-agenda","07-today-nav","08-week-nav","09-week","10-add-nav","11-add","12-return"]
    stable_size=None
    for i in range(12):
        expect(page.locator(".gift-overlay")).to_have_attribute("data-gift-stage",str(i))
        if i<6:
            for j,sel in enumerate(selectors):
                if j<=i:expect(page.locator(".shell "+sel)).to_be_visible()
                else:expect(page.locator(".shell "+sel)).to_be_hidden()
            expect(page.locator(".senior-bottom-nav")).to_be_hidden()
        elif i in (6,7,9,11):expect(page.locator(".senior-bottom-nav")).to_be_visible()
        expect(page.locator(".gift-overlay").get_by_role("button",name=re.compile("Écouter"))).to_have_count(0)
        expect(page.locator(".gift-overlay").get_by_role("button",name="Passer la découverte")).to_have_count(0)
        gift_capture(names[i],True)
        card=page.locator(".gift-card")
        size=card.evaluate("e=>[e.offsetWidth,e.offsetHeight]")
        if i==0:stable_size=size
        else:assert size==stable_size,(i,size,stable_size)
        expect(card.locator(".gift-actions button")).to_have_count(1)
        expect(card.get_by_role("button",name="Précédent")).to_have_count(0)
        if i in (7,9,11):expect(page.locator(".gift-nav-pointer")).to_be_visible()
        if i>=6:
            expect(page.locator(".senior-bottom-nav")).to_be_visible()
            page.wait_for_function("""()=>{const p=document.querySelector('.gift-card').getBoundingClientRect(),n=document.querySelector('.senior-bottom-nav').getBoundingClientRect();return p.bottom<=n.top-1}""")
        if i==1:page.evaluate("window.__persistentGiftCard=document.querySelector('.gift-card')")
        if i>=2:assert page.evaluate("window.__persistentGiftCard===document.querySelector('.gift-card')")
        page.set_viewport_size({"width":844,"height":390});gift_capture(names[i]+"-compact")
        page.set_viewport_size({"width":1024,"height":768})
        if i==0:
            assert page.evaluate("window.__speech.length")==speech_before
            click("Suivant");page.reload(wait_until="domcontentloaded");expect(page.locator(".gift-overlay")).to_have_attribute("data-gift-stage","1")
            speech_before=page.evaluate("window.__speech.length")
        elif i in (7,9,11):
            nav_page={7:"week",9:"add",11:"today"}[i]
            target=page.locator('.senior-bottom-nav button[data-gift-nav="'+nav_page+'"]')
            expect(target).to_be_enabled();target.tap()
            if i!=11:
                expect(page.locator(".shell.page-"+nav_page)).to_be_visible()
                page.wait_for_function("()=>!document.querySelector('[data-gift-sliding]')")
        else:click("Suivant")
    expect(page.locator(".shell.page-today")).to_be_visible()
    expect(page.get_by_role("heading",name="Créé par Bapt, pour sa mamie chérie.",exact=True)).to_be_visible()
    page.wait_for_function("()=>!document.querySelector('[data-gift-sliding]')")
    assert page.evaluate("window.__giftSlides")==["right","left","right"],page.evaluate("window.__giftSlides")
    assert page.evaluate("window.__speech.length")==speech_before
    gift_capture("end");click("Découvrir mon Journy")
    expect(page.locator(".gift-overlay")).to_have_count(0);expect(page.locator(".focus-display.page-today")).to_be_visible()
    assert page.evaluate("JSON.stringify(JSON.parse(localStorage.getItem('journy-beta-v091')).events)")==before_events
    page.reload(wait_until="domcontentloaded");expect(page.locator(".focus-display.page-today")).to_be_visible();expect(page.locator(".gift-overlay")).to_have_count(0)
    print("PASS",ENGINE,"device-local gift, resumable tutorial, correct signature, no event write, persistent full screen",flush=True)
    # Re-arm a second, personalized gift without touching agenda data.
    page.evaluate("()=>{localStorage.setItem('journy-gift-v1:demo',JSON.stringify({stage:-1,signature:'Bapt',version:2,recipient:'Paul et Jeanne fictifs',address:'vous',welcome:'Cette année, nous vous avons préparé un cadeau un peu particulier.',dedication:'pour son papy et sa mamie chéris.'}))}")
    page.reload(wait_until="domcontentloaded")
    expect(page.get_by_role("heading",name="Bonjour Paul et Jeanne fictifs",exact=True)).to_be_visible()
    expect(page.get_by_text("Cette année, nous vous avons préparé un cadeau un peu particulier.",exact=True)).to_be_visible()
    button("Ouvrir notre cadeau").tap()
    expect(page.get_by_role("heading",name="Votre horloge",exact=True)).to_be_visible()
    print("PASS",ENGINE,"plural personalized gift welcome and tutorial copy",flush=True)
    ctx.close();browser.close()
