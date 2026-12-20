import os
import secrets
import subprocess
import tempfile
import time
import urllib.request

from playwright.sync_api import sync_playwright

with tempfile.TemporaryDirectory() as tmp:
    key = secrets.token_hex(24)
    proc = subprocess.Popen(
        [
            "uvicorn",
            "pilot.app:factory",
            "--factory",
            "--port",
            "8152",
            "--log-level",
            "error",
        ],
        env=dict(
            os.environ,
            DP_OWNER=key,
            DP_DB=tmp + "/test.db",
            DP_SEED=os.getenv("DP_SEED", "example.json"),
        ),
    )
    try:
        url = "http://127.0.0.1:8152/"
        for i in range(50):
            try:
                urllib.request.urlopen(url)
                break
            except OSError:
                time.sleep(0.1)
        with sync_playwright() as p:
            browser = p.chromium.launch(
                executable_path=os.getenv("CHROME"), args=["--no-sandbox"]
            )
            page = browser.new_page(viewport={"width": 390, "height": 840})
            page.set_default_timeout(3000)
            page.on("pageerror", lambda e: print(e))
            page.on("dialog", lambda d: d.accept())
            page.goto(url)
            page.fill("#token", key)
            page.click("#login button")
            page.wait_for_selector("article")
            assert page.locator("article").count() > 0
            assert not page.locator("#login").is_visible()

            def click(label):
                page.get_by_role("button", name=label, exact=True).first.click()

            for tab in [
                "Portfolio",
                "Controls",
                "Audit",
                "Inventory",
                "Treasury",
                "Research",
            ]:
                click(tab)
                assert page.evaluate("document.documentElement.scrollWidth") <= 390, tab
            page.fill("[name=text]", "contrast")
            click("Queue")
            click("Run local search")
            page.wait_for_selector("pre")
            click("Portfolio")
            click("Pause")
            page.wait_for_selector('button:text("Resume")')
            with page.expect_download() as dl:
                click("Reclaim")
            assert "reclaimed" in dl.value.path().read_text()
            from pathlib import Path

            page.goto(Path("prototypes/contrast/index.html").resolve().as_uri())
            page.fill(
                "#pairs",
                "dark #000000 #FFFFFF\nwhite #FFFFFF #FFFFFF\ntest #777777 #FFFFFF",
            )
            page.click("#check")
            assert "21.000" in page.inner_text(
                "#results"
            ) and "4.478" in page.inner_text("#results")
            browser.close()
    finally:
        proc.terminate()
        proc.wait()
