"""Emulates a failed HTTPS request on an Android 5/Chrome 95 UA, not a physical test."""
import json,os,sys
from playwright.sync_api import sync_playwright,expect
fixture=json.load(open(os.environ["JOURNY_WEATHER_TEST_FIXTURE"]))
engine=sys.argv[1]
with sync_playwright() as p:
    browser=getattr(p,engine).launch()
    ctx=browser.new_context(viewport={"width":1024,"height":768},has_touch=True,service_workers="block",user_agent="Mozilla/5.0 (Linux; Android 5.1.1; SM-T533) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/95.0.4638.74 Safari/537.36")
    blocked=[]
    def reject_direct(route):
        blocked.append(True)
        route.abort("failed")
    ctx.route("https://api.open-meteo.com/**",reject_direct)
    page=ctx.new_page()
    page.goto("http://127.0.0.1:4173/",wait_until="domcontentloaded")
    card=page.locator(".access-card")
    card.get_by_label("Identifiant",exact=True).fill(fixture["username"])
    card.get_by_label("Mot de passe",exact=True).fill(fixture["password"])
    card.get_by_role("button",name="Se connecter",exact=True).click()
    card.get_by_role("button",name="Ouvrir l’espace",exact=True).click(timeout=30000)
    expect(page.locator(".cloud-indicator")).to_have_attribute("data-state","ready",timeout=30000)
    weather=page.locator(".weather-card")
    expect(weather.locator(".weather-city")).to_have_text("Ville fictive",timeout=30000)
    expect(weather.locator(".weather-temperature")).to_have_text("12 °C",timeout=30000)
    expect(weather.locator(".weather-condition")).to_have_text("Couvert")
    assert blocked,"direct HTTPS failure must actually occur"
    assert not page.evaluate("()=>Object.keys(localStorage).some(k=>k.startsWith('journy-beta-weather:43.123'))"),"private forecast must not be persisted"
    print("PASS",engine,"legacy user-agent, direct network failure, real authenticated local Convex relay, visible forecast",flush=True)
    ctx.close()
    browser.close()
