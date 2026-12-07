from playwright.sync_api import sync_playwright,expect
from pathlib import Path
from uuid import uuid4
import sys,struct,zlib,re
URL="http://127.0.0.1:4173/"
PROOF=Path("browser-proof")
PROOF.mkdir(exist_ok=True)
def portrait(color):
    def chunk(k,d):return struct.pack("!I",len(d))+k+d+struct.pack("!I",zlib.crc32(k+d)&0xffffffff)
    w,h=180,320
    raw=b"".join(b"\x00"+bytes(color)*w for _ in range(h))
    return b"\x89PNG\r\n\x1a\n"+chunk(b"IHDR",struct.pack("!2I5B",w,h,8,2,0,0,0))+chunk(b"IDAT",zlib.compress(raw))+chunk(b"IEND",b"")
def button(page,name):
    return page.get_by_role("button",name=name,exact=True)
def acknowledge(page):
    d=page.get_by_role("dialog",name="Rappel de rendez-vous")
    if d.is_visible():d.get_by_role("button",name="J’ai bien compris").click(timeout=5000)
def account(page):
    acknowledge(page)
    page.locator(".access-screen,.account-button").first.wait_for(timeout=30000)
    if not page.locator(".access-screen").is_visible():page.locator(".account-button").click(timeout=15000)
    return page.locator(".access-card,.account-dialog")
def ready(page):
    expect(page.locator(".cloud-indicator")).to_have_attribute("data-state","ready",timeout=30000)
    expect(page.locator(".cloud-indicator")).to_have_text("Synchronisé")
def load(context):
    page=context.new_page()
    page.goto(URL,wait_until="domcontentloaded")
    page.locator(".access-card").wait_for(timeout=30000)
    assert page.locator(".shell,.album-picture,.family-gallery,.overlay").count()==0
    return page
def auth(page,user,password,create=False):
    d=account(page)
    if create:button(d,"Créer un compte").click()
    d.get_by_label("Identifiant",exact=True).fill(user)
    d.get_by_label("Mot de passe",exact=True).fill(password)
    assert d.get_by_label("Rester connecté sur cet appareil",exact=True).count()==0
    assert d.get_by_label("Code privé d’invitation",exact=True).count()==0
    d.locator("form").get_by_role("button",name="Créer un compte" if create else "Se connecter",exact=True).click()
    d.get_by_role("heading",name="2. Mon espace familial",exact=True).wait_for(timeout=30000)
    expect(d.get_by_text(user,exact=True)).to_be_visible(timeout=30000)
    return d
def open_space(page,d):
    button(d,"Ouvrir l’espace").click(timeout=30000)
    ready(page)
    expect(d).not_to_be_visible(timeout=30000)
def gallery(page):
    acknowledge(page)
    if not page.locator(".family").count():button(page,"Famille").click()
    button(page,"Photos").click()
    c=page.locator(".family-tabs").get_by_role("button",name=re.compile(r"^Carnet \(\d+\)$"))
    if c.is_visible():c.click()
def upload(page,title,color):
    gallery(page)
    add=page.locator(".family-tabs").get_by_role("button",name="Ajouter",exact=True)
    if add.is_visible():add.click()
    page.locator("input[name=caption]").fill(title)
    page.locator("input[name=photo]").set_input_files({"name":"fictional.png","mimeType":"image/png","buffer":portrait(color)})
    button(page,"Ajouter au carnet").click()
    expect(page.get_by_text("Souvenir ajouté.",exact=True)).to_be_visible(timeout=30000)
    ready(page)
def visible_photo(page,title):
    gallery(page)
    img=page.locator('.family-gallery img[alt="'+title+'"]')
    expect(img).to_be_visible(timeout=30000)
    box=img.bounding_box()
    assert box and abs(box["width"]/box["height"]-16/9)<0.04,box
    assert img.evaluate("e=>e.naturalWidth>0&&e.naturalHeight>0")
    return img
