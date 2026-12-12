"""Real fixed-voice synthesis, cold RSS, and offline regression. No subjective quality claim."""
import functools, json, os, threading, base64, shutil, time
from tokenizers import Tokenizer
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import psutil
from playwright.sync_api import sync_playwright

root = Path(os.environ["POCKET_PROOF_DIR"]).resolve()
shutil.copyfile(Path(__file__).with_name("synthesis.js"), root / "synthesis.js")
manifest = json.loads((root / "manifest.json").read_text())
assert manifest["language"] == "french" and manifest["default_voice"] == "estelle"
models = list(manifest["models"].values())
assert set(models) == {"flow_lm_main_int8.onnx", "flow_lm_flow_int8.onnx", "mimi_decoder_int8.onnx"}
assets = ["index.html", "runtime/ort.min.js", "runtime/ort-wasm.wasm",
          "runtime/ort-wasm-simd.wasm", "manifest.json", "README.md",
          "tokenizer.json", "text_embeddings.f16", "voices/estelle.f16", "synthesis.js", "runtime/tokenizer.mjs"] + models
assert all((root / x).is_file() for x in assets)
assert (root / "text_embeddings.f16").stat().st_size == 4001 * 1024 * 2
phrases = ["Bonjour. Vous avez rendez-vous chez le kinésithérapeute à quinze heures.", "Il est bientôt midi et demi. Votre rendez-vous commence dans quinze minutes.", "Aujourd’hui, vous avez deux rendez-vous. À neuf heures, la promenade. À quatorze heures trente, les courses.", "Lundi 12 décembre, rendez-vous à 14 h 30."]
tokenizer = Tokenizer.from_file(str(root / "tokenizer.json"))
spoken = phrases[:3] + ["Lundi douze décembre, rendez-vous à quatorze heures trente."]
normalization_cases = {"Lundi 12 décembre, rendez-vous à 14 h 30.":spoken[3], "Le 1er janvier 2026 à 8h05.":"Le premier janvier deux mille vingt-six à huit heures cinq.", "Rendez-vous à 1 h et à 21:00.":"Rendez-vous à une heure et à vingt et une heures.", "Il reste 71 minutes, puis 80 et 200.":"Il reste soixante et onze minutes, puis quatre-vingts et deux cents."}
fixtures = []
for phrase in spoken:
    prepared = phrase
    for a,b in manifest["replace_characters"].items(): prepared = prepared.replace(a,b)
    if manifest.get("remove_semicolons"): prepared = prepared.replace(";", ",")
    if manifest.get("capitalize_first_letter"): prepared = prepared[0].upper() + prepared[1:]
    if manifest.get("append_terminal_punctuation") and prepared[-1] not in ".!?…": prepared += "."
    fixtures.append(tokenizer.encode(prepared).ids)
assert all(0 < len(ids) <= 120 and 0 not in ids for ids in fixtures)
output = Path(os.environ.get("POCKET_AUDIO_DIR", "pocket-audio-proof")).resolve()
output.mkdir(parents=True, exist_ok=True)
size = sum((root / x).stat().st_size for x in assets)
assert size < 160_000_000, size
(root / "index.html").write_text('<!doctype html><meta charset="utf-8"><title>Pocket local proof</title><script src="./runtime/ort.min.js"></script>')
(root / "sw.js").write_text("""
const C='journy-pocket-proof-v1';
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==self.location.origin)return;
 e.respondWith(caches.open(C).then(async c=>await c.match(e.request)||fetch(e.request)));
});
""")
server = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(SimpleHTTPRequestHandler, directory=str(root)))
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{server.server_port}/"
def probe(page):
    return page.evaluate("""async models=>{
      const started=performance.now(), results=[];
      ort.env.wasm.numThreads=1;
      ort.env.wasm.wasmPaths=new URL('./runtime/',location.href).href;
      for(const path of models){
        const t=performance.now();
        const s=await ort.InferenceSession.create(new URL(path,location.href).href,{executionProviders:['wasm']});
        results.push({path,ms:Math.round(performance.now()-t),inputs:s.inputNames,outputs:s.outputNames});
        await s.release();
      }
      return {ms:Math.round(performance.now()-started),results};
    }""", models)
def rss():
    # Aggregate RSS of browser/driver child processes; shared memory may be counted twice.
    total = 0
    for child in psutil.Process().children(recursive=True):
        try: total += child.memory_info().rss
        except (psutil.NoSuchProcess, psutil.AccessDenied): pass
    return total

