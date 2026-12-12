"""Browser WASM proof: pinned files locally served, no private text or external synthesis."""
import json, os, sys
from pathlib import Path
from statistics import median
from playwright.sync_api import sync_playwright
engine=sys.argv[1]
root=Path(__file__).resolve().parent
proof=root/"proof";proof.mkdir(exist_ok=True)
with sync_playwright() as p:
    browser=getattr(p,engine).launch()
    ctx=browser.new_context()
    errors=[]
    # Intercept the package's hardcoded upstream model URL with pinned locally downloaded model.
    # No external service can receive a phrase. Inference assets are served by localhost.
    def route(r):
        url=r.request.url
        if url.startswith(("http://127.0.0.1:4175/","blob:http://127.0.0.1:4175/")):r.continue_()
        elif url.startswith("https://huggingface.co/diffusionstudio/piper-voices/resolve/main/") and url.split("/")[-1] in ["fr_FR-siwis-medium.onnx","fr_FR-siwis-medium.onnx.json"]:
            path=root/"public"/"models"/url.split("/")[-1]
            r.fulfill(path=str(path),headers={"access-control-allow-origin":"*","content-type":"application/octet-stream"})
        else:
            errors.append(url);r.abort()
    ctx.route("**/*",route)
    page=ctx.new_page()
    page.add_init_script("Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>1})")
    page.on("console",lambda msg:print(engine,msg.type,msg.text,flush=True))
    page.on("pageerror",lambda e:print(engine,"pageerror",e,flush=True))
    page.goto("http://127.0.0.1:4175/",wait_until="domcontentloaded")
    page.locator("#prepare").click()
    page.wait_for_function("()=>window.voiceProof?.error||window.voiceProof?.loadMs>0",timeout=120000)
    if page.evaluate("window.voiceProof.error"):raise RuntimeError(page.evaluate("window.voiceProof.error"))
    result=page.evaluate("window.runVoiceBenchmark()")
    assert len(result["runs"])==9
    page.locator("#speak").click()
    page.wait_for_function("()=>window.voiceProof?.error||window.voiceProof?.playStartMs>0",timeout=120000)
    result=page.evaluate("window.voiceProof")
    assert not result.get("error"),result
    page.locator("#speak-cached").click()
    page.wait_for_function("()=>window.voiceProof?.error||window.voiceProof?.cachedPlayStartMs>0",timeout=120000)
    result=page.evaluate("window.voiceProof")
    assert not result.get("error"),result
    result["warm_median_ms"]=median(x["ms"] for x in result["runs"][3:9])
    result["blocked_external_requests"]=errors
    result["scope"]="Browser WASM single-thread, Linux runner; model and runtime pinned and locally available; no physical tablet, no offline restart proof"
    assert not errors,errors
    (proof/f"{engine}.json").write_text(json.dumps(result,indent=2))
    print(json.dumps(result,indent=2),flush=True)
    browser.close()