def run(browser,engine):
    c1=browser.new_context(viewport={"width":1280,"height":800})
    c2=browser.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True)
    c3=browser.new_context(viewport={"width":1024,"height":600})
    try:
        pc,phone,senior=load(c1),load(c2),load(c3)
        suffix=uuid4().hex[:8]
        user="owner_fixture_"+suffix
        password="Fictional-pass-"+suffix
        code="00123456"
        d=auth(pc,user,password,True)
        button(d,"Créer un espace familial").click()
        d.get_by_label("Nom de la famille",exact=True).fill("Famille fictive")
        d.get_by_label("Code de famille à choisir",exact=True).fill(code)
        button(d,"Créer la famille").click()
        open_space(pc,d)
        d=auth(phone,user,password)
        open_space(phone,d)
        upload(pc,"Photo fictive PC",[65,120,180])
        visible_photo(phone,"Photo fictive PC")
        phone.screenshot(path=str(PROOF/(engine+"-simple-phone-photo.png")))
        upload(phone,"Photo fictive téléphone",[180,120,65])
        visible_photo(pc,"Photo fictive téléphone")
        pc.screenshot(path=str(PROOF/(engine+"-simple-pc-photo.png")))
        phone.reload(wait_until="domcontentloaded")
        ready(phone)
        visible_photo(phone,"Photo fictive téléphone")
        assert phone.get_by_label("Identifiant",exact=True).count()==0
        print(engine,"PASS same account, two independent browsers, real bidirectional photos and persistent family after reload",flush=True)
        # Simulate the forgotten legacy protection by losing only the remembered key.
        d=account(phone)
        button(d,"Sortir de l’espace familial").click()
        expect(d.get_by_role("heading",name="Mes familles",exact=True)).to_be_visible(timeout=30000)
        phone.evaluate("""()=>new Promise((ok,fail)=>{const r=indexedDB.open("journy-trusted-device",1);r.onerror=()=>fail(r.error);r.onsuccess=()=>{const db=r.result,t=db.transaction("keys","readwrite");t.objectStore("keys").clear();t.oncomplete=()=>{db.close();ok()};t.onerror=()=>fail(t.error)}})""")
        button(d,"Ouvrir l’espace").click()
        reset=button(d,"Réinitialiser la protection de cet appareil")
        expect(reset).to_be_visible(timeout=30000)
        assert d.get_by_label("Ancienne phrase secrète de cet appareil",exact=True).is_hidden()
        phone.once("dialog",lambda x:x.accept())
        reset.click()
        ready(phone)
        expect(d).not_to_be_visible(timeout=30000)
        visible_photo(phone,"Photo fictive téléphone")
        assert phone.evaluate("""()=>new Promise((ok,fail)=>{const r=indexedDB.open("journy-v11-recovery",1);r.onerror=()=>fail(r.error);r.onsuccess=()=>{const db=r.result,q=db.transaction("archives").objectStore("archives").getAll();q.onsuccess=()=>{ok(q.result.length===1&&q.result[0].raw.ciphertext instanceof ArrayBuffer);db.close()};q.onerror=()=>fail(q.error)}})""")
        phone.reload(wait_until="domcontentloaded")
        ready(phone)
        visible_photo(phone,"Photo fictive téléphone")
        print(engine,"PASS forgotten secret recovery preserves encrypted old cache and downloads cloud photos; remembered session works",flush=True)
        s=auth(senior,"senior_fixture_"+suffix,"Fictional-senior-"+suffix,True)
        button(s,"Rejoindre une famille").click()
        s.get_by_label("Code de famille",exact=True).fill(code)
        button(s,"Rejoindre").click()
        expect(s.get_by_text("En attente d’acceptation : Famille fictive",exact=True)).to_be_visible(timeout=30000)
        d=account(pc)
        d.get_by_role("combobox",name="Accès à donner à senior_fixture_"+suffix,exact=True).select_option("senior")
        button(d,"Accepter").click()
        expect(d.get_by_role("button",name="Accepter",exact=True)).to_have_count(0,timeout=30000)
        pc.screenshot(path=str(PROOF/(engine+"-simple-real-members.png")))
        button(d,"Fermer").click()
        open_space(senior,s)
        expect(button(senior,"Famille")).to_have_count(0)
        expect(button(senior,"＋ Ajouter")).to_have_count(0)
        expect(senior.locator(".album-picture img").first).to_be_visible(timeout=30000)
        senior.screenshot(path=str(PROOF/(engine+"-simple-senior.png")))
        upload(pc,"Souvenir nouveau",[10,70,200])
        expect(senior.locator('.album-picture img[alt="Souvenir nouveau"]')).to_be_visible(timeout=30000)
        print(engine,"PASS senior receives newly uploaded image without reload",flush=True)
        senior.reload(wait_until="domcontentloaded")
        ready(senior)
        expect(button(senior,"Famille")).to_have_count(0)
        print(engine,"PASS reusable numeric code, independent account, approval, senior-only interface and persisted access",flush=True)
        # The same owner switches between two private spaces without signing out.
        def close_space(page):
            dlg=account(page)
            button(dlg,"Sortir de l’espace familial").click()
            expect(page.locator(".access-screen")).to_be_visible(timeout=30000)
            expect(page.locator(".shell,.album-picture,.overlay")).to_have_count(0)
            expect(dlg.get_by_role("heading",name="Mes familles",exact=True)).to_be_visible(timeout=30000)
            return dlg
        def select_space(page,dlg,name):
            row=dlg.locator("div.family-space").filter(has=page.get_by_text(name,exact=True))
            expect(row).to_have_count(1,timeout=30000)
            button(row,"Ouvrir l’espace").click(timeout=30000)
            ready(page)
            expect(dlg).not_to_be_visible(timeout=30000)
        def absent_photo(page,title):
            expect(page.locator('.family-gallery img[alt="'+title+'"]')).to_have_count(0)
        second="Deuxième famille fictive"
        gallery(pc)
        pc.locator("input[name=caption]").fill("Brouillon privé A")
        d=close_space(pc)
        expect(button(d,"Créer un espace familial")).to_have_count(0)
        button(d,"Gérer mes autres espaces").click()
        button(d,"Créer un espace familial").click()
        d.get_by_label("Nom de la famille",exact=True).fill(second)
        d.get_by_label("Code de famille à choisir",exact=True).fill(str(int(suffix,16)%100000000).zfill(8))
        button(d,"Créer la famille").click()
        expect(d.get_by_text("Votre famille est créée. Ouvrez-la dans Mes familles.",exact=True)).to_be_visible(timeout=30000)
        select_space(pc,d,second)
        gallery(pc)
        expect(pc.locator(".family-tabs button").nth(1)).to_have_text("Carnet (0)")
        expect(pc.locator("input[name=caption]")).to_have_value("")
        absent_photo(pc,"Photo fictive PC")
        absent_photo(pc,"Photo fictive téléphone")
        upload(pc,"Photo espace B",[40,170,90])
        visible_photo(pc,"Photo espace B")
        pc.reload(wait_until="domcontentloaded")
        ready(pc)
        visible_photo(pc,"Photo espace B")
        expect(pc.locator(".family-tabs button").nth(1)).to_have_text("Carnet (1)")
        absent_photo(pc,"Photo fictive PC")
        d=close_space(pc)
        select_space(pc,d,"Famille fictive")
        visible_photo(pc,"Photo fictive PC")
        visible_photo(pc,"Photo fictive téléphone")
        expect(pc.locator(".family-tabs button").nth(1)).to_have_text("Carnet (3)")
        absent_photo(pc,"Photo espace B")
        visible_photo(phone,"Souvenir nouveau")
        expect(phone.locator(".family-tabs button").nth(1)).to_have_text("Carnet (3)")
        absent_photo(phone,"Photo espace B")
        d=close_space(pc)
        select_space(pc,d,second)
        visible_photo(pc,"Photo espace B")
        absent_photo(pc,"Photo fictive téléphone")
        pc.screenshot(path=str(PROOF/(engine+"-simple-multifamily.png")))
        print(engine,"PASS A-B-A-B family switching, isolated photos, second device unaffected and selected family restored after reload",flush=True)
        # Seed old local data in this browser without modifying shared data.
        pc.evaluate("""()=>{const key="journy-beta-v091",d=JSON.parse(localStorage.getItem(key));d.prefs.seniorName="LOCAL_PRIVATE_SENTINEL";d.photos=[{title:"LOCAL_PRIVATE_PHOTO",names:"LOCAL_PRIVATE_SENTINEL",art:1}];localStorage.setItem(key,JSON.stringify(d))}""")
        d=account(pc);button(d,"Déconnexion").click()
        expect(pc.get_by_label("Identifiant",exact=True)).to_be_visible(timeout=30000)
        pc.reload(wait_until="domcontentloaded")
        expect(pc.get_by_label("Identifiant",exact=True)).to_be_visible(timeout=30000)
        expect(pc.locator(".shell,.album-picture,.family-gallery,.overlay")).to_have_count(0)
        assert "LOCAL_PRIVATE_SENTINEL" not in pc.locator("body").inner_text()
        assert "LOCAL_PRIVATE_PHOTO" not in pc.content()
        assert pc.evaluate("localStorage.getItem('journy-beta-v091').includes('LOCAL_PRIVATE_SENTINEL')")
        print(engine,"PASS logged-out entry hides prior local name, photo and agenda while preserving the original snapshot",flush=True)
    finally:
        c1.close();c2.close();c3.close()
with sync_playwright() as p:
    name=sys.argv[1]
    b=getattr(p,name).launch()
    try:run(b,name)
    finally:b.close()
