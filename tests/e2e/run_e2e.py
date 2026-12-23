# 4Sport end-to-end browser test (Playwright, Chromium).
# Start the API with sample data (cd backend && npm run dev:mock) and the app (cd frontend && npm run dev),
# then: pip install playwright && playwright install chromium && python3 tests/e2e/run_e2e.py
# Screenshots go to tests/e2e/screenshots/ (not committed), so a run never changes the ones in
# submitted reports. To refresh a report's screenshots, set SHOTS_DIR=docs/screenshots.
import sys, datetime
from playwright.sync_api import sync_playwright, expect
import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SHOTS = os.path.abspath(os.environ.get("SHOTS_DIR", os.path.join(ROOT, "tests", "e2e", "screenshots")))
S1, S2, S3 = (os.path.join(SHOTS, f"sprint{n}") for n in (1, 2, 3))
B = os.environ.get("APP_URL", "http://localhost:5173")
FUTSAL = "22222222-0000-4000-8000-000000000002"
FIELD = "22222222-0000-4000-8000-000000000001"
TENNIS = "22222222-0000-4000-8000-000000000004"
kl = datetime.datetime.now(datetime.UTC).replace(tzinfo=None) + datetime.timedelta(hours=8)
day2 = (kl + datetime.timedelta(days=2)).strftime("%Y-%m-%d")
tomorrow = (kl + datetime.timedelta(days=1)).strftime("%Y-%m-%d")
results = []
def check(cond, label):
    results.append((bool(cond), label)); print(("ok  " if cond else "FAIL") + " - " + label)

def login(pg, email):
    pg.goto(B + "/login")
    pg.fill("#field-email", email); pg.fill("#field-password", "Password123")
    pg.click("button[type=submit]"); pg.wait_for_selector(".home")
    pg.goto(B + "/facilities"); pg.wait_for_selector(".facility-card")

