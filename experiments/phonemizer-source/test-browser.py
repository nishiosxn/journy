"""Compare real native output with pinned WASM running in both browser engines."""
import json, os, subprocess, threading, functools
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
out=root/"out"
phrases=["Bonjour. Vous avez rendez-vous chez le kinésithérapeute à quinze heures.","Il est bientôt midi et demi. Votre rendez-vous commence dans quinze minutes.","Aujourd’hui, vous avez deux rendez-vous. À neuf heures, la promenade. À quatorze heures trente, les courses.","Lundi 12 décembre, rendez-vous à 14 h 30."]
expected=[]
for phrase in phrases:
    data=json.loads(subprocess.check_output([str(out/"native"),phrase],env={**os.environ,"JOURNY_ESPEAK_DATA":str(root/"work/native/espeak-ng-data")},text=True))
    assert len(data)>10 and all(isinstance(x,int) for x in data)
    expected.append(data)
print("PASS native phoneme IDs for four fictional French announcements",flush=True)
(out/"index.html").write_text("<!doctype html><meta charset=utf-8><title>Local phonemizer test</title>")
server=ThreadingHTTPServer(("127.0.0.1",0),functools.partial(SimpleHTTPRequestHandler,directory=str(out)))
threading.Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        for engine in ("chromium","webkit"):
            browser=getattr(p,engine).launch()
            page=browser.new_page()
            page.on("pageerror",lambda e:print("PAGE ERROR",e,flush=True))
            page.on("console",lambda m:print("BROWSER",m.type,m.text,flush=True) if m.type=="error" else None)
            page.goto(f"http://127.0.0.1:{server.server_port}/")
            result=page.evaluate("""async phrases=>{const {default:create}=await import('./phonemizer.mjs');const rows=[];for(const text of phrases){const lines=[];const m=await create({print:s=>lines.push(s),printErr:s=>console.error(s)});m.callMain([text]);rows.push(JSON.parse(lines.at(-1)))}return rows}""",phrases)
            assert result==expected,(engine,result,expected)
            print("PASS",engine,"all four WASM phoneme ID arrays identical to native",flush=True)
            browser.close()
finally:
    server.shutdown()
print("Recompiled phonemizer bytes",sum((out/f"phonemizer.{ext}").stat().st_size for ext in ("mjs","wasm","data")),flush=True)
