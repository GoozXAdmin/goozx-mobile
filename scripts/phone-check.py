"""End to end check of the demo build, run in Chromium at real phone sizes with touch and a phone user agent.

It signs up, verifies identity, sends money, pays a bill and checks every screen fits the width.
Run it against a demo web export (see CONTRIBUTING.md, "Phone check"):

    pip install playwright && python3 -m playwright install chromium
    AIRX_PREVIEW_URL=http://localhost:8080/index.html python3 scripts/phone-check.py "Pixel 7" 412 915 pixel7

Screenshots and a JSON summary are written to AIRX_CHECK_OUT (default: ./check-output).
"""
import asyncio, json, os, sys, time
from playwright.async_api import async_playwright

URL = os.environ.get("AIRX_PREVIEW_URL", "http://localhost:8080/index.html")
OUT = os.environ.get("AIRX_CHECK_OUT", "check-output")
os.makedirs(OUT, exist_ok=True)
SAMPLE_ID = os.path.join(OUT, "sample-id.png")
if not os.path.exists(SAMPLE_ID):
    # A plain 1x1 PNG stands in for an ID photo; the demo server accepts any image.
    import base64
    open(SAMPLE_ID, "wb").write(base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="))
PROFILE, W, H, TAG = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
results = []
errors = []
shots = []


def vis(pg, t, exact=True):
    return pg.get_by_text(t, exact=exact).locator("visible=true").last


async def body(pg):
    return (await pg.inner_text("body")).replace("\n", " | ")


async def snap(pg, name):
    await pg.wait_for_timeout(700)
    p = os.path.join(OUT, f"{TAG}_{len(shots):02d}_{name}.png")
    await pg.screenshot(path=p)
    shots.append(p)
    over = await pg.evaluate("document.documentElement.scrollWidth - window.innerWidth")
    if over > 2:
        errors.append(f"{name}: page wider than screen by {over}px")


async def step(name, coro):
    t = time.time()
    try:
        await coro
        results.append((name, "PASS", round(time.time() - t, 1), ""))
    except Exception as e:
        results.append((name, "FAIL", round(time.time() - t, 1), str(e).split("\n")[0][:160]))


async def field(pg, label, value):
    await pg.locator(f'xpath=//div[normalize-space(text())="{label}"]/following::input[1]').first.fill(value)


async def pick(pg, label, option):
    await pg.locator(f'[aria-label^="{label}:"]').last.click()
    await pg.wait_for_timeout(450)
    await vis(pg, option).click()
    await pg.wait_for_timeout(350)


async def goto_login(pg):
    await pg.goto(URL)
    await pg.wait_for_timeout(3000)
    if await pg.get_by_text("I have an account").count():
        await vis(pg, "I have an account").click()
        await pg.wait_for_timeout(800)


async def login(pg, email, pw):
    await goto_login(pg)
    ins = pg.locator("input:visible")
    await ins.nth(0).fill(email)
    await ins.nth(1).fill(pw)
    await vis(pg, "Login").click()
    await pg.wait_for_timeout(2500)


async def logout(pg):
    await vis(pg, "Profile").click()
    await pg.wait_for_timeout(900)
    await pg.mouse.wheel(0, 4000)
    await pg.wait_for_timeout(400)
    await vis(pg, "Log out").click()
    await pg.wait_for_timeout(900)
    if await pg.get_by_text("Log out", exact=True).count() > 1:
        await vis(pg, "Log out").click()
        await pg.wait_for_timeout(900)


async def expect(pg, text, exact=False):
    b = await body(pg)
    if text not in b:
        raise AssertionError(f'expected "{text}" on screen, saw: {b[:140]}')


async def main():
    async with async_playwright() as p:
        prof = dict(p.devices[PROFILE])
        prof.pop("default_browser_type", None)
        prof["viewport"] = {"width": W, "height": H}
        prof["screen"] = {"width": W, "height": H}
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        ctx = await b.new_context(**prof)
        pg = await ctx.new_page()
        pg.on("pageerror", lambda e: errors.append("JS: " + str(e)[:200]))
        pg.on("dialog", lambda d: asyncio.ensure_future(d.accept()))

        # 1. Welcome
        async def welcome():
            await pg.goto(URL)
            await pg.wait_for_timeout(3500)
            await expect(pg, "Send money to Ethiopia in minutes.")
            await expect(pg, "Demo")
            await snap(pg, "welcome")
        await step("Welcome screen and map", welcome())

        # 2. Sign up: weak password blocked, strong one goes to code, then login
        async def signup():
            await vis(pg, "Get started").click()
            await pg.wait_for_timeout(1200)
            ins = pg.locator("input:visible")
            for i, v in enumerate(["Selam Girma", "0911223344", f"selam.{TAG}@test.com", "123", "123"]):
                await ins.nth(i).fill(v)
            await pg.mouse.wheel(0, 2000)
            await vis(pg, "Create account").click()
            await pg.wait_for_timeout(1200)
            await expect(pg, "Password must be at least 8 characters long.")
            ins = pg.locator("input:visible")
            await ins.nth(3).fill("Strong#2026")
            await ins.nth(4).fill("Strong#2026")
            await vis(pg, "Create account").click()
            await pg.wait_for_timeout(2000)
            await expect(pg, "Check your email")
            await snap(pg, "signup_code")
            await pg.locator("input").last.fill("123456")
            await pg.wait_for_timeout(400)
            await vis(pg, "Verify and continue").click()
            await pg.wait_for_timeout(2000)
            await expect(pg, "Email verified")
        await step("Sign up (weak password blocked, then account created)", signup())

        async def wrong_pw():
            await login(pg, "new@airx.test", "WrongPass1!")
            await expect(pg, "Incorrect email, phone or password")
            await snap(pg, "login_wrong")
        await step("Login with wrong password is rejected", wrong_pw())

        async def unknown():
            await login(pg, "nobody@nowhere.com", "Whatever1!")
            await expect(pg, "Incorrect email, phone or password")
        await step("Login with unknown account is rejected", unknown())

        # 3. New account from sign up goes to verification
        async def kyc():
            await login(pg, f"selam.{TAG}@test.com", "Strong#2026")
            await expect(pg, "Verify your identity")
            await snap(pg, "kyc_hub")
            await expect(pg, "1 of 4 done")  # email already confirmed at sign up
            await vis(pg, "Continue").click()
            await pg.wait_for_timeout(1500)
            await pick(pg, "Country of residence", "United States")
            await pick(pg, "State", "California")
            await vis(pg, "San Jose").click()
            await field(pg, "Date of birth", "01151990")
            await field(pg, "License number", "D1234567")
            await field(pg, "Social Security number", "123456789")
            await field(pg, "Occupation", "Nurse")
            await pick(pg, "Source of funds", "Employment or salary")
            await pick(pg, "Expected monthly amount", "Under $1,000")
            await snap(pg, "kyc_about")
            await vis(pg, "Save and continue").click()
            await pg.wait_for_timeout(1500)
            await field(pg, "Street address", "1450 Market Street")
            await field(pg, "ZIP code", "95112")
            await snap(pg, "kyc_address")
            await vis(pg, "Save and continue").click()
            await pg.wait_for_timeout(1500)
            for _ in range(2):
                async with pg.expect_file_chooser() as fc:
                    await pg.get_by_text("Upload", exact=True).locator("visible=true").first.click()
                await (await fc.value).set_files(SAMPLE_ID)
                await pg.wait_for_timeout(1800)
            await snap(pg, "kyc_id")
            await vis(pg, "Continue").click()
            await pg.wait_for_timeout(2000)
            await expect(pg, "Everything looks good")
            await pg.locator('[role="checkbox"]').last.click()
            await vis(pg, "Submit for review").click()
            await pg.wait_for_timeout(1800)
            await expect(pg, "Under review")
            await expect(pg, "approval happens automatically")
            await snap(pg, "kyc_review_status")
        await step("Identity verification, all steps with ID photos", kyc())

        async def gate():
            await vis(pg, "Back to home").click()
            await pg.wait_for_timeout(1500)
            await vis(pg, "Send money").click()
            await pg.wait_for_timeout(1800)
            await expect(pg, "Under review")
        await step("Sending is blocked while under review", gate())

        async def relogin():
            await vis(pg, "Back to home").click()
            await pg.wait_for_timeout(1200)
            await logout(pg)
            await login(pg, f"selam.{TAG}@test.com", "Strong#2026")
            await expect(pg, "Your identity is under review")
            b = await body(pg)
            if "Start verification" in b:
                raise AssertionError("verification shown again")
            await snap(pg, "relogin_home")
        await step("Log out and back in keeps verification (no repeat)", relogin())

        async def approved():
            await pg.wait_for_timeout(19000)
            await vis(pg, "Rates").click()
            await pg.wait_for_timeout(800)
            await vis(pg, "Home").click()
            await pg.wait_for_timeout(2500)
            b = await body(pg)
            if "under review" in b:
                raise AssertionError("still under review after approval")
        await step("Approval shows up on Home", approved())

        # 4. Send money with the ready made verified account
        async def send():
            await logout(pg)
            await login(pg, "verified@airx.test", "Demo1234!")
            await snap(pg, "home")
            await vis(pg, "Send money").click()
            await pg.wait_for_timeout(2000)
            await pg.get_by_text("Commercial Bank of Ethiopia").locator("visible=true").first.click()
            await vis(pg, "Continue").click()
            await pg.wait_for_timeout(1500)
            for k in "200":
                await vis(pg, k).click()
            await pg.wait_for_timeout(1200)
            await pg.get_by_text("Bank", exact=True).locator("visible=true").first.click()
            await snap(pg, "send_amount")
            await pg.get_by_text("Continue", exact=False).locator("visible=true").last.click()
            await pg.wait_for_timeout(1500)
            await expect(pg, "only these sample accounts exist")
            await pg.locator("input:visible").first.fill("1234567890123")
            await pg.get_by_text("Verify", exact=False).locator("visible=true").last.click()
            await pg.wait_for_timeout(2500)
            await expect(pg, "Account not found")
            await snap(pg, "send_recipient_not_found")
            await pg.locator("input:visible").first.fill("1000234567890")
            await pg.get_by_text("Verify", exact=False).locator("visible=true").last.click()
            await pg.wait_for_timeout(2500)
            await expect(pg, "Name confirmed by")
            await snap(pg, "send_recipient")
            await pg.get_by_text("Continue", exact=False).locator("visible=true").last.click()
            await pg.wait_for_timeout(2200)
            await snap(pg, "send_review")
            await pg.locator('[role="checkbox"]').last.click()
            await pg.get_by_text("Confirm", exact=False).locator("visible=true").last.click()
            await pg.wait_for_timeout(3000)
            ins = pg.locator("input:visible")
            for i, v in enumerate(["1234", "021000021", "123456789", "123456789"]):
                await ins.nth(i).fill(v)
            await vis(pg, "Authorize and pay").click()
            await pg.wait_for_timeout(800)
            await expect(pg, "Enter a name using letters only.")
            await snap(pg, "send_checkout_name_rejected")
            await ins.nth(0).fill("Abebe Kebede")
            await snap(pg, "send_checkout")
            await vis(pg, "Authorize and pay").click()
            await pg.wait_for_timeout(2500)
            await expect(pg, "Successfully sent")
            await snap(pg, "send_success")
        await step("Send money: bank, amount, recipient, review, pay (number as name rejected), success", send())

        async def bills():
            await vis(pg, "Back to home").click()
            await pg.wait_for_timeout(1500)
            await vis(pg, "Pay bills").click()
            await pg.wait_for_timeout(1800)
            await vis(pg, "Electric bill").click()
            await pg.wait_for_timeout(900)
            await field(pg, "Meter number or customer account", "EEU1029384")
            await field(pg, "Amount in USD", "40")
            await vis(pg, "Check bill").click()
            await pg.wait_for_timeout(1500)
            await expect(pg, "Bill found")
            await snap(pg, "bill_found")
            await vis(pg, "Continue").click()
            await pg.wait_for_timeout(900)
            await pg.locator("input").last.fill("123456")
            await pg.wait_for_timeout(300)
            await pg.get_by_text("Pay $", exact=False).locator("visible=true").last.click()
            await pg.wait_for_timeout(2000)
            await expect(pg, "Bill paid")
            await snap(pg, "bill_paid")
            await vis(pg, "Back to home").click()
            await pg.wait_for_timeout(1500)
        await step("Pay a bill: details, check, SMS code, receipt", bills())

        async def tabs():
            await vis(pg, "Rates").click()
            await pg.wait_for_timeout(2200)
            logos = await pg.evaluate("Array.from(document.images).filter(i=>i.src.includes('/banks/')&&i.naturalWidth>0&&i.getBoundingClientRect().width>0).length")
            if logos < 5:
                raise AssertionError(f"only {logos} bank logos drawn")
            await snap(pg, "rates")
            await vis(pg, "Activity").click()
            await pg.wait_for_timeout(1200)
            await snap(pg, "activity")
            await vis(pg, "Profile").click()
            await pg.wait_for_timeout(1200)
            await snap(pg, "profile")
            await vis(pg, "Promotions").click()
            await pg.wait_for_timeout(1500)
            await expect(pg, "Your referral code")
            await snap(pg, "promotions")
        await step("Rates (bank logos), Activity, Profile, Promotions", tabs())

        async def langs():
            await pg.locator('[aria-label="Back"]').last.click()
            await pg.wait_for_timeout(800)
            await vis(pg, "Language").click()
            await pg.wait_for_timeout(500)
            await vis(pg, "አማርኛ").click()
            await pg.wait_for_timeout(800)
            await vis(pg, "መነሻ").click() if await pg.get_by_text("መነሻ", exact=True).count() else None
            await pg.wait_for_timeout(1500)
            await snap(pg, "amharic")
            await vis(pg, "መገለጫ").click()
            await pg.wait_for_timeout(800)
            await vis(pg, "ቋንቋ").click()
            await pg.wait_for_timeout(500)
            await vis(pg, "Afaan Oromoo").click()
            await pg.wait_for_timeout(1500)
            await snap(pg, "oromo")
            await vis(pg, "Afaan").click()
            await pg.wait_for_timeout(500)
            await vis(pg, "English").click()
            await pg.wait_for_timeout(800)
        await step("Amharic and Afaan Oromo", langs())

        async def dark():
            await vis(pg, "Appearance").click()
            await pg.wait_for_timeout(500)
            await vis(pg, "Dark").click()
            await pg.wait_for_timeout(800)
            await snap(pg, "dark_profile")
            await vis(pg, "Home").click()
            await pg.wait_for_timeout(1500)
            await snap(pg, "dark_home")
            await vis(pg, "Profile").click()
            await pg.wait_for_timeout(800)
            await vis(pg, "Appearance").click()
            await pg.wait_for_timeout(500)
            await vis(pg, "Light").click()
        await step("Dark mode", dark())

        await b.close()
    json.dump({"profile": PROFILE, "size": [W, H], "results": results, "errors": errors, "shots": shots}, open(os.path.join(OUT, f"{TAG}.json"), "w"))
    passed = sum(1 for r in results if r[1] == "PASS")
    print(f"{PROFILE} {W}x{H}: {passed}/{len(results)} passed, {len(errors)} problems")
    for r in results:
        if r[1] != "PASS":
            print("  FAIL", r[0], "->", r[3])
    for e in errors[:8]:
        print("  !", e)


asyncio.run(main())
