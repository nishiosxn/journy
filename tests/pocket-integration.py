"""Real integrated PWA/worker/audio proof with fictional local data."""
import os, json
from datetime import datetime, timezone
from playwright.sync_api import sync_playwright, expect
engine=os.environ["JOURNY_BROWSER"]
url=os.environ["JOURNY_TEST_URL"]
with sync_playwright() as p:
    browser=getattr(p,engine).launch()
    ctx=browser.new_context(viewport={"width":1024,"height":768},has_touch=True)
    page=ctx.new_page()
    page.clock.set_fixed_time(datetime(2026,12,14,7,0,tzinfo=timezone.utc))
    page.add_init_script("""window.__pocketStarts=0;window.__nativeSpeech=[];const C=window.AudioBufferSourceNode;if(C){const start=C.prototype.start;C.prototype.start=function(...args){window.__pocketStarts++;return start.apply(this,args)}}window.SpeechSynthesisUtterance=function(text){this.text=text};Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{getVoices(){return [{name:'Voix fictive',voiceURI:'local',lang:'fr-FR',localService:true,default:true}]},speak(u){window.__nativeSpeech.push(u.text);u.onstart?.();setTimeout(()=>u.onend?.(),50)},cancel(){}}})""")
    page.on("pageerror",lambda e: print("PAGE ERROR",e,flush=True))
    page.on("console",lambda m: print("BROWSER",m.type,m.text,flush=True) if m.type=="error" else None)
    # Block all non-local requests (including optional weather) during the fictional test.
    ctx.route("**/*",lambda route: route.continue_() if route.request.url.startswith(url) else route.abort())
    page.goto(url,wait_until="domcontentloaded")
    def click(name):page.get_by_role("button",name=name,exact=True).click()
    def settings():
        click("Famille");click("Paramètres");page.locator("[data-setting=reminders]").click()
    page.wait_for_function("()=>!!navigator.serviceWorker.controller",timeout=60000)
    settings()
    click("Installer Estelle")
    expect(page.get_by_label("Utiliser Estelle",exact=True)).to_be_checked(timeout=180000)
    assert page.evaluate("""async()=>{const c=await caches.open('journy-pocket-assets-v1');const keys=await c.keys();return keys.length>5&&keys.every(k=>new URL(k.url).pathname.includes('/pocket/'))}""")
    size=page.evaluate("""async()=>{const c=await caches.open('journy-pocket-assets-v1');const keys=await c.keys();const runtime=keys.filter(k=>/ort-wasm(?:-simd)?\\.wasm$/.test(k.url));const m=await (await c.match(new URL('pocket/installed',document.baseURI))).json();return {bytes:m.files.reduce((n,f)=>n+f.bytes,0),variants:runtime.length}}""")
    assert size["variants"]==1 and size["bytes"]<145000000,size
    assert page.evaluate("""async()=>{const c=await caches.open('journy-pocket-assets-v1');const m=await (await c.match(new URL('pocket/installed',document.baseURI))).json();return m.version==='pocket-estelle-v1'&&m.files.some(f=>f.path==='flow_lm_main_int8.onnx')&&m.files.every(f=>!f.path.startsWith('source/')&&!/(piper|phonemizer|espeak)/i.test(f.path))}""")
    print("PASS",engine,"single runtime installed",json.dumps(size),flush=True)
    # Direct real worker proof of French date and numeric pronunciation, using the installed pack.
    metrics=page.evaluate("""async()=>{const w=new Worker(new URL('pocket/worker.js',document.baseURI),{type:'module'});try{const result=await new Promise((ok,fail)=>{const timeout=setTimeout(()=>fail(Error('Date synthesis timeout')),90000);w.onmessage=e=>{clearTimeout(timeout);ok(e.data)};w.onerror=e=>{clearTimeout(timeout);fail(Error(e.message||'Worker failed'))};w.postMessage({id:1,text:'Lundi 12 décembre, rendez-vous à 14 h 30.'})});if(!result.ok)throw Error('Date synthesis failed');const ac=new AudioContext(),audio=await ac.decodeAudioData(result.audio),d=audio.getChannelData(0);let peak=0;for(const x of d)peak=Math.max(peak,Math.abs(x));await ac.close();return {seconds:audio.duration,peak}}finally{w.terminate()}}""")
    assert .8<metrics["seconds"]<20 and .003<metrics["peak"]<.999,metrics
    print("PASS",engine,"actual date/time PCM",metrics,flush=True)
    click("Écouter Estelle")
    page.wait_for_function("()=>window.__pocketStarts>0",timeout=120000)
    print("PASS",engine,"actual Pocket worker and Web Audio playback from integrated settings",flush=True)
    page.get_by_label("Utiliser Estelle",exact=True).uncheck()
    before=page.evaluate("window.__pocketStarts")
    click("Écouter Estelle")
    page.wait_for_function("n=>window.__pocketStarts>n",arg=before,timeout=120000)
    assert page.evaluate("localStorage.getItem('journy-pocket-choice-v1')")=="system"
    expect(page.get_by_label("Utiliser Estelle",exact=True)).not_to_be_checked()
    page.get_by_label("Utiliser Estelle",exact=True).check()
    # The original synthetic local agenda is unchanged; native fallback must be immediate
    # when a family announcement has not yet been prepared.
    click("Senior")
    event=page.locator(".day-pages button.event").first
    event.click()
    page.wait_for_function("()=>window.__nativeSpeech.length>0||window.__pocketStarts>1",timeout=5000)
    # Let the preparation finish. The next appointment is first in the queue.
    page.wait_for_timeout(5000)
    # The local pack survives an offline reload. No model or audio request goes outside origin.
    ctx.set_offline(True)
    page.reload(wait_until="domcontentloaded")
    settings()
    expect(page.get_by_label("Utiliser Estelle",exact=True)).to_be_checked()
    before=page.evaluate("window.__pocketStarts")
    click("Écouter Estelle")
    page.wait_for_function("""n=>window.__pocketStarts>n||[...document.querySelectorAll('.journy-voice-settings [role=status]')].some(e=>e.textContent.includes('indisponible'))""",arg=before,timeout=120000)
    assert page.evaluate("window.__pocketStarts")>before,page.locator(".journy-voice-settings [role=status]").all_text_contents()
    print("PASS",engine,"real offline reload and synthesis from installed pack",flush=True)
    assert page.evaluate("""async()=>{const c=await caches.open(\'journy-pocket-assets-v1\');return (await c.keys()).every(k=>!/(wav|audio|annonce|family)/i.test(new URL(k.url).pathname))}""")
    # Removal must delete only Pocket's model/runtime cache.
    page.evaluate("()=>caches.open('journy-unrelated-test-cache')")
    page.get_by_text("Stockage et crédits",exact=True).click()
    click("Supprimer Estelle")
    expect(page.get_by_label("Utiliser Estelle",exact=True)).not_to_be_checked()
    assert page.evaluate("async()=>!await caches.has('journy-pocket-assets-v1')&&await caches.has('journy-unrelated-test-cache')")
    print("PASS",engine,"Pocket removal preserves unrelated storage",flush=True)
    browser.close()
