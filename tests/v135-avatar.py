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
                removed=page.evaluate("""()=>{const saved=[];function scan(s){for(let i=s.cssRules.length-1;i>=0;i--){const r=s.cssRules[i];if(r.cssRules)scan(r);else if(r.selectorText?.includes('.rotating-note')&&(r.style.position==='absolute'&&r.selectorText.includes('.event-portraits')||r.style.paddingInlineEnd||r.selectorText.includes('.message-author')&&(r.style.minHeight==='25px'||r.style.textOverflow==='ellipsis'||r.style.maxWidth.includes('clamp')||r.style.aspectRatio==='1'))){saved.push([s,i,r.cssText]);s.deleteRule(i)}}}for(const s of document.styleSheets){try{scan(s)}catch{}}window.__removed=saved;return saved.length}""")
                assert removed>=4,removed
                before=note.evaluate(measure)
                key=f"{engine}-{w}x{h}-{label}-{'photo' if photo else 'initial'}"
                note.screenshot(path=str(out/(key+"-before.png")),animations="disabled")
                page.evaluate("()=>{for(const [s,i,t] of window.__removed.reverse())s.insertRule(t,i)}")
                note.screenshot(path=str(out/(key+"-after.png")),animations="disabled")
                results.append(dict(case=key,before=before,after=after))
    (out/"measurements.json").write_text(json.dumps(results,indent=2))
    failures=[r["case"] for r in results if r["after"]["card"]["h"]>r["before"]["card"]["h"]+1 or r["after"]["avatar"]["right"]>r["after"]["card"]["right"]+1 or r["after"]["avatar"]["bottom"]>r["after"]["card"]["bottom"]+1 or r["after"]["avatar"]["x"]<r["after"]["message"]["right"]-1 or r["after"]["scroll"]>r["after"]["client"]+1]
    assert not failures,failures
