"""Real browser capability checks; never assert physical Android/iPad system bar behavior."""
import os, json
from datetime import datetime, timezone
from playwright.sync_api import sync_playwright,expect
engine=os.environ["JOURNY_BROWSER"];url=os.environ["JOURNY_TEST_URL"]
with sync_playwright() as p:
    browser=getattr(p,engine).launch()
    ctx=browser.new_context(viewport={"width":1200,"height":800},has_touch=True)
    page=ctx.new_page()
    page.clock.set_fixed_time(datetime(2026,12,14,7,0,tzinfo=timezone.utc))
    page.goto(url,wait_until="domcontentloaded")
    def click(name):page.get_by_role("button",name=name,exact=True).click()
    def settings():
        click("Famille");click("Paramètres");page.locator("[data-setting=configuration]").click()
    settings()
    manifest=page.evaluate("async()=>await (await fetch('./manifest.webmanifest')).json()")
    assert manifest["display"]=="fullscreen" and manifest["id"]=="./?channel=v11-rc1" and manifest["orientation"]=="any",manifest
    immersive=page.get_by_label("Plein écran système permanent",exact=True)
    landscape=page.get_by_label("Verrouiller le mode paysage",exact=True)
    wake=page.get_by_label("Maintenir l’écran allumé en mode senior",exact=True)
    night=page.get_by_label("Mode nuit automatique",exact=True)
    expect(immersive).not_to_be_checked()
    landscape.check();wake.uncheck();night.check()
    page.get_by_label("Début du mode nuit",exact=True).fill("22:30")
    page.get_by_label("Fin du mode nuit",exact=True).fill("06:45")
    click("Essayer le plein écran système")
    expect(immersive).to_be_checked()
    page.wait_for_timeout(500)
    actual=page.evaluate("""()=>({fullscreen:!!(document.fullscreenElement||document.webkitFullscreenElement),supported:!!document.documentElement.requestFullscreen,orientation:screen.orientation?.type||null})""")
    print("TABLET_NATIVE_CAPABILITY",engine,json.dumps(actual),flush=True)
    if actual["fullscreen"]:
        click("Quitter le plein écran système")
        page.wait_for_function("()=>!(document.fullscreenElement||document.webkitFullscreenElement)")
    else:
        expect(page.locator("section").filter(has=page.get_by_role("heading",name="Écran et orientation")).get_by_role("status")).not_to_have_text("")
    page.reload(wait_until="domcontentloaded")
    expect(page.locator(".shell")).to_be_visible()
    assert page.evaluate("()=>!document.fullscreenElement"),"No native API request without activation"
    settings()
    expect(immersive).to_be_checked();expect(landscape).to_be_checked();expect(wake).not_to_be_checked()
    expect(page.get_by_label("Début du mode nuit",exact=True)).to_have_value("22:30")
    expect(page.get_by_label("Fin du mode nuit",exact=True)).to_have_value("06:45")
    if actual["fullscreen"]:
        page.wait_for_function("()=>!!(document.fullscreenElement||document.webkitFullscreenElement)")
        print("PASS",engine,"system fullscreen restored while navigating to family settings",flush=True)
    assert page.evaluate("""()=>{const t=JSON.parse(localStorage.getItem('journy-tablet-display-v1'));return t.immersive===true&&t.landscape===true&&localStorage.getItem('journy-beta-wake')==='off'}""")
    immersive.uncheck();landscape.uncheck();wake.check()
    click("Senior")
    click("Activer l’affichage plein écran")
    expect(page.locator(".focus-display")).to_be_visible()
    assert page.evaluate("()=>!document.fullscreenElement"),"Visual focus must work independently"
    print("PASS",engine,"immersive manifest, optional native capability, local orientation/wake/night persistence, independent visual focus",flush=True)
    browser.close()
