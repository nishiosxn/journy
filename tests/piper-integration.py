"""Real integrated PWA/worker/audio proof with fictional local data."""
import os, json
from playwright.sync_api import sync_playwright, expect
engine=os.environ["JOURNY_BROWSER"]
url=os.environ["JOURNY_TEST_URL"]
with sync_playwright() as p:
    browser=getattr(p,engine).launch()
    ctx=browser.new_context(viewport={"width":1024,"height":768},has_touch=True)
    page=ctx.new_page()
    page.add_init_script("""window.__piperStarts=0;window.__nativeSpeech=[];const C=window.AudioBufferSourceNode;if(C){const start=C.prototype.start;C.prototype.start=function(...args){window.__piperStarts++;return start.apply(this,args)}}window.SpeechSynthesisUtterance=function(text){this.text=text};Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{getVoices(){return [{name:'Voix fictive',voiceURI:'local',lang:'fr-FR',localService:true,default:true}]},speak(u){window.__nativeSpeech.push(u.text);u.onstart?.();setTimeout(()=>u.onend?.(),50)},cancel(){}}})""")
    page.on("pageerror",lambda e: print("PAGE ERROR",e,flush=True))
    page.on("console",lambda m: print("BROWSER",m.type,m.text,flush=True) if m.type=="error" else None)
    page.goto(url,wait_until="domcontentloaded")
    def click(name):page.get_by_role("button",name=name,exact=True).click()
    def settings():
        click("Famille");click("Paramètres");page.locator("[data-setting=comfort]").click()
    page.wait_for_function("()=>!!navigator.serviceWorker.controller",timeout=60000)
    settings()
    click("Installer Piper")
    expect(page.get_by_label("Utiliser Piper",exact=True)).to_be_checked(timeout=180000)
    assert page.evaluate("""async()=>{const c=await caches.open('journy-piper-assets-v1');const keys=await c.keys();return keys.length>5&&keys.every(k=>new URL(k.url).pathname.includes('/piper/'))}""")
    size=page.evaluate("""async()=>{const c=await caches.open('journy-piper-assets-v1');const keys=await c.keys();const runtime=keys.filter(k=>/ort-wasm(?:-simd)?\\.wasm$/.test(k.url));const m=await (await c.match(new URL('piper/installed',document.baseURI))).json();return {bytes:m.files.reduce((n,f)=>n+f.bytes,0),variants:runtime.length}}""")
    assert size["variants"]==1 and size["bytes"]<115000000,size
    assert page.evaluate("""async()=>{const c=await caches.open('journy-piper-assets-v1');const m=await (await c.match(new URL('piper/installed',document.baseURI))).json();return m.version==='piper-siwis-medium-pinned-v2'&&m.files.some(f=>f.path==='runtime/phonemizer.wasm')&&m.files.every(f=>!f.path.startsWith('source/')&&!f.path.includes('piper_phonemize'))}""")
    print("PASS",engine,"single runtime installed",json.dumps(size),flush=True)
    click("Écouter Piper")
    page.wait_for_function("()=>window.__piperStarts>0",timeout=120000)
    print("PASS",engine,"actual Piper worker and Web Audio playback from integrated settings",flush=True)
    # The original synthetic local agenda is unchanged; native fallback must be immediate
    # when a family announcement has not yet been prepared.
    click("Senior")
    event=page.locator(".day-pages button.event").first
    event.click()
    page.wait_for_function("()=>window.__nativeSpeech.length>0||window.__piperStarts>1",timeout=5000)
    # Let the preparation finish. The next appointment is first in the queue.
    page.wait_for_timeout(5000)
    # The local pack survives an offline reload. No model or audio request goes outside origin.
    ctx.set_offline(True)
    page.reload(wait_until="domcontentloaded")
    settings()
    expect(page.get_by_label("Utiliser Piper",exact=True)).to_be_checked()
    before=page.evaluate("window.__piperStarts")
    click("Écouter Piper")
    page.wait_for_function("""n=>window.__piperStarts>n||[...document.querySelectorAll('.natural-voice-settings [role=status]')].some(e=>e.textContent.includes('indisponible'))""",arg=before,timeout=120000)
    assert page.evaluate("window.__piperStarts")>before,page.locator(".natural-voice-settings [role=status]").all_text_contents()
    print("PASS",engine,"real offline reload and synthesis from installed pack",flush=True)
    # Removal must delete only Piper's model/runtime cache.
    page.evaluate("()=>caches.open('journy-unrelated-test-cache')")
    click("Supprimer Piper")
    expect(page.get_by_label("Utiliser Piper",exact=True)).not_to_be_checked()
    assert page.evaluate("async()=>!await caches.has('journy-piper-assets-v1')&&await caches.has('journy-unrelated-test-cache')")
    print("PASS",engine,"Piper removal preserves unrelated storage",flush=True)
    browser.close()
