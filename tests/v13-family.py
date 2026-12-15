"""V1.3 local browser behavior. Fictional data only, both engines."""
from playwright.sync_api import sync_playwright,expect
from datetime import datetime
import os,json
with sync_playwright() as p:
    browser=getattr(p,os.environ["JOURNY_BROWSER"]).launch()
    page=browser.new_page(viewport={"width":1280,"height":800},timezone_id="Europe/Paris")
    page.clock.set_fixed_time(datetime.fromisoformat("2026-12-15T07:00:00+01:00"))
    page.goto(os.environ["JOURNY_TEST_URL"])
    def click(name):page.get_by_role("button",name=name,exact=True).click()
    click("Famille");click("Photos")
    expect(page.get_by_role("button",name="Carnet",exact=False)).to_have_attribute("aria-pressed","true")
    photo=page.locator(".photo-card-open").first
    expect(photo).to_be_visible()
    photo.click()
    d=page.get_by_role("dialog",name="Modifier le souvenir")
    expect(d).to_be_visible()
    d.get_by_label("Légende").fill("Souvenir fictif V1.3")
    d.get_by_role("button",name="Enregistrer le souvenir").click()
    expect(page.get_by_role("button",name="Modifier le souvenir Souvenir fictif V1.3")).to_be_visible()
    page.reload()
    click("Famille");click("Photos")
    expect(page.get_by_role("button",name="Modifier le souvenir Souvenir fictif V1.3")).to_be_visible()
    click("Rappels");click("Historique")
    expect(page.get_by_text("Aucun rendez-vous passé.",exact=True)).to_be_visible()
    click("À venir / en cours")
    expect(page.locator(".family-list .frow").first).to_be_visible()
    click("Paramètres")
    expect(page.locator("[data-setting=gift]")).to_be_visible()
    page.locator("[data-setting=reminders]").click()
    expect(page.get_by_role("heading",name="Voix",exact=True)).to_be_visible()
    print("PASS V1.3 gallery default, caption persistence, reminder filters",flush=True)
    browser.close()
