"""Actual local Convex accounts and role gates. No production service."""
import sys,re,json,subprocess,struct,zlib
from uuid import uuid4
from datetime import datetime,timezone
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
URL="http://127.0.0.1:4173/"
PROOF=Path("browser-proof")
PROOF.mkdir(exist_ok=True)
def button(page,name):
    return page.get_by_role("button",name=name,exact=True)
def account(page):
    page.locator(".access-screen,.account-button").first.wait_for(timeout=30000)
    if not page.locator(".access-screen").is_visible():page.locator(".account-button").click()
    return page.locator(".access-card,.account-dialog")
def auth(page,user):
    page.goto(URL,wait_until="domcontentloaded")
    d=account(page)
    button(d,"Créer un compte").click()
    d.get_by_label("Identifiant",exact=True).fill(user)
    d.get_by_label("Mot de passe",exact=True).fill("Fixture-only-"+user)
    d.locator("form").get_by_role("button",name="Créer un compte",exact=True).click()
    expect(d.get_by_role("heading",name="Mon espace familial",exact=True)).to_be_visible(timeout=30000)
    return d
def ready(page):
    expect(page.locator(".cloud-indicator")).to_have_attribute("data-state","ready",timeout=30000)
def open_space(page,d):
    button(d,"Ouvrir l’espace").click(timeout=30000)
    ready(page)
    expect(d).not_to_be_visible(timeout=30000)
def family(page):
    if not page.locator(".shell.family").count():button(page,"Famille").click()
def dialog(page):
    return page.locator(".family-tutorial-dialog")
def keys(page):
    return page.evaluate("()=>Object.keys(localStorage).filter(k=>k.startsWith('journy-family-tutorial-v1:'))")

def run_visual(browser,engine):
    page=browser.new_page(viewport={"width":1280,"height":720},service_workers="block")
    suffix=uuid4().hex[:8]
    d=auth(page,"visual_owner_"+suffix)
    button(d,"Créer un espace familial").click()
    d.get_by_label("Prénom(s) du senior",exact=True).fill("Senior fictif")
    d.get_by_label("Nom de la famille",exact=True).fill("Famille visuelle fictive")
    d.get_by_label("Code de famille à choisir",exact=True).fill("00876543")
    button(d,"Créer la famille").click()
    open_space(page,d)
    family(page)
    button(dialog(page),"Passer pour le moment").click()
    findings=[]
    def capture(name,root,actions,strict=False):
        root.wait_for(state="visible")
        page.screenshot(path=str(PROOF/(engine+"-"+name+".png")),animations="disabled")
        metrics=root.evaluate("""e=>{const r=e.getBoundingClientRect();return {width:r.width,height:r.height,scrollHeight:e.scrollHeight,clientHeight:e.clientHeight,scrollWidth:e.scrollWidth,clientWidth:e.clientWidth,inside:r.top>=-1&&r.left>=-1&&r.bottom<=innerHeight+1&&r.right<=innerWidth+1}}""")
        for action in actions:
            action.wait_for(state="visible")
            b=action.bounding_box()
            visible=b and b["x"]>=-1 and b["y"]>=-1 and b["x"]+b["width"]<=page.viewport_size["width"]+1 and b["y"]+b["height"]<=page.viewport_size["height"]+1
            if not visible:findings.append({"screen":name,"issue":"action outside viewport","action":action.inner_text()})
        if strict and (metrics["scrollHeight"]>metrics["clientHeight"]+2 or metrics["scrollWidth"]>metrics["clientWidth"]+2 or not metrics["inside"]):findings.append({"screen":name,"issue":"overflow","metrics":metrics})
        print(name,json.dumps(metrics),flush=True)
    for w,h in [(1280,720),(1024,600),(390,844),(844,390)]:
        page.set_viewport_size({"width":w,"height":h})
        size=str(w)+"x"+str(h)
        button(page,"Vue d’ensemble").click()
        button(page,"＋ Nouveau rendez-vous").click()
        event=page.get_by_role("dialog",name="Nouveau rendez-vous")
        event.get_by_label("Nom du rendez-vous",exact=True).fill("Rendez-vous fictif")
        capture(size+"-event",event,[button(event,"Enregistrer"),button(event,"Retour")],True)
        button(event,"Retour").click()
        button(page,"Membres").click()
        button(page,"Gérer").first.click()
        member=page.locator(".member-action-modal")
        capture(size+"-member",member,[button(member,"Fermer")])
        button(member,"Fermer").click()
        button(page,"Paramètres").click()
        page.locator("[data-setting=reminders]").click()
        capture(size+"-settings",page.locator("body"),[])
    (PROOF/(engine+"-findings.json")).write_text(json.dumps(findings,ensure_ascii=False,indent=2))
    print("VISUAL_FINDINGS",json.dumps(findings,ensure_ascii=False),flush=True)
    browser.close()
    assert not findings,findings

if __name__=="__main__":
    with sync_playwright() as p:
        engine=sys.argv[1]
        run_visual(getattr(p,engine).launch(),engine)
