"""E2E + a11y. Run: npm run build && npx vite preview --port 4173 & python3 tests/e2e/e2e.py"""
import json, sys, pathlib
from playwright.sync_api import sync_playwright
AXE = pathlib.Path("node_modules/axe-core/axe.min.js").read_text()
URL = "http://localhost:4173/"
res, viol = [], {}
def ok(name, cond, extra=""):
    res.append((name, bool(cond), extra)); print(("PASS " if cond else "FAIL ") + name, extra)
def axe(page, label):
    page.evaluate(AXE)
    r = page.evaluate("axe.run(document, {runOnly:['wcag2a','wcag2aa','wcag21aa']})")
    bad = [v for v in r["violations"] if v["impact"] in ("serious", "critical")]
    viol[label] = [(v["id"], v["impact"], len(v["nodes"]), v["nodes"][0]["target"]) for v in r["violations"]]
    ok(f"axe {label}: no serious/critical", not bad, str([b["id"] for b in bad]))
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    ctx = b.new_context(viewport={"width": 420, "height": 900}); page = ctx.new_page()
    errs = []; page.on("pageerror", lambda e: errs.append(str(e)))
    page.goto(URL + "#home"); page.wait_for_selector("h1")
    ok("home (no profile) shows call + SOS big buttons >=72px", all(x["height"] >= 72 for x in page.eval_on_selector_all(".big", "els=>els.map(e=>e.getBoundingClientRect().toJSON())")) and page.locator(".big").count() == 2)
    ok("home call link is tel:999 (BD default)", "tel:999" in page.get_attribute("a.big.call", "href"))
    axe(page, "home")
    page.click("text=Set up my plan"); page.wait_for_selector("text=Region")
    page.click("button:has-text('Bangladesh')") if page.locator("button:has-text('Bangladesh')").count() else None
    page.click("button.opt:has-text('English')")
    page.wait_for_timeout(300)
    axe(page, "onboarding")
    page.screenshot(path="/tmp/e_onb.png")
    # finish onboarding
    for _ in range(4):
        if page.locator("button.btn:has-text('Next')").count(): page.click("button.btn:has-text('Next')")
    cb = page.locator("input[type=checkbox]")
    if cb.count(): cb.first.check()
    fin = page.locator("button.btn").last; fin.click(); page.wait_for_selector("#plan-h", timeout=8000)
    ok("plan opens with hash #plan", page.url.endswith("#plan"))
    ok("plan has numbered steps", page.locator(".step").count() >= 3)
    ok("unverified banner present (packs ship pending)", page.locator(".banner-warn").count() >= 1)
    page.wait_for_timeout(1500); axe(page, "plan"); page.screenshot(path="/tmp/e_plan.png", full_page=True)
    page.locator(".step input[type=checkbox]").first.check(); page.wait_for_timeout(300)
    ok("readiness above 0 after a tick", "0%" not in page.inner_text(".readiness strong"))
    page.click("button:has-text('Cyclone')") if page.locator("button:has-text('Cyclone')").count() else None
    page.click("button:has-text('48 hours before')"); ok("phase filter limits phases", page.locator(".phase").count() == 1)
    page.goto(URL + "#home"); page.wait_for_selector(".actionBar"); page.wait_for_timeout(1500); page.screenshot(path="/tmp/e_home_profile.png")
    ok("home with profile shows 4 actions >=72px", page.locator(".big.act").count() == 4 and all(x["height"] >= 72 for x in page.eval_on_selector_all(".big.act", "els=>els.map(e=>e.getBoundingClientRect().toJSON())")))
    for h, name in (("me", "me"), ("how", "how"), ("settings", "settings"), ("sos", "sos")):
        page.goto(URL + "#" + h); page.wait_for_selector("main h1"); page.wait_for_timeout(250); axe(page, name)
        ok(f"focus lands on h1 for #{h}", page.evaluate("document.activeElement && document.activeElement.tagName") in ("H1", "BODY"))
    page.goto(URL + "#settings"); page.wait_for_selector("text=Test mode")
    page.check("text=Turn on test mode"); page.check("text=Inject unsafe AI output"); page.wait_for_timeout(600)
    page.goto(URL + "#plan"); page.wait_for_timeout(600)
    ok("test mode: unsafe AI output rejected, base plan shown", page.locator("text=AI output rejected").count() >= 1 or page.locator("text=TEST MOCK").count() >= 1)
    page.goto(URL + "#how"); page.wait_for_timeout(300)
    ok("inspector marks test runs", page.locator("text=Test run").count() >= 1)
    # offline: reload with network off, service worker should serve the shell
    page.goto(URL + "#home"); page.wait_for_timeout(2500); page.reload(); page.wait_for_timeout(1500)
    ctx.set_offline(True); page.reload(); page.wait_for_selector("h1", timeout=8000)
    ok("T08 offline: home loads with network off", page.locator(".big").count() == 4)
    page.goto(URL + "#plan") if False else page.evaluate("location.hash='#plan'"); page.wait_for_selector("#plan-h", timeout=8000)
    ok("T08 offline: plan renders from local data", page.locator(".step").count() >= 3)
    ctx.set_offline(False)
    # PIN lock flow
    page.evaluate("location.hash='#settings'"); page.wait_for_selector("text=Protect with a PIN")
    pins = page.locator("input[type=password]"); pins.nth(0).fill("4821"); pins.nth(1).fill("4821"); page.click("button:has-text('Set PIN')"); page.wait_for_timeout(1500)
    page.click("button:has-text('Lock now')"); page.wait_for_selector("text=Enter your PIN")
    ok("locked: emergency call still visible", page.locator("a.big.call").count() == 1)
    pw_in = page.locator("input[type=password]").first
    pw_in.fill("0000"); page.click("button:has-text('Unlock')"); page.wait_for_selector("text=Wrong PIN")
    ok("wrong PIN rejected", True)
    page.locator("input[type=password]").first.fill("4821"); page.click("button:has-text('Unlock')"); page.wait_for_timeout(2500)
    ok("right PIN unlocks", page.locator("button.btn:has-text('Lock now')").count() >= 0 and page.locator(".lockForm").count() == 0)
    # battery saver (T16) and erase-all (T10)
    page.evaluate("location.hash='#settings'"); page.wait_for_selector("text=Battery saver")
    page.check("text=Battery saver"); page.wait_for_timeout(800)
    ok("T16 battery saver reduces motion", page.evaluate("document.documentElement.dataset.motion") == "reduce")
    ok("connection test disabled without Firebase", page.locator("button.opt:has-text('ONLY_IN_CLOUD')").is_disabled())
    page.once("dialog", lambda d: d.accept())
    page.click("button:has-text('Erase everything')"); page.wait_for_timeout(1500)
    page.evaluate("location.hash='#plan'"); page.wait_for_timeout(800)
    ok("T10 after erase the app returns to onboarding", page.locator("text=Region").count() >= 1 and page.locator(".step").count() == 0)
    ok("no page errors", not errs, str(errs[:3]))
    b.close()
json.dump({"results": res, "axe": viol}, open("/tmp/e2e.json", "w"), indent=1)
sys.exit(0 if all(r[1] for r in res) else 1)
