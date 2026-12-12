"""Offline inference benchmark. Only fictional, fixed French sentences."""
import argparse, hashlib, json, os, platform, resource, time, urllib.request, wave
from pathlib import Path
from statistics import median

TEXTS = [
    "Bonjour. Vous avez rendez-vous chez le kinésithérapeute à quinze heures.",
    "Il est bientôt midi et demi. Votre rendez-vous commence dans quinze minutes.",
    "Aujourd'hui, vous avez deux rendez-vous. À neuf heures, la promenade. À quatorze heures trente, les courses. Demain, c'est un anniversaire.",
]
parser = argparse.ArgumentParser()
parser.add_argument("engine", choices=["piper-low","piper-medium","pocket"])
args = parser.parse_args()
out = Path("voice-proof") / args.engine
out.mkdir(parents=True, exist_ok=True)
model_dir = Path(".voice-models")
model_dir.mkdir(exist_ok=True)
now = time.perf_counter
report = {"engine": args.engine, "machine": platform.machine(), "cpu_count": os.cpu_count(), "platform": platform.platform(), "runs": [], "scope":"Linux native CPU; not browser or tablet latency"}
def download(url, target):
    if not target.exists():
        with urllib.request.urlopen(url, timeout=180) as r:
            with target.open("wb") as f:
                while data := r.read(1024*1024): f.write(data)
    return target
def wav(path, pcm, hz):
    with wave.open(str(path),"wb") as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(hz); f.writeframes(pcm)
    import array, math
    a = array.array("h", pcm)
    assert len(a)>hz and max(abs(x) for x in a)>100, "empty or silent audio"
    return len(a)/hz, round(math.sqrt(sum(x*x for x in a)/len(a))/32768,5)

if args.engine.startswith("piper"):
    from piper import PiperVoice
    import onnxruntime as ort
    level=args.engine.split("-")[1]
    revision={"low":"0c9c5d340496a47205a799eb046aab69334a88e9","medium":"c10ece1aade47bb51c153c893d14e5bf8e5b7117"}[level]
    base=f"https://huggingface.co/rhasspy/piper-voices/resolve/{revision}/fr/fr_FR/siwis/{level}/"
    name=f"fr_FR-siwis-{level}.onnx"
    model=download(base+name,model_dir/name)
    config=download(base+name+".json",model_dir/(name+".json"))
    report["model_bytes"]=model.stat().st_size+config.stat().st_size
    report["model_sha256"]=hashlib.sha256(model.read_bytes()).hexdigest()
    report["revision"]=revision
    t=now()
    voice=PiperVoice.load(str(model),config_path=str(config),use_cuda=False)
    report["load_seconds"]=round(now()-t,3)
    def generate(text):
        for chunk in voice.synthesize(text):
            yield chunk.audio_int16_bytes, chunk.sample_rate
else:
    import torch
    from pocket_tts import TTSModel
    torch.set_num_threads(2)
    torch.manual_seed(42)
    t=now()
    voice=TTSModel.load_model(language="french")
    state=voice.get_state_for_audio_prompt("estelle")
    report["load_seconds_including_download"]=round(now()-t,3)
    report["voice"]="estelle (predefined, no voice cloning)"
    def generate(text):
        for chunk in voice.generate_audio_stream(state,text):
            pcm=(chunk.detach().cpu().reshape(-1).clamp(-1,1)*32767).to(torch.int16).numpy().tobytes()
            yield pcm, voice.sample_rate
for run in range(3):
    for i,text in enumerate(TEXTS):
        start=now(); first=None; chunks=[]; hz=None
        for pcm,rate in generate(text):
            if not pcm: continue
            if first is None: first=now()-start
            if hz is not None: assert hz==rate
            hz=rate; chunks.append(pcm)
        total=now()-start
        assert first is not None and hz is not None
        duration,rms=wav(out/f"r{run+1}-{i+1}.wav",b"".join(chunks),hz)
        result={"run":run+1,"phrase":i+1,"first_chunk_seconds":round(first,3),"complete_seconds":round(total,3),"audio_seconds":round(duration,3),"rtf":round(total/duration,3),"rms":rms}
        report["runs"].append(result);print(json.dumps(result),flush=True)
warm=[r for r in report["runs"] if r["run"]>1]
report["warm_median_first_chunk_seconds"]=median(r["first_chunk_seconds"] for r in warm)
report["warm_median_complete_seconds"]=median(r["complete_seconds"] for r in warm)
report["warm_median_rtf"]=median(r["rtf"] for r in warm)
report["peak_rss_mib"]=round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss/1024,1)
(out/"report.json").write_text(json.dumps(report,indent=2))
print(json.dumps(report,indent=2),flush=True)
