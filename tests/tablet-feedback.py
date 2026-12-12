"""Tablet feedback: browser-level simulated keyboard height, not a physical keyboard."""
import os
from playwright.sync_api import sync_playwright,expect
engine=os.environ["JOURNY_BROWSER"];url=os.environ["JOURNY_TEST_URL"]
with sync_playwright() as p:
    browser=getattr(p,engine).launch()
    ctx=browser.new_context(viewport={"width":1024,"height":768},has_touch=True)
    page=ctx.new_page()
    page.add_init_script("Object.defineProperty(window,'SpeechRecognition',{value:undefined,configurable:true});Object.defineProperty(window,'webkitSpeechRecognition',{value:undefined,configurable:true})")
    page.goto(url,wait_until="domcontentloaded")
    def click(name):page.get_by_role("button",name=name,exact=True).click()
    def nav(name):page.locator(".senior-bottom-nav").get_by_role("button",name=name,exact=True).click()
    click("Activer l’affichage plein écran")
    nav("Ma semaine")
    page.wait_for_function("()=>!document.querySelector(\'[data-slide-preview]\')")
    expect(page.locator(".cal-head.today-head .daytag")).to_have_text("Aujourd’hui")
    assert page.evaluate("""()=>{const t=document.querySelector('.today-head .daytag'),p=t.parentElement.getBoundingClientRect(),r=t.getBoundingClientRect();return r.top>=p.top-1&&r.bottom<=p.bottom+1&&t.scrollWidth<=t.clientWidth+1}"""),"Today's label clipped"
    assert page.locator(".cal-axis span").first.inner_text()=="08h"
    assert page.locator(".cal-axis span").last.inner_text()=="19h"
    nav("Ajouter")
    page.wait_for_function("()=>!document.querySelector(\'[data-slide-preview]\')")
    click("Dicter le rendez-vous")
    title=page.get_by_label("Nom du rendez-vous")
    expect(title).to_be_focused()
    expect(page.get_by_role("status").filter(has_text="Utilisez le micro de votre clavier")).to_be_visible()
    title.fill("Kiné fictif")
    page.set_viewport_size({"width":1024,"height":400})
    expect(page.locator("html")).to_have_attribute("data-title-keyboard","open")
    assert page.evaluate("""()=>{const t=document.querySelector('#draftTitle'),r=t.getBoundingClientRect();return r.width>400&&r.top>=0&&r.bottom<=innerHeight}""")
    expect(page.locator(".wizard .choices")).not_to_be_visible()
    title.press("Enter")
    expect(page.get_by_role("heading",name="Quel jour ?",exact=True)).to_be_visible()
    expect(page.locator("html")).not_to_have_attribute("data-title-keyboard","open")
    page.set_viewport_size({"width":1024,"height":768})
    print("PASS",engine,"today label, 8–20 grid, unsupported dictation keyboard focus, compact editor and Enter advances",flush=True)
    # Reopening with saved immersive and visual-focus preferences must request native
    # fullscreen only from the first safe click, not from load.
    other=browser.new_context(viewport={"width":1024,"height":768},has_touch=True)
    reopened=other.new_page()
    reopened.add_init_script("localStorage.setItem('journy-display-focus-v1','on');localStorage.setItem('journy-tablet-display-v1',JSON.stringify({immersive:true,landscape:false}))")
    reopened.goto(url,wait_until="domcontentloaded")
    expect(reopened.locator(".focus-display")).to_be_visible()
    assert reopened.evaluate("()=>!document.fullscreenElement"),"Fullscreen captured without gesture"
    if reopened.evaluate("()=>document.fullscreenEnabled===true"):
        reopened.locator(".bento-clock").click()
        reopened.wait_for_function("()=>!!document.fullscreenElement",timeout=10000)
        print("PASS",engine,"immersive restored on first safe gesture, not at load",flush=True)
    other.close()
    browser.close()
