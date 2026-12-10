from playwright.sync_api import sync_playwright,expect
from pathlib import Path
from uuid import uuid4
import sys,struct,zlib,re
from urllib.parse import urlparse,parse_qs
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
    if page.locator(".cloud-sync-square").count():
        expect(page.locator(".cloud-sync-square")).to_have_attribute("data-tone","green")
        assert page.locator(".cloud-sync-square svg").count()==1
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
    # Mock provider requests directly in the page, as in rc331_weather.py.
    # The separate browser-sync.py suite still tests the real service worker and offline PWA.
    c1=browser.new_context(viewport={"width":1280,"height":800},service_workers="block")
    c2=browser.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,service_workers="block")
    c3=browser.new_context(viewport={"width":1024,"height":600},service_workers="block")
    try:
        # The real UI calls fetch; only the external provider response is substituted.
        requests=[]
        def fixture(route,device):
            req=route.request;u=urlparse(req.url)
            requests.append((device,req.method,u.hostname,u.path,parse_qs(u.query)))
            print(engine,"WEATHER_REQUEST",device,req.method,u.hostname,u.path,flush=True)
            headers={"access-control-allow-origin":"*","access-control-allow-methods":"GET, OPTIONS","access-control-allow-headers":req.headers.get("access-control-request-headers","*"),"cache-control":"no-store"}
            if req.method=="OPTIONS":
                route.fulfill(status=204,headers=headers)
                return
            assert req.method=="GET",req.method
            assert u.hostname in ("api.open-meteo.com","geocoding-api.open-meteo.com")
            payload={"results":[{"name":"Ville fictive","admin1":"Région fictive","country":"France","latitude":43,"longitude":2}]} if u.hostname=="geocoding-api.open-meteo.com" else {"current":{"temperature_2m":18.4,"weather_code":2,"is_day":1}}
            route.fulfill(status=200,content_type="application/json; charset=utf-8",json=payload,headers=headers)
        def weather_page(ctx,device):
            page=load(ctx)
            page.route("https://geocoding-api.open-meteo.com/**",lambda r:fixture(r,device))
            page.route("https://api.open-meteo.com/**",lambda r:fixture(r,device))
            page.on("requestfailed",lambda req:print(engine,"WEATHER_REQUEST_FAILED",device,req.url,req.failure,flush=True) if "open-meteo.com" in req.url else None)
            page.on("console",lambda msg:print(engine,"WEATHER_CONSOLE",device,msg.text,flush=True) if msg.type=="error" and ("fetch" in msg.text.lower() or "cors" in msg.text.lower() or "open-meteo" in msg.text.lower()) else None)
            return page
        pc,phone,senior=weather_page(c1,"pc"),weather_page(c2,"phone"),weather_page(c3,"senior")
        suffix=uuid4().hex[:8]
        user="owner_fixture_"+suffix
        password="Fictional-pass-"+suffix
        code="00123456"
        d=auth(pc,user,password,True)
        button(d,"Créer un espace familial").click()
        d.get_by_label("Nom de la famille",exact=True).fill("Famille de Senior fictif")
        d.get_by_label("Code de famille à choisir",exact=True).fill(code)
        button(d,"Créer la famille").click()
        open_space(pc,d)
        d=auth(phone,user,password)
        open_space(phone,d)
        # Start with no shared city, choose it on PC, observe the other already-open session.
        expect(phone.locator(".weather-condition")).to_have_text("Ville non configurée")
        button(pc,"Famille").click();button(pc,"Paramètres").click();pc.locator("[data-setting=configuration]").click()
        pc.get_by_label("Rechercher une ville").fill("Ville fictive");button(pc,"Rechercher").click()
        try:
            button(pc,"Ville fictive, Région fictive, France").click(timeout=20000)
        except Exception:
            print(engine,"WEATHER_SEARCH_DIAGNOSTIC",pc.locator(".settings-subpage:visible").inner_text(),requests,flush=True)
            pc.screenshot(path=str(PROOF/(engine+"-weather-search-failure.png")),full_page=True)
            raise
        assert any(d=="pc" and m=="GET" and host=="geocoding-api.open-meteo.com" and path=="/v1/search" and q.get("name")==["Ville fictive"] for d,m,host,path,q in requests),requests
        expect(pc.locator(".saved-weather-place")).to_have_text("Ville fictive, Région fictive, France")
        ready(pc)
        expect(phone.locator(".weather-city")).to_have_text("Ville fictive",timeout=30000)
        expect(phone.locator(".weather-temperature")).to_have_text("18 °C",timeout=30000)
        assert any(d=="phone" and m=="GET" and host=="api.open-meteo.com" and path=="/v1/forecast" and q.get("latitude")==["43"] and q.get("longitude")==["2"] for d,m,host,path,q in requests),requests
        phone.reload(wait_until="domcontentloaded");ready(phone)
        expect(phone.locator(".weather-temperature")).to_have_text("18 °C",timeout=30000)
        print(engine,"PASS first shared weather city persists, propagates live and reloads with fixture weather",flush=True)
        # Create a future fictional event, configure independent reminders, then inspect the other live session.
        button(pc,"Rappels").click();button(pc,"＋ Nouveau rendez-vous").click()
        editor=pc.get_by_role("dialog",name="Nouveau rendez-vous")
        editor.get_by_label("Nom du rendez-vous").fill("Rendez-vous rappel fictif")
        button(editor,"Demain").click()
        editor.get_by_label("Heure du rendez-vous",exact=True).select_option("13")
        editor.get_by_label("Minutes du rendez-vous",exact=True).select_option("05")
        editor.get_by_label("Délais de rappel",exact=True).select_option("custom")
        button(editor,"＋ 3 h").click();button(editor,"＋ 2 h").click()
        editor.get_by_label("Valeur du délai").fill("37");editor.get_by_label("Unité du délai").select_option("1");button(editor,"Ajouter").click()
        button(editor,"Enregistrer").click();ready(pc)
        button(phone,"Famille").click();button(phone,"Rappels").click()
        row=phone.locator(".frow").filter(has_text="Rendez-vous rappel fictif")
        expect(row).to_contain_text("13h05",timeout=30000);expect(row).to_contain_text("3 h");expect(row).to_contain_text("2 h");expect(row).to_contain_text("37 min")
        row.get_by_role("button",name="Modifier Rendez-vous rappel fictif").click()
        dialog=phone.get_by_role("dialog",name="Modifier rendez-vous");expect(dialog.get_by_label("Délais de rappel",exact=True)).to_have_value("custom");expect(dialog.get_by_role("button",name="Retirer le rappel 37 min")).to_be_visible();button(dialog,"Retour").click()
        button(pc,"Paramètres").click();pc.locator("[data-setting=reminders]").click();pc.get_by_label("Type de rappel",exact=True).select_option("combined");pc.get_by_label("Sonnerie",exact=True).select_option("bell");ready(pc)
        button(phone,"Paramètres").click();phone.locator("[data-setting=reminders]").click();expect(phone.get_by_label("Type de rappel",exact=True)).to_have_value("combined",timeout=30000);expect(phone.get_by_label("Sonnerie",exact=True)).to_have_value("bell",timeout=30000)
        print(engine,"PASS event-specific reminder leads, exact edit time and sound preference synchronize between independent contexts",flush=True)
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
        expect(s.get_by_text("En attente d’acceptation : Famille de Senior fictif",exact=True)).to_be_visible(timeout=30000)
        d=account(pc)
        d.get_by_role("combobox",name="Accès à donner à senior_fixture_"+suffix,exact=True).select_option("senior")
        button(d,"Accepter").click()
        expect(d.get_by_role("button",name="Accepter",exact=True)).to_have_count(0,timeout=30000)
        pc.screenshot(path=str(PROOF/(engine+"-simple-real-members.png")))
        button(d,"Fermer").click()
        open_space(senior,s)
        expect(button(senior,"Famille")).to_have_count(0)
        expect(senior.locator(".senior-bottom-nav").get_by_role("button",name="Ajouter",exact=True)).to_have_count(0)
        expect(senior.locator(".daily-heading h1")).to_have_text(re.compile(r"^(Bonjour|Bonsoir), Senior fictif$"))
        expect(senior.locator(".album-picture img").first).to_be_visible(timeout=30000)
        expect(senior.locator(".weather-city")).to_have_text("Ville fictive",timeout=30000)
        expect(senior.locator(".weather-temperature")).to_have_text("18 °C",timeout=30000)
        assert any(d=="senior" and m=="GET" and host=="api.open-meteo.com" and path=="/v1/forecast" for d,m,host,path,q in requests),requests
        touch_info=lambda p:p.evaluate("()=>({locked:document.documentElement.dataset.touchZoom,points:navigator.maxTouchPoints,coarse:matchMedia('(pointer: coarse)').matches,touch:'ontouchstart' in window,viewport:document.querySelector('meta[name=viewport]').content})")
        mobile=touch_info(phone);desktop=touch_info(pc)
        assert mobile["locked"]=="off" and "user-scalable=no" in mobile["viewport"],mobile
        assert desktop["locked"]=="on" and "user-scalable=no" not in desktop["viewport"],desktop
        assert phone.evaluate("()=>!document.dispatchEvent(new Event('gesturestart',{cancelable:true}))")
        assert pc.evaluate("()=>document.dispatchEvent(new Event('gesturestart',{cancelable:true}))")
        senior.screenshot(path=str(PROOF/(engine+"-simple-senior.png")))
        upload(pc,"Souvenir nouveau",[10,70,200])
        expect(senior.locator('.album-picture img[alt="Souvenir nouveau"]')).to_be_visible(timeout=30000)
        print(engine,"PASS senior receives newly uploaded image without reload",flush=True)
        # Actual reminder on an independent read-only senior, acknowledged while offline,
        # queued in the encrypted vault and synchronized to the family's live view.
        button(pc,"Rappels").click();button(pc,"＋ Nouveau rendez-vous").click()
        dlg=pc.get_by_role("dialog",name="Nouveau rendez-vous")
        dlg.get_by_label("Nom du rendez-vous").fill("Confirmation fictive senior")
        target=pc.evaluate("""()=>{const n=new Date(),d=new Date(n.getTime()+15*60000);return {tomorrow:d.getDate()!==n.getDate(),hour:String(d.getHours()).padStart(2,'0'),minute:String(d.getMinutes()).padStart(2,'0')}}""")
        button(dlg,"Demain" if target["tomorrow"] else "Aujourd’hui").click()
        dlg.get_by_label("Heure du rendez-vous",exact=True).select_option(target["hour"])
        dlg.get_by_label("Minutes du rendez-vous",exact=True).select_option(target["minute"])
        dlg.get_by_label("Délais de rappel",exact=True).select_option("custom")
        if button(dlg,"Retirer le rappel 1 h").is_visible():button(dlg,"Retirer le rappel 1 h").click()
        button(dlg,"Enregistrer").click();ready(pc)
        receipt=pc.locator(".frow").filter(has_text="Confirmation fictive senior")
        expect(receipt.locator(".reminder-confirmations summary")).to_have_text("0/1 rappels confirmés",timeout=30000)
        alert=senior.get_by_role("dialog",name="Rappel de rendez-vous")
        expect(alert).to_contain_text("Confirmation fictive senior",timeout=30000)
        senior.clock.install()
        c3.set_offline(True)
        button(alert,"J’ai bien compris").click();expect(alert).to_have_count(0)
        expect(receipt.locator(".reminder-confirmations summary")).to_have_text("0/1 rappels confirmés")
        indicator=senior.locator(".cloud-sync-square")
        expect(indicator).to_have_attribute("data-tone","orange",timeout=30000)
        senior.screenshot(path=str(PROOF/(engine+"-sync-orange.png")))
        indicator.click()
        senior.clock.fast_forward(61000)
        expect(indicator).to_have_attribute("data-tone","red")
        senior.screenshot(path=str(PROOF/(engine+"-sync-red.png")))
        indicator.click()
        expect(receipt.locator(".reminder-confirmations summary")).to_have_text("0/1 rappels confirmés")
        c3.set_offline(False)
        ready(senior)
        senior.screenshot(path=str(PROOF/(engine+"-sync-recovered.png")))
        expect(receipt.locator(".reminder-confirmations summary")).to_have_text("1/1 rappels confirmés",timeout=30000)
        receipt.locator(".reminder-confirmations summary").click()
        expect(receipt.locator(".ack-confirmed")).to_contain_text("15 min avant : Confirmé")
        print(engine,"PASS read-only senior acknowledgment queued offline and confirmed live in separate family session",flush=True)
        senior.reload(wait_until="domcontentloaded")
        ready(senior)
        expect(button(senior,"Famille")).to_have_count(0)
        expect(senior.locator(".daily-heading h1")).to_have_text(re.compile(r"^(Bonjour|Bonsoir), Senior fictif$"))
        # A gift configured for this family/device is scoped to the authorized workspace.
        # A read-only senior must never be shown an Add tutorial or gain editing permissions.
        family_key=senior.evaluate("""()=>{const saved=localStorage.getItem('journy-v11-trusted-space');return 'journy-gift-v1:family:'+saved.split(':').at(-1)}""")
        senior.evaluate("""k=>localStorage.setItem(k,JSON.stringify({stage:-1,signature:'Bapt'}))""",family_key)
        senior.reload(wait_until="domcontentloaded")
        expect(senior.locator(".gift-overlay")).to_have_attribute("data-gift-stage","-1",timeout=30000)
        expect(senior.get_by_role("heading",name="Bonjour Senior fictif")).to_be_visible()
        expect(pc.locator(".gift-overlay")).to_have_count(0)
        button(senior,"Ouvrir mon cadeau").click()
        for i in range(6):
            expect(senior.locator(".gift-overlay")).to_have_attribute("data-gift-stage",str(i))
            button(senior,"Suivant").click()
        expect(senior.locator(".gift-overlay")).to_have_attribute("data-gift-stage","6")
        expect(senior.locator(".shell.page-week")).to_be_visible()
        expect(senior.locator(".senior-bottom-nav").get_by_role("button",name="Ajouter",exact=True)).to_have_count(0)
        expect(senior.locator(".weekhead .primary,.weekhead .birthday-add")).to_have_count(0)
        expect(senior.locator("button.cal-slot")).to_have_count(0)
        senior.screenshot(path=str(PROOF/(engine+"-gift-reader-week.png")),animations="disabled")
        button(senior,"Terminer").click()
        expect(senior.get_by_text("Créé par Bapt, pour sa mamie chérie.",exact=True)).to_be_visible()
        button(senior,"Découvrir mon Journy").click()
        expect(senior.locator(".gift-overlay")).to_have_count(0)
        expect(senior.locator(".focus-display.page-today")).to_be_visible()
        assert senior.evaluate("k=>localStorage.getItem(k)===null",family_key)
        senior.evaluate("localStorage.setItem('journy-display-focus-v1','off')")
        senior.reload(wait_until="domcontentloaded");ready(senior)
        expect(senior.locator(".gift-overlay")).to_have_count(0)
        expect(button(senior,"Famille")).to_have_count(0)
        print(engine,"PASS device-local gift with actual authorized senior, no Add step, no cross-device replay",flush=True)
        print(engine,"PASS named family determines senior greeting across independent sessions; touch zoom disabled only on touch",flush=True)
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
        select_space(pc,d,"Famille de Senior fictif")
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
        fresh=auth(pc,"fresh_fixture_"+suffix,"Fictional-fresh-"+suffix,True)
        assert "LOCAL_PRIVATE_SENTINEL" not in pc.locator("body").inner_text()
        assert pc.locator(".shell,.album-picture").count()==0
        button(fresh,"Créer un espace familial").click()
        fresh.get_by_label("Nom de la famille",exact=True).fill("Espace neuf fictif")
        fresh.get_by_label("Code de famille à choisir",exact=True).fill("87654321")
        button(fresh,"Créer la famille").click()
        open_space(pc,fresh)
        button(pc,"Senior").click()
        expect(pc.locator(".daily-heading h1")).to_have_text(re.compile(r"^(Bonjour|Bonsoir)$"))
        expect(pc.locator(".album-placeholder")).to_be_visible(timeout=30000)
        expect(pc.locator(".album-picture img")).to_have_count(0)
        assert "LOCAL_PRIVATE_SENTINEL" not in pc.locator("body").inner_text()
        print(engine,"PASS a different new account starts with a neutral empty family and no previous local photo or name",flush=True)
    finally:
        c1.close();c2.close();c3.close()
with sync_playwright() as p:
    name=sys.argv[1]
    b=getattr(p,name).launch()
    try:run(b,name)
    finally:b.close()
