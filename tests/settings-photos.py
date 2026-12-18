from playwright.sync_api import sync_playwright, expect
from pathlib import Path
import os,zlib,struct
from datetime import datetime, timezone
URL=os.environ["JOURNY_TEST_URL"]
BROWSER=os.environ.get("JOURNY_BROWSER","chromium")
ROOT=Path(__file__).resolve().parents[1]
def portrait():
 w,h=180,320
 def chunk(k,d):return struct.pack("!I",len(d))+k+d+struct.pack("!I",zlib.crc32(k+d)&0xffffffff)
 raw=b"".join(b"\x00"+(bytes([210,75,55]) if y<100 else bytes([45,145,85]) if y<220 else bytes([50,80,200]))*w for y in range(h))
 return b"\x89PNG\r\n\x1a\n"+chunk(b"IHDR",struct.pack("!2I5B",w,h,8,2,0,0,0))+chunk(b"IDAT",zlib.compress(raw))+chunk(b"IEND",b"")
with sync_playwright() as p:
 b=getattr(p,BROWSER).launch(headless=True)
 ctx=b.new_context(viewport={"width":1280,"height":800},timezone_id="Europe/Paris")
 page=ctx.new_page()
 # Keep the fictional day's clock before all reminder windows; no user data or bypass of modal protection.
 page.clock.set_fixed_time(datetime(2026,12,3,7,0,tzinfo=timezone.utc))
 errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
 page.goto(URL,wait_until="domcontentloaded");page.locator("header.bar").wait_for()
 page.evaluate("document.fonts.ready")
 assert page.evaluate("Array.from(document.fonts).some(f=>f.family.includes('Manrope')&&f.status==='loaded')")
 def click(n):
  reminder=page.get_by_role('dialog',name='Rappel de rendez-vous')
  if reminder.is_visible():reminder.get_by_role('button',name='J’ai bien compris').click()
  page.get_by_role('button',name=n,exact=True).click(timeout=10000)
 def setting(n):page.locator("[data-setting="+n+"]").click()
 def back():click("‹ Retour aux paramètres")
 def ratio(loc):
  r=loc.bounding_box();assert r and r["width"]>1 and r["height"]>1,r
  assert abs(r["width"]/r["height"]-16/9)<0.035,r
  assert loc.evaluate("e=>getComputedStyle(e).objectFit==='cover'&&getComputedStyle(e).objectPosition==='50% 50%'")
 click("Famille");click("Paramètres")
 for w,h in [(1280,800),(1024,600),(390,844),(844,390)]:
  page.set_viewport_size({"width":w,"height":h})
  assert page.locator(".settings-menu-row").count()==7
  assert page.locator(".settings-menu-row").last.get_attribute("data-setting")=="version"
  assert page.locator(".settings-subpage:visible").count()==0
  assert page.locator(".settings-menu").evaluate("e=>e.scrollWidth<=e.clientWidth+1")
  page.screenshot(path=str(ROOT/"tests"/f"settings-photos-{BROWSER}-{w}-menu.png"))
  for name,label in [("configuration","Météo locale"),("members","Espace familial synchronisé"),("reminders","Rappels automatiques"),("comfort","Confort et souvenirs"),("device","Sauvegarde locale"),("gift","Aide et tutoriels"),("version","Version installée")]:
   setting(name);assert page.locator(".settings-subpage:visible").count()==1
   if name=="members":expect(page.get_by_role("region",name="Espace familial synchronisé")).to_be_visible()
   elif name=="version":expect(page.get_by_test_id("installed-version")).to_be_visible()
   else:assert page.locator(".settings-subpage:visible").get_by_role("heading",name=label,exact=True).count()>0
   assert page.locator(".settings-subpage:visible").evaluate("e=>e.scrollWidth<=e.clientWidth+2")
   assert page.locator(".settings-subpage:visible").evaluate("e=>e.scrollWidth<=e.clientWidth+2")
   click("Paramètres");expect(page.locator(".settings-subpage:visible")).to_have_count(0)
  print("PASS",BROWSER,w,h,"seven categorized settings",flush=True)
 page.set_viewport_size({"width":1280,"height":800})
 setting("reminders");page.get_by_label("Rappels automatiques en mode senior").uncheck();back()
 setting("configuration");sel=page.get_by_role("combobox",name="Mode d’affichage",exact=True);sel.select_option("dark");expect(sel).to_have_value("dark");expect(page.locator("body")).to_have_attribute("data-theme","dark");back()
 page.screenshot(path=str(ROOT/"tests"/f"settings-photos-{BROWSER}-dark-menu.png"))
 setting("configuration")
 sel=page.get_by_role("combobox",name="Mode d’affichage",exact=True)
 expect(sel).to_have_value("dark")
 assert sel.evaluate("e=>getComputedStyle(e).color!==getComputedStyle(e).backgroundColor")
 page.screenshot(path=str(ROOT/"tests"/f"settings-photos-{BROWSER}-dark-comfort.png"))
 sel.select_option("high");expect(sel).to_have_value("high");expect(page.locator("body")).to_have_attribute("data-theme","high")
 page.screenshot(path=str(ROOT/"tests"/f"settings-photos-{BROWSER}-high-comfort.png"))
 sel.select_option("light");expect(sel).to_have_value("light");expect(page.locator("body")).to_have_attribute("data-theme","light");back()
 print("PASS",BROWSER,"theme selector exact accessible name, three themes and subpage persistence",flush=True)
 click("Photos");click("Ajouter");page.locator("input[name=caption]").fill("Portrait fictif")
 page.locator("input[name=photo]").set_input_files({"name":"portrait.png","mimeType":"image/png","buffer":portrait()})
 click("Ajouter au carnet");page.get_by_text("Souvenir ajouté.",exact=True).wait_for()
 for w,h in [(1280,800),(1024,600),(390,844),(844,390),(1280,540),(1440,500),(1920,650),(800,450)]:
  page.set_viewport_size({"width":w,"height":h})
  if page.get_by_role("button",name="Carnet (4)",exact=True).is_visible():click("Carnet (4)")
  img=page.locator('.family-gallery img[alt="Portrait fictif"]');img.wait_for()
  ratio(img);assert img.evaluate("e=>e.naturalHeight>e.naturalWidth")
  page.screenshot(path=str(ROOT/"tests"/f"settings-photos-{BROWSER}-{w}-gallery.png"))
  click("Senior");album=page.locator('.album-picture img[alt="Portrait fictif"]');album.wait_for();assert album.evaluate("e=>getComputedStyle(e).objectFit==='cover'&&getComputedStyle(e).objectPosition==='50% 50%'")
  assert page.evaluate("document.documentElement.scrollHeight<=innerHeight+1")
  nav=page.locator(".senior-bottom-nav");expect(nav).to_have_count(1)
  assert nav.get_by_role("button").all_text_contents()==["Ma semaine","Aujourd’hui","Ajouter"]
  navfit=nav.evaluate("""e=>{const b=e.getBoundingClientRect(),a=Array.from(e.children).map(c=>c.getBoundingClientRect()),main=document.querySelector(".rc32-today").getBoundingClientRect(),shell=document.querySelector(".shell.senior").getBoundingClientRect();return a.length===3&&a.every(r=>Math.abs(r.top-a[0].top)<1&&Math.abs(r.bottom-a[0].bottom)<1&&r.width>0)&&a[0].right<=a[1].left&&a[1].right<=a[2].left&&b.top>=main.bottom-1&&b.bottom<=shell.bottom+1}""")
  assert navfit,(w,h,"bottom navigation must be one row below dashboard")
  geometry=page.locator(".bento-clock").evaluate("""e=>{const c=e.querySelector(".clock"),r=document.createRange();r.selectNodeContents(c);const t=r.getBoundingClientRect(),b=e.getBoundingClientRect();return {text:t.toJSON(),card:b.toJSON(),font:getComputedStyle(c).fontSize,ok:t.left>=b.left-1&&t.right<=b.right+1&&t.top>=b.top-1&&t.bottom<=b.bottom+1}}""")
  assert geometry["ok"],(w,h,geometry)
  assert page.locator("header.bar .actions button").evaluate_all("els=>els.every(e=>getComputedStyle(e).whiteSpace==='nowrap'&&e.scrollWidth<=e.clientWidth+1)")
  if w>650:
   for col in [".bento-left",".daily-main"]:
    widths=page.locator(".rc32-today "+col+" > *:visible").evaluate_all("els=>els.map(e=>e.getBoundingClientRect().width)")
    assert max(widths)-min(widths)<3,widths
  # The photo fills both dimensions of the actual album card without distortion.
  geometry=page.locator(".rotating-album").evaluate("""e=>{const b=e.querySelector('.album-picture').getBoundingClientRect(),i=e.querySelector('img').getBoundingClientRect();return {b:b.toJSON(),i:i.toJSON(),ok:Math.abs(i.width-b.width)<2&&Math.abs(i.height-b.height)<2&&Math.abs(i.left-b.left)<2&&Math.abs(i.top-b.top)<2}}""")
  assert geometry["ok"],(w,h,geometry)
  fits=page.locator(".rc32-today,.rc32-today .bento-left,.rc32-today .daily-main,.rc32-today .day-list,.rc32-today .day-pages,.rc32-today .day-pages .events").evaluate_all("""els=>els.map(e=>({name:e.className,w:e.clientWidth,h:e.clientHeight,sw:e.scrollWidth,sh:e.scrollHeight,overflow:getComputedStyle(e).overflowY,ok:e.scrollHeight<=e.clientHeight+2&&e.scrollWidth<=e.clientWidth+2&&!['auto','scroll'].includes(getComputedStyle(e).overflowY)}))""")
  assert all(f["ok"] for f in fits),(w,h,fits)
  inside=page.locator(".rc32-today .bento-left,.rc32-today .daily-main").evaluate_all("""els=>els.every(e=>{const b=e.getBoundingClientRect();return Array.from(e.children).filter(c=>c.getClientRects().length).every(c=>{const r=c.getBoundingClientRect();return r.top>=b.top-1&&r.bottom<=b.bottom+1&&r.left>=b.left-1&&r.right<=b.right+1})})""")
  assert inside,(w,h,"card outside column")
  page.screenshot(path=str(ROOT/"tests"/f"settings-photos-{BROWSER}-{w}-senior.png"))
  if (w,h) in [(1024,600),(390,844),(1280,800)]:
   click("Afficher les photos en plein écran")
   frame=page.locator(".photo-frame");expect(frame).to_be_visible()
   page.wait_for_function("""()=>{const f=document.querySelector('.photo-frame');return f&&Math.abs(f.getBoundingClientRect().width-innerWidth)<2}""")
   assert frame.locator(".photo-frame-current img").evaluate("""e=>{const f=e.closest('.photo-frame'),s=getComputedStyle(e),w=parseFloat(s.width),h=parseFloat(s.height),r=e.getBoundingClientRect(),b=f.getBoundingClientRect();return Math.abs(w-f.clientWidth)<2&&Math.abs(w/h-e.naturalWidth/e.naturalHeight)<.015&&Math.abs((r.left+r.right-b.left-b.right)/2)<2&&Math.abs((r.top+r.bottom-b.top-b.bottom)/2)<2}"""),(w,h,"full width with intrinsic aspect ratio and centered photo")
   assert frame.locator(".photo-frame-clock").evaluate("e=>getComputedStyle(e).fontFamily.includes('Manrope Variable')")
   page.screenshot(path=str(ROOT/"tests"/f"settings-photos-{BROWSER}-{w}-frame-portrait.png"),animations="disabled")
   click("Revenir à l’accueil");expect(frame).to_have_count(0)
  click("Famille");click("Photos")
  if page.get_by_role("button",name="Carnet (4)",exact=True).is_visible():click("Carnet (4)")
 print("PASS",BROWSER,"portrait source retained, 16:9 gallery, full-container senior card and full-width frame",flush=True)
 page.set_viewport_size({"width":1024,"height":600});click("Senior");click("Ajouter");page.get_by_label("Nom du rendez-vous").fill("Test sélecteur fictif");click("Continuer");click("Continuer");page.get_by_label("Heure du rendez-vous",exact=True).select_option("11");page.get_by_label("Minutes du rendez-vous",exact=True).select_option("35");click("Continuer");expect(page.locator(".wizard .time")).to_have_text("11h35");print("PASS",BROWSER,"hour and minute selectors produce exact appointment time",flush=True)
 assert not errors,errors
 ctx.close();b.close()
