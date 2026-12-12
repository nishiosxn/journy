"""Matched cold-process RSS benchmark. Synthetic data only, no deployment.
Before: synthesis.js from cc4b27e; after: compact FP16 synthesis.js. Same pack/worker/runtime.
"""
import os,json,threading,statistics,hashlib,base64
import psutil
from playwright.sync_api import sync_playwright
url=os.environ["JOURNY_TEST_URL"];engine=os.environ["JOURNY_BROWSER"]
texts=["Bonjour. Vous avez rendez-vous chez le kinésithérapeute à quinze heures.","Il est bientôt midi et demi. Votre rendez-vous commence dans quinze minutes.","Aujourd’hui, vous avez deux rendez-vous. À neuf heures, la promenade. À quatorze heures trente, les courses.","Lundi 12 décembre, rendez-vous à 14 h 30."]
def rss():
    result=0
    for p in psutil.Process().children(recursive=True):
        try:result+=p.memory_info().rss
        except (psutil.NoSuchProcess,psutil.AccessDenied):pass
    return result
results={}
with sync_playwright() as p:
    for label,worker in [("before","benchmark-baseline-worker.js"),("after","worker.js")]:
        browser=getattr(p,engine).launch()
        ctx=browser.new_context()
        page=ctx.new_page()
        page.route("**/*",lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
        page.goto(url+"pocket/benchmark.html")
        baseline=rss();peak=[baseline];stop=threading.Event()
        def sample():
            while not stop.wait(.05):peak.append(rss())
        thread=threading.Thread(target=sample,daemon=True);thread.start()
        try:
            stats=page.evaluate("""async({worker,texts})=>{const w=new Worker(worker,{type:'module'});try{const results=[];for(const [i,text] of texts.entries()){const t=performance.now();const audio=await new Promise((ok,fail)=>{const timeout=setTimeout(()=>fail(Error('Timeout')),90000);w.onmessage=e=>{clearTimeout(timeout);e.data.ok?ok(e.data.audio):fail(Error('Synthesis failed'))};w.onerror=e=>{clearTimeout(timeout);fail(Error(e.message||'Worker error'))};w.postMessage({id:i+1,text})});const ms=performance.now()-t;const digest=await crypto.subtle.digest('SHA-256',audio);results.push({ms,bytes:audio.byteLength,sha256:Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')})}return results}finally{w.terminate()}}""",{"worker":worker,"texts":texts})
        finally:
            stop.set();thread.join();browser.close()
        results[label]={"baseline_bytes":baseline,"peak_bytes":max(peak),"delta_bytes":max(peak)-baseline,"samples":stats}
        print("ESTELLE_MATCHED_RSS",engine,label,json.dumps(results[label]),flush=True)
    assert [s["sha256"] for s in results["before"]["samples"]]==[s["sha256"] for s in results["after"]["samples"]],results
    print("PASS",engine,"byte-identical WAV before/after compact memory optimization",flush=True)
    print("ESTELLE_RSS_DELTA_CHANGE_BYTES",engine,results["after"]["delta_bytes"]-results["before"]["delta_bytes"],flush=True)
print("LIMIT aggregate Linux process RSS counts shared pages; not physical tablet RAM. Separate runs can vary.",flush=True)
