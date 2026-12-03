import json
import os
import sys
from pathlib import Path
from uuid import uuid4
from playwright.sync_api import sync_playwright
ROOT="http://127.0.0.1:4173"
PROOF=Path("browser-proof")
PROOF.mkdir(exist_ok=True)
def call(page, expr, arg=None):
    return page.evaluate("(x)=>"+expr, arg)
def wait(page, expr):
    page.wait_for_function(expr, timeout=30000)
def tab(context):
    p=context.new_page()
    p.goto(ROOT+"/tests/browser-sync.html")
    wait(p,"()=>!!window.journy")
    return p
def run(browser, name):
    owner_context=browser.new_context()
    editor_context=browser.new_context()
    reader_context=browser.new_context()
    owner=tab(owner_context); editor=tab(editor_context); reader=tab(reader_context)
    assert call(owner,"journy.privacy()")=={"weather":True,"voice":True,"dictation":True}
    print(name,"PASS private weather memory isolation, no-store, aborted request, local-only voice and dictation policy (mock provider/audio)",flush=True)
    suffix=uuid4().hex[:8]
    codes=os.environ["JOURNY_FIXTURE_OWNER_CODES"].split(",")
    assert call(owner,"journy.auth(x).then(()=>false,e=>String(e).includes('INVITATION_REQUIRED'))","denied_"+suffix)
    ou=call(owner,"journy.auth(x[0],true,x[1])",["owner_"+suffix,codes[0]])
    family=call(owner,"journy.create()")
    invite=call(owner,"journy.invite(x,'editor')",family)
    eu=call(editor,"journy.auth(x[0],true,x[1])",["editor_"+suffix,invite])
    invite=call(owner,"journy.invite(x,'reader')",family)
    ru=call(reader,"journy.auth(x[0],true,x[1])",["reader_"+suffix,invite])
    print(name,"PASS invite-only account registration and automatic family membership",flush=True)
    call(owner,"journy.seedLegacy(x)",family)
    assert call(owner,"journy.unlock(x).then(()=>false,e=>e.message==='VAULT_LEGACY_LOCKED')",family)
    call(owner,"journy.open(x,'owner',journy.fixture())",family)
    assert call(owner,"journy.raw().then(r=>r.version)")==2
    print(name,"PASS legacy plaintext journal denied offline and atomically migrated after online authorization",flush=True)
    call(editor,"journy.open(x,'editor')",family)
    call(reader,"journy.open(x,'reader')",family)
    for p in (owner,editor,reader): call(p,"journy.ready()")
    photo=call(owner,"journy.data().photos[0].id")
    assert call(reader,"journy.data().photos[0].id")==photo
    compressed=call(reader,"journy.photoBytes(x)",photo)
    assert compressed["size"]<=500000 and compressed["type"]=="image/jpeg"
    pixels=call(reader,"journy.pixels(journy.data().photos[0].src)")
    assert pixels["width"]<=1600 and pixels["height"]<=1600
    assert call(owner,"journy.compress()")["type"]=="image/jpeg"
    print(name,"PASS actual cross-context image upload/compression/download",flush=True)
    # A same-account second tab cannot acquire the existing journal.
    second=tab(owner_context);call(second,"journy.use(x)",ou)
    assert call(second,"journy.acquire(x).then(()=>false,e=>e.message==='JOURNAL_IN_USE')",family)
    assert call(reader,"journy.addEvent(x)","reader-denied")==False
    assert call(editor,"journy.m('commit',{family:x,operation:crypto.randomUUID(),changes:[{kind:'pref',key:'seniorName',base:0,payload:JSON.stringify('Forbidden')}] }).then(()=>false,e=>String(e).includes('OWNER_REQUIRED'))",family)
    assert call(owner,"journy.addEvent(x)","owner-edit")
    assert call(editor,"journy.addEvent(x)","editor-edit")
    wait(reader,"()=>journy.data()?.events.some(e=>e.id==='owner-edit')&&journy.data()?.events.some(e=>e.id==='editor-edit')")
    print(name,"PASS real multi-context reactive edits and same-account tab lock",flush=True)
    # Hold a persistent edit while physically offline, then close the tab.
    call(owner,"journy.ready()")
    reminder_key="fixture-private-reminder:2026-12-01:10:00"
    assert call(owner,"journy.claimReminder(x)",reminder_key)
    assert not call(owner,"journy.claimReminder(x)",reminder_key)
    owner_context.set_offline(True)
    call(owner,"journy.net(false)")
    assert call(owner,"journy.setTitle(x)","Offline edit")
    assert call(owner,"journy.read().then(j=>j.pending.length)")==1
    owner.close()
    # Existing second tab remains alive and can read the durable journal.
    assert call(second,"journy.read().then(j=>j.pending.length)")==1
    assert call(second,"journy.offlineOpen(x,'owner')",family)
    assert call(second,"journy.data()") is None
    raw=call(second,"journy.raw().then(r=>({version:r.version,keys:Object.keys(r),bytes:r.ciphertext.byteLength}))")
    assert raw["version"]==2 and set(raw["keys"])=={"version","salt","iv","ciphertext"} and raw["bytes"]>0
    assert call(second,"journy.unlock(x,'Wrong-device-password').then(()=>false,e=>e.message==='VAULT_UNLOCK_FAILED')",family)
    unlocked=call(second,"journy.unlock(x)",family)
    assert unlocked["pending"]==1 and next(e for e in unlocked["data"]["events"] if e["id"]=="initial")["title"]=="Offline edit"
    assert call(second,"journy.unlock(x,undefined,journy.permitMs+1000).then(()=>false,e=>e.message==='OFFLINE_PERMIT_EXPIRED')",family)
    assert call(second,"journy.unlock(x,undefined,-600000).then(()=>false,e=>e.message==='OFFLINE_PERMIT_EXPIRED')",family)
    print(name,"PASS encrypted IndexedDB, wrong secret, offline unlock after tab restart, expiry and clock rollback",flush=True)
    owner_context.set_offline(False)
    call(second,"journy.net(true)")
    call(second,"journy.open(x,'owner')",family)
    call(second,"journy.ready()")
    assert not call(second,"journy.claimReminder(x)",reminder_key)
    call(second,"journy.releaseReminder(x)",reminder_key)
    assert call(second,"journy.claimReminder(x)",reminder_key)
    assert not call(second,"Object.keys(localStorage).some(k=>k.includes(x))",reminder_key)
    print(name,"PASS reminder dedup survives restart in encrypted vault without plaintext key",flush=True)
    wait(reader,"()=>journy.data()?.events.find(e=>e.id==='initial')?.title==='Offline edit'")
    print(name,"PASS IndexedDB restart persistence and fail-closed offline cold-open",flush=True)
    # Disk failure must not acknowledge or silently lose a retried change.
    call(second,"journy.net(false)");call(second,"journy.failWrite()")
    assert not call(second,"journy.setTitle(x)","Retry fixture")
    assert call(second,"journy.data().events.find(e=>e.id==='initial').title")=="Offline edit"
    assert call(second,"journy.setTitle(x)","Retry fixture")
    call(second,"journy.net(true)");call(second,"journy.kick()");call(second,"journy.ready()")
    wait(reader,"()=>journy.data()?.events.find(e=>e.id==='initial')?.title==='Retry fixture'")
    print(name,"PASS injected journal failure, durable rollback and retry",flush=True)
    assert call(second,"journy.replacePhoto()")
    call(second,"journy.ready()")
    wait(reader,"()=>journy.data()?.photos.length===1&&journy.data().photos[0].id!=="+json.dumps(photo))
    new_id=call(reader,"journy.data().photos[0].id")
    assert call(reader,"journy.photoResponse(x)",photo)==404
    assert call(reader,"journy.photoResponse(x)",new_id)==200
    assert call(second,"journy.deletePhoto()")
    call(second,"journy.ready()")
    wait(reader,"()=>journy.data()?.photos.length===0")
    assert call(reader,"journy.photoResponse(x)",new_id)==404
    assert call(reader,"journy.read().then(j=>Object.keys(j.photoSources||{}).length)")==0
    print(name,"PASS immutable replacement, deletion, inaccessible previous bytes and cache cleanup",flush=True)
    # Revocation via real backend subscription.
    call(second,"journy.m('revoke',{family:x.family,subject:x.subject})",{"family":family,"subject":ru["subject"]})
    wait(reader,"()=>!journy.data()")
    reader.wait_for_function("()=>journy.read().then(j=>j===undefined)",timeout=30000)
    assert call(reader,"journy.q('accessState',{family:x})",family) is None
    print(name,"PASS real online revocation closes session and purges IndexedDB",flush=True)
    # Simulated time, real offline browser, policy closes the active cache.
    editor_context.set_offline(True);call(editor,"journy.net(false)")
    call(editor,"journy.advance(journy.grace+1000)");call(editor,"journy.kick()")
    wait(editor,"()=>!journy.data()")
    print(name,"PASS bounded offline session grace (clock advanced)",flush=True)
    call(editor,"journy.tamper()")
    assert call(editor,"journy.unlock(x).then(()=>false,e=>e.message==='VAULT_UNLOCK_FAILED')",family)
    print(name,"PASS altered ciphertext rejected from real IndexedDB",flush=True)
    # Load the actual production-built app and verify its local-preview UI is available.
    app_context=browser.new_context()
    app=app_context.new_page();app.goto(ROOT+"/")
    app.wait_for_selector("#startup",state="detached",timeout=30000)
    # A real demo reminder can appear during CI. Acknowledge it through the UI
    # rather than making inert elements clickable or injecting invalid storage.
    def enter_family():
        for _ in range(8):
            reminder=app.get_by_role("dialog",name="Rappel de rendez-vous")
            if reminder.is_visible():
                reminder.get_by_role("button",name="J’ai bien compris").click(timeout=5000)
            try:
                app.get_by_role("button",name="Famille",exact=True).click(timeout=2000)
                return
            except Exception:
                if not reminder.is_visible():
                    raise
        raise AssertionError("Could not dismiss demo reminders")
    enter_family()
    app.get_by_role("button",name="Paramètres",exact=True).click()
    app.locator("[data-setting=reminders]").click()
    auto=app.get_by_label("Rappels automatiques en mode senior",exact=True)
    auto.uncheck()
    assert not auto.is_checked()
    app.get_by_role("button",name="‹ Retour aux paramètres",exact=True).click()
    app.locator("[data-setting=members]").click()
    app.get_by_role("heading",name="Espace familial synchronisé").wait_for(timeout=15000)
    ui_code=call(second,"journy.invite(x,'reader',true)",family)
    assert len(ui_code)==8
    app.get_by_role("button",name="Créer un compte",exact=True).click()
    app.get_by_label("Identifiant",exact=True).fill("ui_reader_"+suffix)
    assert app.get_by_label("Mot de passe",exact=True).get_attribute("minlength")=="10"
    app.get_by_label("Mot de passe",exact=True).fill("Q7z!w9K2pM")
    assert app.get_by_label("Code privé d’invitation",exact=True).get_attribute("minlength")=="8"
    app.get_by_label("Code privé d’invitation",exact=True).fill(ui_code.upper())
    app.get_by_role("button",name="Créer un compte",exact=True).click()
    app.get_by_role("button",name="Ouvrir l’espace",exact=True).wait_for(timeout=30000)
    assert app.get_by_role("button",name="Créer un espace privé",exact=True).count()==0
    app.get_by_role("button",name="Déconnexion",exact=True).click()
    app.get_by_label("Identifiant",exact=True).fill("editor_"+suffix)
    app.get_by_label("Mot de passe",exact=True).fill("Fictional-test-2026-password!editor_"+suffix)
    app.get_by_role("button",name="Se connecter",exact=True).click()
    print(name,"PASS actual signup form with eight-character invitation, ten-character password and role restriction",flush=True)
    app.get_by_label("Phrase secrète de cet appareil",exact=True).fill("Fictional-device-secret-2026")
    app.get_by_role("button",name="Ouvrir l’espace",exact=True).click(timeout=30000)
    app.get_by_role("button",name="Fermer l’espace familial",exact=True).wait_for(timeout=30000)
    assert call(app,"Object.keys(localStorage).every(k=>!(/token|refresh/i.test(k)))")
    assert call(app,"Object.keys(sessionStorage).every(k=>!(/token|refresh/i.test(k)))")
    app.screenshot(path=str(PROOF/(name+"-settings.png")),full_page=True)
    app.get_by_role("button",name="Fermer l’espace familial",exact=True).click()
    app.wait_for_function("()=>!!navigator.serviceWorker.controller",timeout=30000)
    app_context.set_offline(True)
    app.reload(wait_until="domcontentloaded")
    app.wait_for_selector("#startup",state="detached",timeout=30000)
    app.get_by_role("button",name="Ouvrir mon agenda",exact=True).click(timeout=30000)
    app.get_by_label("Phrase secrète hors connexion",exact=True).fill("Fictional-device-secret-2026")
    app.get_by_role("button",name="Afficher la phrase",exact=True).click()
    assert app.get_by_label("Phrase secrète hors connexion",exact=True).get_attribute("type")=="text"
    app.get_by_role("button",name="Masquer la phrase",exact=True).click()
    app.get_by_role("button",name="Déverrouiller hors connexion",exact=True).click()
    app.get_by_role("dialog",name="Ouvrir mon agenda hors connexion").wait_for(state="hidden",timeout=30000)
    enter_family()
    app.get_by_role("button",name="Paramètres",exact=True).click()
    app.locator("[data-setting=members]").click()
    app.get_by_text("Consultation hors connexion · lecture seule.",exact=True).wait_for(timeout=30000)
    app.screenshot(path=str(PROOF/(name+"-offline.png")),full_page=True)
    app_context.set_offline(False)
    app.get_by_text("Consultation hors connexion · lecture seule.",exact=True).wait_for(state="detached",timeout=30000)
    app.get_by_label("Identifiant",exact=True).fill("editor_"+suffix)
    app.get_by_label("Mot de passe",exact=True).fill("Fictional-test-2026-password!editor_"+suffix)
    app.get_by_role("button",name="Se connecter",exact=True).click()
    app.get_by_label("Phrase secrète de cet appareil",exact=True).fill("Fictional-device-secret-2026")
    app.get_by_role("button",name="Ouvrir l’espace",exact=True).click(timeout=30000)
    app.get_by_role("button",name="Fermer l’espace familial",exact=True).wait_for(timeout=30000)
    print(name,"PASS actual PWA offline reload, read-only unlock and reconnect lock",flush=True)
    call(second,"journy.m('revoke',{family:x.family,subject:x.subject})",{"family":family,"subject":eu["subject"]})
    app.get_by_role("button",name="Fermer l’espace familial",exact=True).wait_for(state="detached",timeout=30000)
    app.wait_for_function("""(key)=>new Promise(resolve=>{const r=indexedDB.open('journy-v11-sync',1);r.onsuccess=()=>{const db=r.result;const q=db.transaction('journals').objectStore('journals').get(key);q.onsuccess=()=>{resolve(q.result===undefined);db.close()}};r.onerror=()=>resolve(false)})""",arg=eu["subject"]+":"+family,timeout=30000)
    print(name,"PASS actual Journy UI login, private workspace and revocation purge",flush=True)
    for c in (owner_context,editor_context,reader_context,app_context): c.close()
with sync_playwright() as p:
    for name in (sys.argv[1:] or ("chromium","webkit")):
        browser=getattr(p,name).launch()
        try: run(browser,name)
        finally: browser.close()
