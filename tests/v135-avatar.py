from playwright.sync_api import sync_playwright
from pathlib import Path
import os,json
out=Path("avatar-proof");out.mkdir(exist_ok=True)
engine=os.environ["JOURNY_BROWSER"]
with sync_playwright() as p:
    browser=getattr(p,engine).launch()
    page=browser.new_page(service_workers="block")
    page.goto("http://127.0.0.1:4173/")
    note=page.locator(".senior .rc32-today .rotating-note").first
    note.wait_for()
    page.evaluate("document.fonts.ready")
    results=[]
    for w,h in [(1280,800),(1024,600),(390,844),(800,450)]:
        page.set_viewport_size({"width":w,"height":h})
        for label,message in [("short","Coucou Mamie !"),("long","Un très grand bonjour de toute la famille. Nous pensons à toi et te souhaitons une merveilleuse journée.")]:
            note.locator("p").evaluate("(e,t)=>e.textContent=t",message)
            avatar=note.locator(".profile-avatar").first
            avatar.wait_for()
            for photo in [False,True]:
                avatar.evaluate("""(e,photo)=>{e.replaceChildren();if(photo){const i=document.createElement('img');i.src='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="teal"/></svg>');i.style.cssText='width:100%;height:100%;object-fit:cover';e.append(i)}else e.textContent='B'}""",photo)
                measure="""e=>{const r=x=>{const b=x.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height,right:b.right,bottom:b.bottom}};return {card:r(e),avatar:r(e.querySelector('.profile-avatar')),message:r(e.querySelector('p')),kicker:r(e.querySelector('.note-kicker')),scroll:e.scrollWidth,client:e.clientWidth}}"""
                after=note.evaluate(measure)
                # Disable only the candidate CSS rules, preserving the full application.
                # Load the exact baseline stylesheet, not a heuristic CSSOM filter.
                page.evaluate("""async()=>{const css=await fetch('/baseline-avatar.css').then(r=>r.text());const links=[...document.querySelectorAll('link[rel=stylesheet]')];window.__avatarLinks=links;const style=document.createElement('style');style.id='avatar-baseline';style.textContent=css;document.head.append(style);links.forEach(l=>l.disabled=true)}""")
                before=note.evaluate(measure)
                key=f"{engine}-{w}x{h}-{label}-{'photo' if photo else 'initial'}"
                note.screenshot(path=str(out/(key+"-before.png")),animations="disabled")
                page.evaluate("()=>{document.querySelector(\'#avatar-baseline\').remove();window.__avatarLinks.forEach(l=>l.disabled=false)}")
                note.screenshot(path=str(out/(key+"-after.png")),animations="disabled")
                results.append(dict(case=key,before=before,after=after))
    (out/"measurements.json").write_text(json.dumps(results,indent=2))
    failures=[r["case"] for r in results if r["after"]["card"]["h"]>r["before"]["card"]["h"]+1 or r["after"]["avatar"]["right"]>r["after"]["card"]["right"]+1 or r["after"]["avatar"]["bottom"]>r["after"]["card"]["bottom"]+1 or r["after"]["avatar"]["right"]>r["after"]["message"]["x"]-3 or r["after"]["message"]["x"]-r["after"]["avatar"]["right"]>24 or r["after"]["avatar"]["x"]<r["after"]["card"]["x"]-1 or r["after"]["scroll"]>r["after"]["client"]+1]
    print(json.dumps(results),flush=True)
    assert not failures,failures
