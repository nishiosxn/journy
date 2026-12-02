from playwright.sync_api import sync_playwright
from pathlib import Path
from datetime import datetime
import os
URL=os.environ["JOURNY_TEST_URL"]
BROWSER=os.environ.get("JOURNY_BROWSER","chromium")
ROOT=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
 b=getattr(p,BROWSER).launch(headless=True)
 ctx=b.new_context(viewport={"width":1280,"height":800},timezone_id="Europe/Paris")
 page=ctx.new_page()
 errors=[];page.on("pageerror",lambda e: errors.append(str(e)))
 page.clock.install(time=datetime.fromisoformat("2026-11-30T08:00:00+01:00"))
 page.goto(URL,wait_until="domcontentloaded")
 page.locator("header.bar").wait_for()
 for w,h in [(1305,732),(1024,600),(390,844),(844,390)]:
  page.set_viewport_size({"width":w,"height":h})
  page.locator(".event").first.click()
  ed=page.locator(".event-editor")
  ed.wait_for()
  assert ed.locator("#title").is_visible()
  assert ed.get_by_role("button",name="Jour précédent").count()==0
  assert ed.get_by_role("button",name="Ajouter 15 minutes").is_visible()
  old=ed.locator("#time").input_value()
  ed.get_by_role("button",name="Ajouter 15 minutes").click()
  assert ed.locator("#time").input_value()!=old
  ed.get_by_role("button",name="Calendrier",exact=True).click()
  ed.locator(".editor-days").get_by_role("button",name="mardi 1 décembre",exact=True).click()
  assert ed.locator("#date").input_value()=="2026-12-01"
  assert ed.locator("#appointment-date-text").inner_text()=="mardi 1 décembre 2026"
  assert ed.evaluate("e=>{const r=e.getBoundingClientRect();return r.left>=0 && r.right<=innerWidth+1 && r.top>=0 && r.bottom<=innerHeight+1}")
  if w==1305:
   assert ed.get_by_role("button",name="Autres options ＋",exact=True).evaluate("e=>e.getBoundingClientRect().bottom<=e.closest('.editor-grid').getBoundingClientRect().bottom+1")
   page.evaluate("document.body.dataset.theme='dark'")
   page.screenshot(path=str(ROOT/"tests"/f"appointment-{BROWSER}-{w}-dark.png"))
   page.evaluate("document.body.dataset.theme='high'")
   page.screenshot(path=str(ROOT/"tests"/f"appointment-{BROWSER}-{w}-high.png"))
   page.evaluate("document.body.dataset.theme='light'")
  page.screenshot(path=str(ROOT/"tests"/f"appointment-{BROWSER}-{w}-date.png"))
  if w<650 or h<720: ed.get_by_role("button",name="Durée et lieu ›").click()
  ed.get_by_role("button",name="1 h 30",exact=True).click()
  assert ed.locator("#duration").input_value()=="90" and not ed.locator("#duration").is_visible()
  ed.get_by_role("button",name="Personnalisée",exact=True).click()
  ed.locator("#duration").fill("75")
  ed.locator("#location").fill("Lieu fictif")
  ed.get_by_role("button",name="Autres options ＋",exact=True).click()
  assert ed.locator("#cat").is_visible()
  ed.get_by_role("button",name="Masquer les options −",exact=True).click()
  assert not ed.locator("#cat").is_visible()
  assert ed.get_by_role("button",name="Enregistrer",exact=True).is_visible()
  assert ed.get_by_role("button",name="Supprimer ce rendez-vous",exact=True).is_visible()
  assert ed.evaluate("e=>e.scrollWidth<=e.clientWidth+2")
  assert ed.locator("h2").evaluate("e=>e.getBoundingClientRect().top>=0")
  assert ed.locator(".editor-grid").evaluate("e=>e.getBoundingClientRect().bottom<=e.closest('.event-editor').querySelector('.editor-footer').getBoundingClientRect().top+1")
  page.screenshot(path=str(ROOT/"tests"/f"appointment-{BROWSER}-{w}-duration.png"))
  ed.get_by_role("button",name="Retour",exact=True).click()
  assert not ed.is_visible()
  print("PASS",BROWSER,w,h,"date, heure, durée personnalisée, options et actions",flush=True)
 page.set_viewport_size({"width":1280,"height":800})
 page.locator(".event").first.click()
 ed=page.locator(".event-editor")
 ed.locator("#title").fill("Rendez-vous fictif modifié")
 ed.get_by_role("button",name="Personnalisée",exact=True).click()
 ed.locator("#duration").fill("75")
 ed.locator("#location").fill("Lieu fictif")
 ed.get_by_role("button",name="Enregistrer",exact=True).click()
 page.get_by_text("Rendez-vous fictif modifié",exact=True).wait_for()
 page.reload(wait_until="domcontentloaded")
 page.get_by_text("Rendez-vous fictif modifié",exact=True).wait_for()
 page.locator(".event").filter(has_text="Rendez-vous fictif modifié").click()
 assert ed.locator("#duration").is_visible() and ed.locator("#duration").input_value()=="75"
 assert ed.locator("#location").input_value()=="Lieu fictif"
 page.once("dialog",lambda d:d.dismiss())
 ed.get_by_role("button",name="Supprimer ce rendez-vous",exact=True).click()
 assert ed.is_visible()
 page.once("dialog",lambda d:d.accept())
 ed.get_by_role("button",name="Supprimer ce rendez-vous",exact=True).click()
 assert not ed.is_visible()
 assert not errors,errors
 print("PASS",BROWSER,"enregistrement, rechargement, suppression avec confirmation",flush=True)
 ctx.close();b.close()
