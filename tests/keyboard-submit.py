"""Browser-level native form and IME action contract; not physical Lenovo/iPad testing."""
import os
from datetime import datetime
from playwright.sync_api import sync_playwright,expect
engine=os.environ["JOURNY_BROWSER"];url=os.environ["JOURNY_TEST_URL"]
with sync_playwright() as p:
    browser=getattr(p,engine).launch()
    page=browser.new_context(viewport={"width":1024,"height":768},has_touch=True).new_page()
    # Fix the clock outside reminder windows; the test must exercise the native form, not a live reminder overlay.
    page.clock.set_fixed_time(datetime.fromisoformat("2026-11-30T09:00:00+00:00"))
    page.goto(url,wait_until="domcontentloaded")
    def nav(name):
        page.locator(".senior-bottom-nav").get_by_role("button",name=name,exact=True).click()
        page.wait_for_function("()=>!document.querySelector('[data-slide-preview]')")
    def click(name):page.get_by_role("button",name=name,exact=True).click()
    def form():return page.locator("form#appointment-title-form")
    def title():return form().get_by_label("Nom du rendez-vous")
    def day():expect(page.get_by_role("heading",name="Quel jour ?",exact=True)).to_be_visible()
    nav("Ajouter")
    expect(form()).to_be_visible()
    expect(title()).to_have_attribute("enterkeyhint","go")
    assert form().locator("button[type=submit]").count()==1
    assert form().locator("button:not([type])").count()==0
    # Native implicit submission, with blank input, must not advance.
    title().press("Enter")
    expect(form()).to_be_visible()
    expect(form().get_by_role("status")).to_contain_text("Indiquez le nom")
    # Presets must not submit or skip an intermediate step.
    click("Kiné")
    expect(title()).to_have_value("Kiné")
    expect(form()).to_be_visible()
    # An IME may submit without generating a keydown event.
    title().fill("Kiné natif fictif")
    page.evaluate("""()=>{const f=document.querySelector('#appointment-title-form');window.__nativeSubmits=0;f.addEventListener('submit',()=>window.__nativeSubmits++);f.requestSubmit()}""")
    day()
    assert page.evaluate("window.__nativeSubmits")==1
    click("Retour");expect(title()).to_have_value("Kiné natif fictif")
    # The current input value must be read even if an IME omitted an input event.
    title().evaluate("(el)=>{el.value='Texte IME fictif';el.form.requestSubmit()}")
    day();click("Retour");expect(title()).to_have_value("Texte IME fictif")
    # Native physical Enter and the visible button share the same submit path.
    title().fill("Entrée fictive");title().press("Enter");day()
    click("Retour");expect(title()).to_have_value("Entrée fictive")
    click("Continuer");day()
    expect(page.get_by_role("heading",name="À quelle heure ?",exact=True)).to_have_count(0)
    click("Retour");click("Retour")
    expect(page.locator(".shell.page-today")).to_be_visible()
    print("PASS",engine,"native submit, IME hint go, no keydown required, latest value preserved, empty/preset/return and visible button, no skipped step",flush=True)
    browser.close()
