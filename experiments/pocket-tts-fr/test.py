"""Isolated browser preflight for pinned Pocket TTS French assets. Not a speech-quality test."""
import functools, json, os, threading
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(os.environ["POCKET_PROOF_DIR"]).resolve()
manifest = json.loads((root / "manifest.json").read_text())
assert manifest["language"] == "french" and manifest["default_voice"] == "estelle"
models = list(manifest["models"].values())
assert set(models) == {"flow_lm_main_int8.onnx", "flow_lm_flow_int8.onnx", "mimi_decoder_int8.onnx"}
assets = ["index.html", "runtime/ort.min.js", "runtime/ort-wasm.wasm",
          "runtime/ort-wasm-simd.wasm", "manifest.json", "README.md",
          "tokenizer.json", "text_embeddings.f16", "voices/estelle.f16"] + models
assert all((root / x).is_file() for x in assets)
assert (root / "text_embeddings.f16").stat().st_size == 4001 * 1024 * 2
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
            page.evaluate("()=>navigator.serviceWorker.register('./sw.js')")
            page.wait_for_function("()=>!!navigator.serviceWorker.controller", timeout=30000)
            # Cache only the model and program assets, never text or generated audio.
            count = page.evaluate("""async assets=>{
              const c=await caches.open('journy-pocket-proof-v1');
              for(const a of ['./',...assets])await c.add(new URL(a,location.href).href);
              return (await c.keys()).length;
            }""",assets)
            online = probe(page)
            assert len(online["results"]) == 3 and not denied, (online,denied)
            print("PASS", engine, "real local ONNX graph initialization", json.dumps(online), flush=True)
            ctx.set_offline(True)
            page.reload(wait_until="load")
            offline = probe(page)
            assert [r["inputs"] for r in offline["results"]] == [r["inputs"] for r in online["results"]]
            assert not denied, denied
            print("PASS", engine, "offline reload and graph initialization", json.dumps(offline), "cached files",count,"asset bytes",size,flush=True)
            browser.close()
finally:
    server.shutdown()
print("LIMIT: no text-to-speech waveform produced; this is a runtime and cache preflight, not a quality or license clearance.", flush=True)