def synthesize(page, engine, offline=False):
    baseline=rss()
    stop=threading.Event()
    peaks=[baseline]
    def watch():
        while not stop.wait(.1): peaks.append(rss())
    sampler=threading.Thread(target=watch,daemon=True)
    sampler.start()
    try:
        load=page.evaluate("""async()=>{const t=performance.now();window.pocket=await (await import('./synthesis.js')).createPocket();return performance.now()-t}""")
        print("POCKET_LOAD_MS",engine,offline,load,flush=True)
        assert page.evaluate("""async cases=>{const {normalizeAgendaText}=await import(\'./synthesis.js\');return Object.entries(cases).every(([raw,expected])=>normalizeAgendaText(raw)===expected)}""",normalization_cases)
        for i in ([0,3] if offline else range(len(fixtures))):
            ids=fixtures[i]
            result=page.evaluate("""async({ids,seed,text})=>{const actual=window.pocket.tokenize(text);if(JSON.stringify(actual)!==JSON.stringify(ids))throw Error("Browser tokenizer mismatch "+JSON.stringify({actual,ids}));const r=await window.pocket.speak(text,seed);const bytes=new Uint8Array(r.wave);let str='';for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192));const ctx=new AudioContext();const decoded=await ctx.decodeAudioData(r.wave.slice(0));const data=decoded.getChannelData(0);let clipped=0,active=0;for(const x of data){if(Math.abs(x)>=.999)clipped++;if(Math.abs(x)>.01)active++;}await ctx.close();return {metrics:{...r.metrics,clippedFraction:clipped/data.length,activeFraction:active/data.length},decodedSeconds:decoded.duration,wav:btoa(str)}}""",{"ids":ids,"seed":123+i,"text":phrases[i]})
            m=result["metrics"]
            assert 0.8<m["duration"]<65 and m["peak"]>.003 and m["rms"]>.0001 and m["eos"] is not None and m["clippedFraction"]<.01 and m["activeFraction"]>.03, m
            assert abs(result["decodedSeconds"]-m["duration"])<.05, result["decodedSeconds"]
            print("PASS",engine,"Pocket real PCM decoded", "offline" if offline else "online",i,json.dumps(m),flush=True)
            (output/f"estelle-{engine}-{'offline' if offline else 'online'}-{i+1}.wav").write_bytes(base64.b64decode(result["wav"]))
        page.evaluate("()=>window.pocket.release()")
    finally:
        stop.set(); sampler.join()
        print("POCKET_BROWSER_RSS",engine,offline,json.dumps({"baseline":baseline,"peak":max(peaks),"delta":max(peaks)-baseline}),flush=True)

try:
    with sync_playwright() as p:
        for engine in ("chromium", "webkit"):
            browser = getattr(p,engine).launch()
            ctx = browser.new_context()
            page = ctx.new_page()
            denied = []
            def restrict(route):
                if route.request.url.startswith(url):
                    route.continue_()
                else:
                    denied.append(route.request.url)
                    route.abort()
            ctx.route("**/*", restrict)
            page.goto(url, wait_until="load")
            # Match the Piper baseline: no pre-initialized ORT graph or model cache.
            synthesize(page, engine)
            assert not denied, denied
            page.evaluate("()=>navigator.serviceWorker.register('./sw.js')")
            page.wait_for_function("()=>!!navigator.serviceWorker.controller", timeout=30000)
            # Select the single supported ORT WASM variant, as in Piper.
            simd=page.evaluate("""()=>WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11]))""")
            selected="runtime/ort-wasm-simd.wasm" if simd else "runtime/ort-wasm.wasm"
            installed=[a for a in assets if not a.startswith("runtime/ort-wasm") or a==selected]
            installed_bytes=sum((root / a).stat().st_size for a in installed)
            count = page.evaluate("""async assets=>{
              const c=await caches.open('journy-pocket-proof-v1');
              for(const a of ['./',...assets])await c.add(new URL(a,location.href).href);
              return (await c.keys()).length;
            }""",installed)
            assert page.evaluate("""async()=>{const c=await caches.open('journy-pocket-proof-v1');return (await c.keys()).filter(k=>/ort-wasm(?:-simd)?\\.wasm$/.test(k.url)).length===1}""")
            print("POCKET_INSTALLED_BYTES",engine,installed_bytes,"cached files",count,"variant",selected,flush=True)
            ctx.set_offline(True)
            page.reload(wait_until="load")
            synthesize(page, engine, offline=True)
            assert not denied, denied
            print("PASS",engine,"offline real synthesis after reload with single runtime",flush=True)
            browser.close()
finally:
    server.shutdown()
print("LIMIT: browser tokenizer parity checked on four fictional announcements; broader French pronunciation, subjective listening and physical tablet validation remain open. RSS is aggregate host process memory, not iPad RAM.", flush=True)
