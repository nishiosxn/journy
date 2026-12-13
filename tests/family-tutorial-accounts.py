"""Actual local Convex accounts and role gates. No production service."""
import sys,re,json,subprocess
from uuid import uuid4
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
    expect(d.get_by_role("heading",name="2. Mon espace familial",exact=True)).to_be_visible(timeout=30000)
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
def run(browser,engine):
    contexts=[browser.new_context(viewport={"width":1200,"height":800},service_workers="block") for _ in range(4)]
    owner,editor,reader,senior=[c.new_page() for c in contexts]
    suffix=uuid4().hex[:8]; code="00876543"; name="Famille tutoriel fictive"
    try:
        d=auth(owner,"owner_tutorial_"+suffix)
        button(d,"Créer un espace familial").click()
        d.get_by_label("Nom de la famille",exact=True).fill(name)
        d.get_by_label("Code de famille à choisir",exact=True).fill(code)
        button(d,"Créer la famille").click()
        open_space(owner,d)
        expect(dialog(owner)).to_have_count(0)
        family(owner)
        expect(dialog(owner).get_by_role("heading",name="Bienvenue sur Journy")).to_be_visible()
        button(dialog(owner),"Passer pour le moment").click()
        expect(dialog(owner)).to_have_count(0)
        assert len(keys(owner))==1
        owner.reload(wait_until="domcontentloaded");ready(owner);family(owner)
        expect(dialog(owner)).to_have_count(0)
        print(engine,"PASS first login offer, dismissal persisted",flush=True)
        for role,page in [("editor",editor),("reader",reader),("senior",senior)]:
            user=role+"_tutorial_"+suffix
            j=auth(page,user)
            button(j,"Rejoindre une famille").click()
            j.get_by_label("Code de famille",exact=True).fill(code)
            button(j,"Rejoindre").click()
            expect(j.get_by_text("En attente d’acceptation : "+name,exact=True)).to_be_visible(timeout=30000)
            d=account(owner)
            d.get_by_role("combobox",name="Accès à donner à "+user,exact=True).select_option(role)
            button(d,"Accepter").click()
            expect(d.get_by_role("button",name="Accepter",exact=True)).to_have_count(0,timeout=30000)
            button(d,"Fermer").click()
            open_space(page,j)
            if role=="senior":
                expect(button(page,"Famille")).to_have_count(0)
                expect(dialog(page)).to_have_count(0)
                assert not keys(page)
                continue
            family(page)
            t=dialog(page)
            expect(t.get_by_role("heading",name="Bienvenue sur Journy")).to_be_visible()
            expect(t.get_by_text(("8" if role=="editor" else "5")+" étapes · exercices fictifs",exact=True)).to_be_visible()
            if role=="reader":
                button(t,"Passer pour le moment").click()
                button(page,"Aide et tutoriels").click()
                for g in ["message","photo","event"]:expect(page.locator("[data-guide="+g+"]")).to_have_count(0)
                expect(page.locator("[data-guide=reminder]")).to_be_visible()
                continue
            button(t,"Découvrir Journy").click()
            button(t,"Suivant").click()
            expect(t.get_by_role("heading",name="Envoyer un petit mot")).to_be_visible()
            page.reload(wait_until="domcontentloaded");ready(page);family(page)
            expect(t.get_by_role("heading",name="Envoyer un petit mot")).to_be_visible(timeout=15000)
            button(t,"Utiliser cet exemple").click()
            button(t,"Envoyer le petit mot (essai)").click()
            expect(t.get_by_role("status")).to_contain_text("Aucune donnée familiale modifiée")
            page.screenshot(path=str(PROOF/(engine+"-tutorial-editor.png")))
            button(t,"Suivant").click()
            button(t,"Choisir la photo exemple").click()
            button(t,"Ajouter au carnet (essai)").click()
            button(t,"Suivant").click()
            button(t,"Utiliser cet exemple").click()
            button(t,"Enregistrer (essai)").click()
            for _ in range(4):button(t,"Suivant").click()
            button(t,"Terminer").click()
            expect(t).to_have_count(0)
            button(page,"Aide et tutoriels").click()
            expect(page.get_by_text("Visite terminée · vous pouvez la refaire.",exact=True)).to_be_visible()
            page.screenshot(path=str(PROOF/(engine+"-tutorial-help.png")))
            assert page.evaluate("()=>JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>k.startsWith('journy-family-tutorial-v1:')))).status")=="complete"
        family(owner)
        button(owner,"Petits mots").click()
        expect(owner.get_by_text("Aucun message.",exact=True)).to_be_visible()
        button(owner,"Vue d’ensemble").click()
        expect(owner.get_by_text("Aucun rendez-vous.",exact=True)).to_be_visible()
        button(owner,"Photos").click()
        # On desktop the gallery is displayed directly; the tabs are only visible on compact layouts.
        expect(owner.get_by_role("heading",name="Photos et souvenirs")).to_be_visible()
        expect(owner.locator(".family-gallery figure")).to_have_count(0)
        assert len(set(keys(owner)+keys(editor)+keys(reader)))==3
        print(engine,"PASS owner/editor/reader/senior, independent progress, reload resume, no real shared data",flush=True)
        # Explicit admin-only protocol preparation against the verified disposable loopback backend.
        assert re.search(r"^(?:VITE_)?CONVEX_URL=http://127\.0\.0\.1:3210/?$",Path(".env.local").read_text(),re.M)
        family_id=keys(owner)[0].split(":")[1]
        subprocess.run(["npx","convex","run","family:prepareCalendarV2",json.dumps({"family":family_id})],check=True,capture_output=True,text=True)
        owner.reload(wait_until="domcontentloaded");ready(owner);family(owner)
        # Now explicitly create a real fictional all-day record in the disposable family.
        button(owner,"Vue d’ensemble").click()
        button(owner,"＋ Nouveau rendez-vous").click()
        d=owner.get_by_role("dialog",name="Nouveau rendez-vous")
        d.get_by_label("Nom du rendez-vous").fill("Absence fictive plusieurs jours")
        d.get_by_label("Sans horaire / journée entière").check()
        d.locator("#duration-days").fill("4")
        button(d,"Enregistrer").click()
        expect(d).to_have_count(0)
        ready(owner)
        button(reader,"Vue d’ensemble").click()
        expect(reader.get_by_text("Absence fictive plusieurs jours",exact=True)).to_be_visible(timeout=30000)
        button(reader,"Calendrier").click()
        expect(reader.get_by_label("Informations sans horaire").get_by_text("Absence fictive plusieurs jours",exact=False)).to_be_visible()
        reader.reload(wait_until="domcontentloaded");ready(reader);family(reader)
        expect(reader.get_by_text("Absence fictive plusieurs jours",exact=True)).to_be_visible(timeout=30000)
        print(engine,"PASS actual Convex propagation and persistence of a multi-day all-day event",flush=True)
        button(owner,"Membres").click()
        owner.set_viewport_size({"width":390,"height":700})
        content=owner.locator(".shell.family .content")
        expect(content).to_be_visible()
        assert content.evaluate("e=>getComputedStyle(e).overflowY")=="auto"
        expect(owner.get_by_role("heading",name="Espace familial synchronisé")).to_be_visible()
        header=owner.locator(".shell.family>.bar");nav=owner.locator(".shell.family .side")
        h0=header.bounding_box();n0=nav.bounding_box()
        content.evaluate("e=>e.scrollTop=e.scrollHeight")
        assert content.evaluate("e=>e.scrollTop>0")
        assert content.evaluate("e=>e.scrollHeight-e.scrollTop-e.clientHeight<=2")
        assert owner.evaluate("""()=>{window.scrollTo(0,10000);const h=document.documentElement,b=document.body,s=document.querySelector('.shell.family');return window.scrollY===0&&h.scrollTop===0&&b.scrollTop===0&&s.scrollTop===0&&getComputedStyle(b).position==='fixed'}""")
        assert header.bounding_box()==h0 and nav.bounding_box()==n0
        print(engine,"PASS authenticated Members panel scrolls to bottom without moving header or navigation",flush=True)
        owner.set_viewport_size({"width":1200,"height":800})
        button(owner,"Anniversaires").click()
        button(owner,"Ajouter un anniversaire").click()
        d=owner.get_by_role("dialog",name="Anniversaire annuel")
        d.get_by_label("Prénom ou nom").fill("Anniversaire fictif partagé")
        d.get_by_label("Date de naissance").fill("2000-01-15")
        button(d,"Enregistrer l’anniversaire").click()
        ready(owner)
        button(reader,"Anniversaires").click()
        expect(reader.get_by_text("Anniversaire fictif partagé",exact=True)).to_be_visible(timeout=30000)
        expect(button(reader,"Ajouter un anniversaire")).to_have_count(0)
        expect(button(reader,"Modifier Anniversaire fictif partagé")).to_have_count(0)
        button(owner,"Modifier Anniversaire fictif partagé").click()
        d.get_by_label("Date de naissance").fill("2000-02-20")
        button(d,"Enregistrer l’anniversaire").click()
        expect(reader.locator(".birthday-row").filter(has_text="Anniversaire fictif partagé")).to_contain_text("20 février 2000",timeout=30000)
        reader.reload(wait_until="domcontentloaded");ready(reader);family(reader);button(reader,"Anniversaires").click()
        expect(reader.locator(".birthday-row").filter(has_text="Anniversaire fictif partagé")).to_contain_text("20 février 2000")
        print(engine,"PASS actual birthday sync, read-only permissions, reload, members scrolling",flush=True)
    finally:
        for c in contexts:c.close()
with sync_playwright() as p:
    engine=sys.argv[1]
    browser=getattr(p,engine).launch()
    try:run(browser,engine)
    finally:browser.close()
