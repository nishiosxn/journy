"""Members gains scrolling, existing exceptions stay unchanged; birthdays remain paginated."""
import os
from playwright.sync_api import sync_playwright,expect
engine=os.environ["JOURNY_BROWSER"];url=os.environ["JOURNY_TEST_URL"]
with sync_playwright() as p:
    browser=getattr(p,engine).launch()
    for size in [{"width":1200,"height":800},{"width":390,"height":844},{"width":844,"height":390}]:
        page=browser.new_page(viewport=size,has_touch=size["width"]<900,is_mobile=size["width"]<900)
        page.goto(url,wait_until="domcontentloaded")
        def click(n):page.get_by_role("button",name=n,exact=True).click()
        def overflow():return page.locator(".shell.family .content").evaluate("e=>getComputedStyle(e).overflowY")
        click("Famille");click("Membres");assert overflow()=="auto"
        content=page.locator(".shell.family .content")
        content.evaluate("e=>{const el=document.createElement('div');el.style.cssText='height:1200px;flex:none';el.dataset.fixture='scroll';e.append(el);e.scrollTop=e.scrollHeight}")
        assert content.evaluate("e=>e.scrollTop>0")
        # A long Members panel must not move any ancestor, header, or nav.
        content.evaluate("e=>e.scrollTop=0")
        header=page.locator(".shell.family>.bar");nav=page.locator(".shell.family .side")
        h0=header.bounding_box();n0=nav.bounding_box()
        rect=content.bounding_box()
        page.mouse.move(rect["x"]+rect["width"]/2,rect["y"]+rect["height"]/2)
        mobile_webkit=engine=="webkit" and size["width"]<900
        if mobile_webkit:
            # Playwright mobile WebKit has no mouse wheel or native swipe API.
            # Verify actual DOM scrolling and geometry; physical touch remains a device check.
            content.evaluate("e=>e.scrollBy(0,600)")
        else:
            page.mouse.wheel(0,600)
        page.wait_for_function("()=>document.querySelector('.shell.family .content').scrollTop>0")
        assert page.evaluate("""()=>{const h=document.documentElement,b=document.body,a=document.querySelector('#app'),s=document.querySelector('.shell.family'),l=s.querySelector('.familylayout'),c=l.querySelector('.content');window.scrollTo(0,10000);b.scrollTop=10000;a.scrollTop=10000;s.scrollTop=10000;l.scrollTop=10000;return window.scrollY===0&&[h,b,a,s,l].every(e=>e.scrollTop===0)&&c.scrollTop>0&&c.getBoundingClientRect().bottom<=innerHeight+1&&getComputedStyle(b).position==='fixed'}"""),size
        assert header.bounding_box()==h0 and nav.bounding_box()==n0,size
        content.evaluate("e=>e.scrollTop=e.scrollHeight")
        assert content.evaluate("e=>e.scrollHeight-e.scrollTop-e.clientHeight<=2")
        # At the bottom the scroll cannot transfer to the document.
        if mobile_webkit:
            content.evaluate("e=>e.scrollBy(0,2000)")
        else:
            page.mouse.wheel(0,2000)
        page.wait_for_timeout(150)
        assert page.evaluate("()=>window.scrollY===0&&document.body.scrollTop===0")
        assert header.bounding_box()==h0 and nav.bounding_box()==n0

        content.evaluate("e=>e.querySelector('[data-fixture=scroll]').remove()")
        click("Paramètres");assert overflow()=="auto"
        assert page.evaluate("()=>getComputedStyle(document.body).position!=='fixed'")
        for name in ["Vue d’ensemble","Calendrier","Rappels","Photos","Petits mots"]:
            click(name);assert overflow()=="hidden",name
        # Existing Help center already scrolls; preserve its original behavior.
        click("Aide et tutoriels");assert overflow()=="auto"
        click("Anniversaires");assert overflow()=="hidden"
        expect(page.get_by_role("heading",name="Anniversaires",exact=True)).to_be_visible()
        click("Ajouter un anniversaire")
        d=page.get_by_role("dialog",name="Anniversaire annuel")
        d.get_by_label("Prénom ou nom").fill("Fixture anniversaire")
        d.get_by_label("Date de naissance").fill("2000-01-15")
        click("Enregistrer l’anniversaire")
        expect(d).to_have_count(0)
        # Find by pagination even if local demo contains other birthdays.
        for _ in range(20):
            if page.get_by_text("Fixture anniversaire",exact=True).count():break
            page.get_by_role("button",name="Anniversaires suivants").click()
        expect(page.get_by_text("Fixture anniversaire",exact=True)).to_be_visible()
        click("Modifier Fixture anniversaire")
        d.get_by_label("Prénom ou nom").fill("Fixture modifiée")
        click("Enregistrer l’anniversaire")
        expect(page.get_by_text("Fixture modifiée",exact=True)).to_be_visible()
        click("Modifier Fixture modifiée")
        page.once("dialog",lambda x:x.accept())
        click("Supprimer")
        expect(d).to_have_count(0)
        expect(page.get_by_text("Fixture modifiée",exact=True)).to_have_count(0)
        click("Senior")
        expect(page.locator(".shell.senior")).to_be_visible()
        assert page.evaluate("""()=>{const h=document.documentElement,b=document.body,s=document.querySelector('.shell.senior');window.scrollTo(0,1000);return getComputedStyle(h).overflowY==='hidden'&&getComputedStyle(b).overflowY==='hidden'&&window.scrollY===0&&s.getBoundingClientRect().bottom<=innerHeight+1}"""),size
        print("PASS",engine,size,"members, settings, birthdays, senior scroll lock",flush=True)
        page.close()
    browser.close()
    print("PASS",engine,"members-only scroll, settings preserved, birthdays CRUD and fixed layout")
