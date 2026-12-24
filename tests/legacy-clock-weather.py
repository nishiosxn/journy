"""Targeted app browser test; CSS fallback simulation is not an Android physical test."""
from datetime import datetime
import os,re
from playwright.sync_api import sync_playwright,expect

URL=os.environ["JOURNY_TEST_URL"]
ENGINE=os.environ["JOURNY_BROWSER"]
with sync_playwright() as p:
    browser=getattr(p,ENGINE).launch()
    for legacy in (False,True):
        ctx=browser.new_context(viewport={"width":1024,"height":768},timezone_id="Europe/Paris",has_touch=True,service_workers="block")
        removed=[]
        def css(route):
            response=route.fetch()
            if legacy:
                body,count=re.subn(r"font-size\s*:[^;{}]*cqi\b[^;{}]*;?", "", response.text())
                removed.append(count)
                route.fulfill(response=response,body=body)
            else:
                route.fulfill(response=response)
        ctx.route("**/*.css",css)
        outcome={"ok":True}
        def forecast(route):
            if outcome["ok"]:
                route.fulfill(json={"current":{"temperature_2m":12,"weather_code":3,"is_day":1}},headers={"Access-Control-Allow-Origin":"*"})
            else:
                route.abort("failed")
        ctx.route("https://api.open-meteo.com/**",forecast)
        page=ctx.new_page()
        page.clock.install(time=datetime.fromisoformat("2026-12-24T16:01:00+01:00"))
        page.goto(URL,wait_until="domcontentloaded")
        clock=page.locator(".bento-clock")
        expect(clock).to_be_visible()
        expect(clock.locator(".clock-weekday")).to_have_text("jeudi")
        expect(clock.locator(".date")).to_have_text("24 décembre")
        if legacy:
            assert sum(removed)>0,"No cqi font rules removed; fallback test ineffective"
        for w,h in [(1024,768),(1024,600),(800,480)]:
            page.set_viewport_size({"width":w,"height":h})
            result=clock.evaluate("""e=>{const r=e.getBoundingClientRect();const els=[...e.children];return {day:parseFloat(getComputedStyle(els[0]).fontSize),date:parseFloat(getComputedStyle(els[2]).fontSize),fits:els.every(c=>{const b=c.getBoundingClientRect();return b.top>=r.top-1&&b.bottom<=r.bottom+1&&c.scrollWidth<=c.clientWidth+1})}}""")
            assert result["fits"],(legacy,w,h,result)
            assert result["day"]>=20 and result["date"]>=16,(legacy,w,h,result)
            print("PASS",ENGINE,"without cqi font-size" if legacy else "modern",w,h,result,flush=True)
        if legacy:
            page.set_viewport_size({"width":1024,"height":768})
            page.get_by_role("button",name="Famille",exact=True).click()
            page.get_by_role("button",name="Paramètres",exact=True).click()
            page.locator('[data-setting="configuration"]').click()
            page.get_by_text("Diagnostic météo",exact=True).click()
            button=page.get_by_role("button",name="Tester la connexion météo",exact=True)
            button.click()
            expect(page.get_by_text("Connexion météo opérationnelle.",exact=True)).to_be_visible()
            outcome["ok"]=False
            button.click()
            expect(page.get_by_text("Connexion HTTPS impossible (réseau, certificat ou CORS)",exact=True)).to_be_visible()
            print("PASS",ENGINE,"new diagnostic UI distinguishes HTTPS failure from success",flush=True)
        ctx.close()
    browser.close()