# Change the stored session: an expired or rejected access token, as after an hour (US05).
SPOIL = """(expired) => {
  const s = JSON.parse(localStorage.getItem('4sport.session'));
  s.accessToken = 'no-longer-valid';
  if (expired) s.expiresAt = 1;
  localStorage.setItem('4sport.session', JSON.stringify(s));
}"""

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 1280, "height": 820}, timezone_id="UTC", locale="en-GB")
    pg = ctx.new_page()
    # ---- Sprint 1 ----
    pg.goto(B + "/facilities"); pg.wait_for_url("**/login")
    check(pg.url.endswith("/login"), "redirect to login when signed out")
    pg.click("button[type=submit]")
    check(pg.locator(".field-error").count() == 2, "TC03 empty login form errors")
    pg.screenshot(path=f"{S1}/01-login-validation.png")
    pg.fill("#field-email", "student@graduate.utm.my"); pg.fill("#field-password", "wrong-pass"); pg.click("button[type=submit]")
    pg.wait_for_selector(".form-error")
    check("incorrect" in pg.inner_text(".form-error"), "TC02 generic wrong-password message")

    pg.goto(B + "/register")
    pg.fill("#field-fullName", "Test User"); pg.fill("#field-email", "test@gmail.com")
    pg.fill("#field-password", "Password123"); pg.fill("#field-confirmPassword", "Password123")
    pg.click("button[type=submit]")
    check("UTM email" in pg.inner_text(".panel"), "FR1.1 non-UTM email rejected on the form")
    pg.screenshot(path=f"{S1}/02-register-utm-only.png")
    pg.fill("#field-email", "aisyah@graduate.utm.my"); pg.fill("#field-matricNo", "A24MJ3099")
    pg.check("input[name=acceptPrivacy]"); pg.click("button[type=submit]")
    pg.wait_for_selector(".home")
    check(pg.inner_text(".role-badge") == "Student", "FR1.3 new @graduate.utm.my account is a Student")
    pg.click("text=Sign out"); pg.wait_for_url("**/login")

    login(pg, "student@graduate.utm.my")
    check(pg.locator(".facility-card").count() == 8, "F2 directory lists 8 facilities")
    check(pg.locator("nav >> text=Admin").count() == 0, "US04 no Admin link for students")
    pg.screenshot(path=f"{S1}/03-directory.png")
    pg.evaluate(SPOIL, True); pg.reload(); pg.wait_for_selector(".facility-card, #field-email")
    check(pg.locator(".facility-card").count() == 8, "US05 still signed in after the access token expires")
    pg.select_option("select >> nth=0", "kolej_siswa_jaya"); pg.wait_for_timeout(500)
    check(pg.locator(".facility-card").count() == 4, "FR2.2 site filter: 4 KSJ facilities")
    check(pg.locator(".evidence-tag.warn").count() == 1, "Unconfirmed badminton court flagged")
    pg.screenshot(path=f"{S1}/04-directory-ksj-filter.png")
    pg.click("text=KSJ Badminton Court"); pg.wait_for_selector("table.hours")
    pg.screenshot(path=f"{S1}/05-facility-unconfirmed.png", full_page=True)
    pg.click(".lang-switch >> text=BM"); pg.wait_for_timeout(300)
    check("Peraturan tempahan" in pg.inner_text("main"), "NFR-U3 Bahasa Melayu switch")
    pg.goto(B + f"/facilities/{FUTSAL}"); pg.wait_for_selector("table.hours")
    pg.screenshot(path=f"{S1}/06-facility-detail-bm.png", full_page=True)
    pg.click(".lang-switch >> text=EN")
    pg.goto(B + "/admin"); pg.wait_for_selector("h1")
    check(pg.inner_text("h1") == "Not allowed", "US04 student blocked from admin page")
    pg.goto(B + "/privacy"); pg.wait_for_selector("h1")
    pg.screenshot(path=f"{S1}/07-privacy-notice.png", full_page=True)

    # ---- Sprint 2 ----
    pg.goto(B + f"/facilities/{FUTSAL}/book?date={tomorrow}"); pg.wait_for_selector(".slot")
    check(pg.locator(".slot").count() >= 11, "F3 calendar shows slots for the day")
    check(pg.locator(".slot.slot-booked").count() == 3, "F3 others' bookings shown as Booked (09:00, 17:00, 18:00)")
    pg.locator(".slot.slot-available").nth(1).click(); pg.locator(".slot.slot-available").nth(1).click()
    check(pg.locator(".slot.slot-selected").count() == 2, "Select two consecutive slots")
    pg.screenshot(path=f"{S2}/01-calendar-select.png", full_page=True)

    pg.evaluate(SPOIL, False)
    with pg.expect_response(lambda r: r.url.endswith("/api/auth/refresh"), timeout=15000) as renewed: pass
    pg.wait_for_timeout(500)
    check(renewed.value.ok and pg.locator(".slot.slot-selected").count() == 2, "US05 session renewed in the background, selected slots kept")

    # Second user opens the same day; first user books; second sees it (live/poll) and conflicts.
    ctx2 = b.new_context(viewport={"width": 1280, "height": 820}, timezone_id="UTC")
    pg2 = ctx2.new_page(); login(pg2, "ali@graduate.utm.my")
    pg2.goto(B + f"/facilities/{FUTSAL}/book?date={tomorrow}"); pg2.wait_for_selector(".slot")
    first_sel = pg.locator(".slot.slot-selected .slot-time").first.inner_text()
    pg2.locator(f".slot:has-text('{first_sel}')").click()
    pg.click("text=Confirm booking"); pg.wait_for_selector(".success")
    ref = pg.inner_text(".success")
    check("4S-" in ref, "FR4.7 booking confirmed with reference")
    pg.screenshot(path=f"{S2}/02-booking-confirmed.png", full_page=True)
    pg2.click("text=Confirm booking"); pg2.wait_for_selector(".form-error")
    check("just booked" in pg2.inner_text(".form-error"), "FR4.1 second user gets 'slot taken' (409)")
    pg2.screenshot(path=f"{S2}/03-conflict-409.png", full_page=True)
    check(pg2.locator(f".slot-booked:has-text('{first_sel}')").count() == 1, "FR3.2 conflicting slot now shows Booked for the other user")

    pg.goto(B + "/my-bookings"); pg.wait_for_selector(".booking-card")
    check(pg.locator(".booking-list").first.locator(".booking-card").count() == 1, "FR4.7 booking listed under Upcoming")
    check("Online cancellation closes" in pg.inner_text(".booking-card"), "FR4.5 booking shows its own cancellation deadline")
    pg.click("text=Cancel booking"); pg.wait_for_selector(".confirm-box")
    pg.screenshot(path=f"{S2}/04-my-bookings-cancel.png", full_page=True)
    pg.click("text=Yes, cancel"); pg.wait_for_timeout(500)
    check("Cancelled" in pg.inner_text(".booking-list.past"), "FR4.5 booking cancelled and moved to Past")
    pg.screenshot(path=f"{S2}/05-my-bookings-after-cancel.png", full_page=True)

    # ---- Admin ----
    ctx3 = b.new_context(viewport={"width": 1280, "height": 820}, timezone_id="UTC")
    pa = ctx3.new_page(); login(pa, "admin@utm.my")
    pa.goto(B + f"/facilities/{FUTSAL}/book?date={tomorrow}"); pa.wait_for_selector(".slot")
    check("Ali Hassan" in pa.inner_text(".slot-grid"), "FR3.5 admin sees who holds a slot")
    pa.screenshot(path=f"{S2}/06-admin-calendar-holders.png", full_page=True)
    # US14: cancel one booking with a reason
    pa.goto(B + "/admin"); pa.wait_for_selector("form")
    pa.fill("input[name=bookingDate]", tomorrow); pa.select_option("select[name=bookingFacility]", FUTSAL)
    ali = pa.locator(".admin-bookings .booking-card:has-text('Ali Hassan')")
    expect(ali).to_have_count(1); expect(pa.locator(".admin-bookings .booking-card")).to_have_count(2)
    ali.locator("text=Cancel booking").click(); ali.locator("text=Yes, cancel").click()
    check(ali.locator(".field-error").count() == 1, "US14 admin must give a reason")
    pa.fill("input[name=cancelReason]", "Broken goalpost")
    pa.locator(".admin-bookings").screenshot(path=f"{S3}/01-admin-cancel-booking.png")
    ali.locator("text=Yes, cancel").click(); pa.wait_for_selector(".admin-bookings .success")
    expect(ali).to_have_count(0)
    check(pa.locator(".admin-bookings .booking-card").count() == 1, "US14 admin cancels one booking; the other stays")
    pg2.evaluate("window.dispatchEvent(new Event('focus'))")
    expect(pg2.locator(".nav-badge")).to_have_text("1")
    check(pg2.get_by_role("link", name="Notices, 1 unread").count() == 1, "US16 the badge shows an unread notice when the user comes back to the tab")
    check(pg.locator(".nav-badge").count() == 0, "US16 cancelling your own booking doesn't count as unread")
    pg2.goto(B + "/my-bookings"); pg2.wait_for_selector(".booking-card")
    check("Broken goalpost" in pg2.inner_text(".booking-list.past"), "US14 the user sees the admin's reason")

    # US20: change a facility's rules and hours
    pa.click(".admin-tabs >> text=Facilities"); pa.wait_for_selector(".booking-card a[href^='/admin/facilities/']")
    check(pa.locator(".booking-card").count() == 8, "US20 admin sees every facility")
    pa.locator(".booking-card:has-text('UTM KL Tennis Court') >> text=Edit").click(); pa.wait_for_selector(".settings-form")
    pa.fill("input[name=nameEn]", ""); pa.fill("input[name=advanceDays]", "90"); pa.fill("input[name=to-1]", "07:00")
    pa.click("text=Save changes"); pa.wait_for_selector(".form-error")
    check(pa.locator(".settings-form .field-error").count() == 3, "US20 each wrong field gets its own error")
    pa.fill("input[name=nameEn]", "UTM KL Tennis Court"); pa.fill("input[name=advanceDays]", "3"); pa.fill("input[name=to-1]", "22:00")
    for d in range(7):
        pa.fill(f"input[name=from-{d}]", "10:00"); pa.fill(f"input[name=to-{d}]", "16:00")
    pa.select_option("select[name=slotMinutes]", "120"); pa.check("input[name=detailsConfirmed]")
    pa.click("text=Save changes"); pa.wait_for_selector(".success")
    pa.screenshot(path=f"{S3}/02-admin-facility-settings.png", full_page=True)
    pg2.goto(B + f"/facilities/{TENNIS}/book?date={tomorrow}"); pg2.wait_for_selector(".slot")
    check(pg2.locator(".slot").count() == 3 and pg2.locator(".date-chip").count() == 4, "US20 the calendar follows the new hours, slot length and booking window")

    # Haze closure
    pa.goto(B + "/admin"); pa.wait_for_selector("form")
    pa.fill("input[name=start]", f"{tomorrow}T08:00"); pa.fill("input[name=end]", f"{tomorrow}T22:00")
    pa.fill("input[name=note]", "API above 100 – Pekeliling Pentadbiran Bil. 54/2026")
    pa.click("button:has-text('Close facilities')"); pa.wait_for_selector(".success")
    check("cancelled" in pa.inner_text(".success"), "Haze closure saved and bookings cancelled")
    pa.screenshot(path=f"{S2}/07-admin-haze-closure.png", full_page=True)
    pg.goto(B + f"/facilities/{FIELD}/book?date={tomorrow}"); pg.wait_for_selector(".slot")
    check(pg.locator(".slot.slot-closed").count() >= 10, "F3 outdoor field slots show Closed · Haze")
    pg.screenshot(path=f"{S2}/08-calendar-closed-haze.png", full_page=True)
    pg2.goto(B + "/my-bookings"); pg2.wait_for_selector("h1")
    check("Cancelled by the sports office: Haze (Jerebu): API above 100" in pg2.inner_text("main"), "Affected user sees the closure reason")
    # US16: one notice for the single cancellation, one for the closure
    expect(pg2.locator(".nav-badge")).to_have_text("2")
    pg2.click(".nav-links >> text=Notices"); pg2.wait_for_selector(".log-list > li")
    new = pg2.locator(".log-list > li.unread")
    check(new.count() == 2 and "Haze (Jerebu)" in new.nth(0).inner_text() and "Broken goalpost" in new.nth(1).inner_text(), "US16 both cancellations are listed as new, with the reason")
    expect(pg2.locator(".nav-badge")).to_have_count(0)
    check(pg2.locator(".log-list > li").count() == 4, "US16 the user's own bookings are listed too, and opening the page clears the badge")
    pg2.screenshot(path=f"{S3}/05-notices.png", full_page=True)
    pg2.click(".nav-links >> text=Notices"); expect(new).to_have_count(0)
    check(pg2.locator(".log-list > li").count() == 4, "US16 notices are no longer new on the next visit")
    pg2.click("text=Find another time >> nth=0"); pg2.wait_for_selector(".slot")
    check("/book" in pg2.url, "US16 a cancelled booking links to the calendar")
    pg2.goto(B + "/my-bookings"); pg2.wait_for_selector(".booking-card")
    pg2.click(".lang-switch >> text=BM"); pg2.wait_for_timeout(300)
    check("Dibatalkan oleh pejabat sukan: Jerebu" in pg2.inner_text("main"), "NFR-U3 the closure reason is in Malay too")
    pg2.screenshot(path=f"{S2}/09-my-bookings-closure-bm.png", full_page=True)
    pa.click("text=Lift closure"); pa.wait_for_timeout(500)

    # US21: the log has all four actions, newest first
    pa.click("text=Activity log"); pa.wait_for_selector(".log-list > li")
    titles = pa.locator(".log-list h2").all_inner_texts()
    check([x.split(":")[0] for x in titles] == ["Closure lifted", "Closure added", "Settings changed", "Booking cancelled"], "US21 log lists every admin action, newest first")
    log = pa.inner_text(".log-list")
    check("Slot length (minutes): 60 → 120" in log and "Broken goalpost" in log and "Nurul Admin" in log, "US21 log shows who, what and why")
    pa.screenshot(path=f"{S3}/03-admin-activity-log.png", full_page=True)

    # US17: an admin publishes an event with one place
    pa.click(".admin-tabs >> text=Events"); pa.click("text=New event"); pa.wait_for_selector(".settings-form")
    pa.click("text=Publish event"); pa.wait_for_selector(".form-error")
    check(pa.locator(".settings-form .field-error").count() == 4, "US17 each missing field gets its own error")
    pa.select_option("select[name=facilityId]", FUTSAL)
    check(pa.input_value("select[name=sport]") == "futsal", "US17 only the facility's own sports are offered")
    for k, v in {"titleEn": "Futsal Cup", "titleMs": "Piala Futsal", "descriptionEn": "Teams of five.", "descriptionMs": "Pasukan lima orang.", "capacity": "1",
                 "start": f"{day2}T10:00", "end": f"{day2}T12:00", "registrationDeadline": f"{tomorrow}T23:00"}.items():
        pa.fill(f"[name={k}]", v)
    pa.click("text=Publish event"); pa.wait_for_selector(".success")
    pg.goto(B + f"/facilities/{FUTSAL}/book?date={day2}"); pg.wait_for_selector(".slot")
    check(pg.locator(".slot-closed:has-text('Official event')").count() == 2, "US17 the calendar shows the event's slots as taken by an event")

    # US18: one user gets the place, the next waits and moves up
    pg.goto(B + "/"); pg.wait_for_selector(".event-card")
    check(pg.locator(".event-card").count() == 2 and "Futsal Cup" in pg.inner_text(".event-card >> nth=0"), "US17 the home page shows the next events")
    pg.click("text=Futsal Cup"); pg.click(".event-action >> text=Register"); pg.wait_for_selector(".event-action .success")
    pg.goto(B + "/"); pg.wait_for_selector(".booking-card")
    check("Futsal Cup" in pg.inner_text(".booking-list"), "US18 the event is under 'Coming up for you'")
    pg.screenshot(path=f"{S3}/07-home.png", full_page=True)
    pg2.goto(B + "/events"); pg2.click("text=Piala Futsal"); pg2.click("button:has-text('Sertai senarai menunggu')"); pg2.wait_for_selector(".event-action >> text=nombor 1")
    check(pg2.locator("button:has-text('Tarik diri')").count() == 1, "US18 a full event puts the next user on the waitlist, in Malay")
    pg2.screenshot(path=f"{S3}/08-event-waitlist-bm.png", full_page=True)
    pg.click("text=View event"); pg.click("text=Leave this event"); pg.click("text=Yes, leave")
    expect(pg.locator("button:has-text('Join the waitlist')")).to_have_count(1)
    check("1 of 1" in pg.inner_text(".facts"), "US18 a user leaves, and the place is taken at once")
    pg2.evaluate("window.dispatchEvent(new Event('focus'))"); expect(pg2.locator(".nav-badge")).to_have_text("1")
    pg2.reload(); pg2.wait_for_selector(".event-action .success")
    check("Anda berdaftar" in pg2.inner_text(".event-action"), "US18 the first person waiting gets the place, with an unread notice")
    pa.reload(); pa.wait_for_selector(".people-list li")
    check(pa.locator(".success").count() == 0, "US17 'Event published' is not repeated after a reload")
    check("Ali Hassan" in pa.inner_text(".people-list") and pa.locator(".people-list li").count() == 1, "US17 the admin sees who registered")
    pa.screenshot(path=f"{S3}/09-admin-event.png", full_page=True)
    pa.click("text=Cancel this event"); pa.click("text=Yes, cancel")
    check(pa.locator(".confirm-box .field-error").count() == 1, "US17 cancelling an event needs a reason")
    pa.fill("input[name=eventCancelReason]", "Not enough teams"); pa.click("text=Yes, cancel"); pa.wait_for_selector(".success")
    pg2.goto(B + "/notices"); pg2.wait_for_selector(".log-list > li")
    first = pg2.inner_text(".log-list > li >> nth=0")
    check("Acara dibatalkan: Piala Futsal" in first and "Not enough teams" in first, "US17 everyone registered is told why the event was cancelled")
    pg.goto(B + f"/facilities/{FUTSAL}/book?date={day2}"); pg.wait_for_selector(".slot")
    check(pg.locator(".slot.slot-available").count() >= 11 and pg.locator(".slot.slot-closed").count() == 0, "US17 a cancelled event frees its slots")
    pa.click("text=Activity log"); pa.wait_for_selector(".log-list > li")
    check([x.split(":")[0] for x in pa.locator(".log-list h2").all_inner_texts()][:2] == ["Event cancelled", "Event published"], "US21 events are in the log")

    # US19: the dashboard
    pa.click(".admin-tabs >> text=Dashboard"); pa.wait_for_selector(".hour-column")
    check("Sample data" in pa.inner_text(".dashboard .notice"), "US19 made-up demo figures are marked on screen")
    check(pa.locator(".usage-bars li").count() == 8, "US19 use by facility lists all 8")
    everyone = pa.inner_text(".stat strong >> nth=1")
    pa.hover(".hour-column >> nth=10"); tip = pa.inner_text(".hour-tip")
    pa.click(".dashboard summary")
    row = pa.locator(".dashboard details tbody tr").nth(10).inner_text().split("\t")
    check("18:00–19:00" in tip and row[0] == "18:00–19:00" and row[3] in tip and f"{row[1]} of {row[2]} hours" in tip, f"US19 pointing at an hour shows the same figures as the table {row}")
    pa.click(".dashboard summary"); pa.screenshot(path=f"{S3}/11-dashboard.png", full_page=True)
    pa.select_option("select[name=facility]", FUTSAL)
    check(0 < int(pa.inner_text(".stat strong >> nth=1")) < int(everyone) and pa.locator(".cancellations tbody tr").count() == 1, "US19 choosing a facility narrows the figures")
    pa.select_option("select[name=period]", "next7"); pa.wait_for_selector(".dashboard[aria-busy=false]")
    figures = pa.locator(".cancellations tbody td").all_inner_texts()
    check(int(figures[0]) >= 2 and int(figures[2]) + int(figures[3]) >= 1, f"US19 today's test bookings and cancellations are counted {figures}")
    pa.set_viewport_size({"width": 360, "height": 780})
    for path in ["/admin", "/admin/facilities", f"/admin/facilities/{TENNIS}", "/admin/events", "/admin/events/new", "/admin/dashboard", "/admin/log"]:
        pa.goto(B + path); pa.wait_for_selector(".admin-tabs"); pa.wait_for_timeout(300)
        w = pa.evaluate("document.documentElement.scrollWidth")
        check(w <= 360, f"NFR-U4 {path.replace(TENNIS, ':id')} fits 360px (scrollWidth={w})")
    pg2.set_viewport_size({"width": 360, "height": 780}); pg2.goto(B + "/notices"); pg2.wait_for_selector(".log-list > li")
    w = pg2.evaluate("document.documentElement.scrollWidth")
    check(w <= 360, f"NFR-U4 /notices fits 360px (scrollWidth={w})")
    for path, ready in [("/", ".event-card"), ("/events", ".event-card")]:
        pg2.goto(B + path); pg2.wait_for_selector(ready)
        w = pg2.evaluate("document.documentElement.scrollWidth")
        check(w <= 360, f"NFR-U4 {path} fits 360px (scrollWidth={w})")
    pg2.screenshot(path=f"{S3}/10-events-mobile-bm.png", full_page=True)
    pg2.goto(B + "/notices"); pg2.wait_for_selector(".log-list > li")
    pg2.screenshot(path=f"{S3}/06-notices-mobile-bm.png", full_page=True)
    pa.goto(B + "/admin/dashboard"); pa.click(".lang-switch >> text=BM"); pa.wait_for_selector(".hour-column")
    w = pa.evaluate("document.documentElement.scrollWidth")
    check(w <= 360, f"NFR-U4 the dashboard fits 360px in Malay too (scrollWidth={w})")
    pa.locator(".hour-column").last.click()
    box = pa.locator(".hour-tip").bounding_box()
    check(box["x"] >= 0 and box["x"] + box["width"] <= 360, "NFR-U4 the last hour's figures stay on a 360px screen")
    pa.screenshot(path=f"{S3}/12-dashboard-mobile-bm.png", full_page=True)
    pa.goto(B + f"/admin/facilities/{TENNIS}"); pa.click(".lang-switch >> text=BM"); pa.wait_for_selector(".settings-form")
    out = pa.evaluate("[...document.querySelectorAll('.settings-form input')].filter((i) => i.getBoundingClientRect().right > i.closest('form').getBoundingClientRect().right - 16 || (i.type === 'time' && i.scrollWidth > i.clientWidth + 1)).map((i) => [i.name, i.getBoundingClientRect().right, i.scrollWidth, i.clientWidth])")
    check(out == [], f"NFR-U4 every settings field stays inside the form at 360px {out or ''}")
    pa.screenshot(path=f"{S3}/04-admin-settings-mobile-bm.png", full_page=True)
    pg2.goto(B + "/admin/dashboard"); pg2.wait_for_selector("h1"); pg2.wait_for_timeout(300)
    check(pg2.locator(".dashboard").count() == 0, "US19 students can't open the dashboard")
    pg2.goto(B + "/admin/log"); pg2.wait_for_selector("h1")
    check(pg2.locator(".log-list").count() == 0, "US21 students can't open the log")

    # Mobile view
    m = b.new_context(viewport={"width": 360, "height": 780}, device_scale_factor=2, timezone_id="UTC")
    pm = m.new_page(); login(pm, "staff@utm.my")
    pm.goto(B + f"/facilities/{FUTSAL}/book?date={tomorrow}"); pm.wait_for_selector(".slot")
    sw = pm.evaluate("document.documentElement.scrollWidth")
    check(sw <= 360, f"NFR-U4 no horizontal scroll at 360px (scrollWidth={sw})")
    pm.screenshot(path=f"{S2}/10-mobile-calendar.png")
    b.close()

failed = [l for ok, l in results if not ok]
print(f"\n{len(results) - len(failed)}/{len(results)} checks passed")
sys.exit(1 if failed else 0)
