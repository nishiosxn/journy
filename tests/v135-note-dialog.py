from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import os
out=Path("note-proof");out.mkdir(exist_ok=True)
long="Bonjour Mamie ! "+("Nous pensons à toi et te souhaitons une merveilleuse journée. "*25)
with sync_playwright() as p:
    browser=getattr(p,os.environ["JOURNY_BROWSER"]).launch()
    page=browser.new_page(viewport={"width":1024,"height":600},service_workers="block")
    page.goto("http://127.0.0.1:4173/")
    note=page.locator(".senior .rc32-today .rotating-note").first
    note.wait_for()
    page.evaluate("""text=>{const key='journy-beta-v091';const data=JSON.parse(localStorage.getItem(key));if(!data||!data.messages?.length)throw Error('Missing local message fixture');data.messages=data.messages.map(m=>({...m,text}));localStorage.setItem(key,JSON.stringify(data))}""",long)
    page.reload()
    expect(note.locator("p")).to_have_text(long)
    trigger=note.get_by_role("button",name="Lire le petit mot en entier")
    expect(trigger).to_be_visible()
    for w,h in [(1024,600),(390,844),(800,450)]:
        page.set_viewport_size({"width":w,"height":h})
        before=note.bounding_box()
        trigger.click()
        dialog=page.get_by_role("dialog",name="Un petit mot pour vous")
        expect(dialog).to_be_visible()
        expect(dialog.locator("p")).to_have_text(long)
        close=dialog.get_by_role("button",name="Fermer")
        expect(close).to_be_focused()
        page.screenshot(path=str(out/f"{w}x{h}-open.png"))
        close.click()
        expect(dialog).to_have_count(0)
        expect(trigger).to_be_focused()
        assert abs(note.bounding_box()["height"]-before["height"])<=1
        trigger.press("Enter")
        expect(dialog).to_be_visible()
        page.keyboard.press("Escape")
        expect(dialog).to_have_count(0)
        expect(trigger).to_be_focused()
    browser.close()
