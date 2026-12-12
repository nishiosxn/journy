"""Piper comparison fixture: same four phrases and process RSS method as Pocket."""
import os, json, base64, threading, functools, time
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
import psutil
root=Path("experiments/phonemizer-source/out").resolve()
(root/"index.html").write_text('<!doctype html><meta charset=utf-8><title>Piper comparison</title><script src="./runtime/ort.min.js"></script>')
output=Path("piper-audio-proof");output.mkdir(exist_ok=True)
phrases=["Bonjour. Vous avez rendez-vous chez le kinésithérapeute à quinze heures.","Il est bientôt midi et demi. Votre rendez-vous commence dans quinze minutes.","Aujourd’hui, vous avez deux rendez-vous. À neuf heures, la promenade. À quatorze heures trente, les courses.","Lundi 12 décembre, rendez-vous à 14 h 30."]
def rss():
    total=0
    for p in psutil.Process().children(recursive=True):
        try: total+=p.memory_info().rss
        except (psutil.NoSuchProcess,psutil.AccessDenied): pass
    return total
server=ThreadingHTTPServer(("127.0.0.1",0),functools.partial(SimpleHTTPRequestHandler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f"http://127.0.0.1:{server.server_port}"
try:
    with sync_playwright() as p:
        for engine in ("chromium","webkit"):
            browser=getattr(p,engine).launch()
            page=browser.new_page()
            denied=[]
            def route(r):
                if r.request.url.startswith(origin+"/"): r.continue_()
                else: denied.append(r.request.url);r.abort()
            page.route("**/*",route)
            page.goto(origin+"/")
            baseline=rss();peaks=[baseline];stop=threading.Event()
            def watch():
                while not stop.wait(.1):peaks.append(rss())
            sampler=threading.Thread(target=watch,daemon=True);sampler.start()
            try:
                load=page.evaluate("""async()=>{const t=performance.now();const {default:create}=await import('./phonemizer.mjs');const cfg=await(await fetch('./fr_FR-siwis-medium.onnx.json')).json();ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=new URL('./runtime/',location.href).href;const session=await ort.InferenceSession.create(new URL('./fr_FR-siwis-medium.onnx',location.href).href,{executionProviders:['wasm']});window.piper={create,cfg,session};return performance.now()-t}""")
                print("PIPER_LOAD_MS",engine,load,flush=True)
                for i,text in enumerate(phrases):
                    r=page.evaluate("""async text=>{
                      const {create,cfg,session}=window.piper,started=performance.now(),lines=[];
                      const m=await create({print:s=>lines.push(s),printErr:()=>{}});m.callMain([text]);
                      const ids=JSON.parse(lines.at(-1)),inf=cfg.inference;
                      const feeds={input:new ort.Tensor('int64',BigInt64Array.from(ids,BigInt),[1,ids.length]),input_lengths:new ort.Tensor('int64',BigInt64Array.of(BigInt(ids.length)),[1]),scales:new ort.Tensor('float32',Float32Array.of(inf.noise_scale,inf.length_scale,inf.noise_w),[3])};
                      if(session.inputNames.includes('sid'))feeds.sid=new ort.Tensor('int64',BigInt64Array.of(0n),[1]);
                      const out=await session.run(feeds),samples=out[session.outputNames[0]].data,rate=cfg.audio.sample_rate,ms=performance.now()-started;
                      let peak=0,sum=0;const b=new ArrayBuffer(44+samples.length*2),v=new DataView(b);const str=(i,s)=>{for(let j=0;j<s.length;j++)v.setUint8(i+j,s.charCodeAt(j))};
                      str(0,'RIFF');v.setUint32(4,b.byteLength-8,true);str(8,'WAVE');str(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,samples.length*2,true);
                      for(let i=0;i<samples.length;i++){const x=samples[i];if(!Number.isFinite(x))throw Error('Nonfinite');peak=Math.max(peak,Math.abs(x));sum+=x*x;v.setInt16(44+i*2,Math.round(Math.max(-1,Math.min(1,x))*32767),true)}
                      const bytes=new Uint8Array(b);let base='';for(let i=0;i<bytes.length;i+=8192)base+=String.fromCharCode(...bytes.subarray(i,i+8192));const ac=new AudioContext(),decoded=await ac.decodeAudioData(b.slice(0));await ac.close();for(const t of Object.values({...out,...feeds}))t.dispose?.();return {wav:btoa(base),metrics:{duration:decoded.duration,ms,rtf:ms/1000/decoded.duration,peak,rms:Math.sqrt(sum/samples.length)}};
                    }""",text)
                    m=r["metrics"];assert m["duration"]>.8 and m["peak"]>.003 and m["rms"]>.0001 and not denied,m
                    print("PASS",engine,"Piper real PCM decoded",i,json.dumps(m),flush=True)
                    (output/f"siwis-{engine}-{i+1}.wav").write_bytes(base64.b64decode(r["wav"]))
                page.evaluate("()=>window.piper.session.release()")
            finally:
                stop.set();sampler.join();print("PIPER_BROWSER_RSS",engine,json.dumps({"baseline":baseline,"peak":max(peaks),"delta":max(peaks)-baseline}),flush=True);browser.close()
finally:server.shutdown()
