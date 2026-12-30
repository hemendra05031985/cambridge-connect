import io
import json
import os
import time
import zipfile
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
HTML_PATH = ROOT / "CambridgeConnect.html"
SCREENSHOT_DIR = ROOT / "verify_screenshots"
SCREENSHOT_DIR.mkdir(exist_ok=True)


def create_sample_xlsx(dest: Path):
    shared_strings = [
        "Student Name", "Mobile Number", "Class", "Roll No",
        "हरप्रीत कौर", "Class 10A", "R-101",
        "ਗੁਰਪ੍ਰੀਤ ਸਿੰਘ", "Class 9B", "R-102",
        "Ananya Sharma", "Class 8C", "R-103",
    ]
    ss_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<sst xmlns="http://schemas.openxmlformats.org/spreadsheet/main" count="13" uniqueCount="13">'
        + "".join(f"<si><t>{s}</t></si>" for s in shared_strings)
        + "</sst>"
    )
    sheet_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheet/main">'
        "<sheetData>"
        '<row r="1">'
        '<c r="A1" t="s"><v>0</v></c>'
        '<c r="B1" t="s"><v>1</v></c>'
        '<c r="C1" t="s"><v>2</v></c>'
        '<c r="D1" t="s"><v>3</v></c>'
        "</row>"
        '<row r="2">'
        '<c r="A2" t="s"><v>4</v></c>'
        '<c r="B2"><v>9876543210</v></c>'
        '<c r="C2" t="s"><v>5</v></c>'
        '<c r="D2" t="s"><v>6</v></c>'
        "</row>"
        '<row r="3">'
        '<c r="A3" t="s"><v>7</v></c>'
        '<c r="B3"><v>9.19811122233E11</v></c>'
        '<c r="C3" t="s"><v>8</v></c>'
        '<c r="D3" t="s"><v>9</v></c>'
        "</row>"
        '<row r="4">'
        '<c r="A4" t="s"><v>10</v></c>'
        '<c r="B4" t="inlineStr"><is><t>+91 98222-33344</t></is></c>'
        '<c r="C4" t="s"><v>11</v></c>'
        '<c r="D4" t="s"><v>12</v></c>'
        "</row>"
        "</sheetData>"
        "</worksheet>"
    )
    with zipfile.ZipFile(dest, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("xl/sharedStrings.xml", ss_xml)
        zf.writestr("xl/worksheets/sheet1.xml", sheet_xml)


def run_tests():
    assert HTML_PATH.exists(), f"Missing {HTML_PATH}"
    sample_xlsx = ROOT / "verify_sample.xlsx"
    create_sample_xlsx(sample_xlsx)

    console_errors = []
    page_errors = []

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            context = browser.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True)

            # Inject SpeechRecognition mock + window.open recorder before page script runs
            context.add_init_script("""
                window.__openedUrls = [];
                window.open = function(url, target) {
                  window.__openedUrls.push({ url: String(url), target: String(target || '') });
                  return { closed: false, focus: function() {} };
                };

                window.__speechInstances = [];
                window.SpeechRecognition = class MockSpeechRecognition {
                  constructor() {
                    this.lang = 'en-IN';
                    this.continuous = false;
                    this.interimResults = false;
                    this.maxAlternatives = 1;
                    this.onstart = null;
                    this.onresult = null;
                    this.onerror = null;
                    this.onend = null;
                    window.__speechInstances.push(this);
                  }
                  start() {
                    if (this.onstart) this.onstart();
                  }
                  stop() {
                    if (this.onend) this.onend();
                  }
                  emitFinal(text) {
                    if (this.onresult) {
                      this.onresult({
                        resultIndex: 0,
                        results: [{ isFinal: true, 0: { transcript: text } }]
                      });
                    }
                  }
                };
                window.webkitSpeechRecognition = window.SpeechRecognition;
            """)

            page = context.new_page()
            page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
            page.on("pageerror", lambda err: page_errors.append(str(err)))

            page.goto(HTML_PATH.as_uri(), wait_until="networkidle")

            # 1. Verify title & default 10s interval
            assert "Cambridge Connect" in page.title()
            assert page.locator("#intervalSecondsInput").input_value() == "10"

            # 2. Verify no horizontal overflow on desktop
            overflow = page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth")
            assert not overflow, "Desktop layout has horizontal overflow"

            # 3. Test Hindi phonetic typing + Tab keep English
            page.click("#btnClearText")
            page.click("#langBtnHi")
            msg_box = page.locator("#messageInput")
            msg_box.click()
            msg_box.type("namaste ")
            assert "नमस्ते " in msg_box.input_value(), f"Expected नमस्ते, got: {msg_box.input_value()}"

            msg_box.type("Cambridge")
            msg_box.press("Tab")
            assert "नमस्ते Cambridge " in msg_box.input_value(), f"Expected Tab keep English, got: {msg_box.input_value()}"

            # 4. Test Punjabi phonetic typing + keypad
            page.click("#langBtnPa")
            msg_box.type("sat sri akal ")
            val = msg_box.input_value()
            assert "ਸਤ ਸ੍ਰੀ ਅਕਾਲ " in val, f"Expected ਸਤ ਸ੍ਰੀ ਅਕਾਲ, got: {val}"

            page.click("#btnToggleKeypad")
            assert not page.locator("#scriptKeypad").evaluate("el => el.classList.contains('hidden')")
            page.locator("#keypadGrid .key-btn").first.click()
            assert "ੳ" in msg_box.input_value()
            page.click("#btnCloseKeypad")

            # 5. Test Voice Dictation in Hindi & Punjabi via mock
            page.click("#langBtnHi")
            page.click("#btnVoiceMic")
            page.evaluate("window.__speechInstances.at(-1).emitFinal('कल स्कूल बंद रहेगा')")
            assert "कल स्कूल बंद रहेगा" in msg_box.input_value()

            page.click("#langBtnPa")
            page.evaluate("window.__speechInstances.at(-1).emitFinal('ਧੰਨਵਾਦ')")
            assert "ਧੰਨਵਾਦ" in msg_box.input_value()
            page.click("#btnVoiceMic")  # stop mic

            # 6. Test placeholders, formatting, inline save template
            page.click("#btnClearText")
            msg_box.fill("Hello *{Name}* from {Group}! ")
            page.click("#langBtnPa")
            msg_box.type("sat sri akal ")
            assert "<strong>" in page.locator("#waPreviewText").inner_html()

            page.click("#btnSaveTemplate")
            page.locator("#newTemplateTitleInput").fill("Bilingual PTM")
            page.click("#btnConfirmSaveTemplate")
            assert "Bilingual PTM" in page.locator("#templateChips").inner_text()

            # 7. Test 1,000 Demo contacts load, ETA, search, pagination
            page.click("#btnLoadSample1000")
            assert page.locator("#statTotal").inner_text() == "1,000"
            assert page.locator("#statPending").inner_text() == "1,000"
            assert page.locator("#statEta").inner_text() == "2h 46m"
            assert "Page 1 of 20" in page.locator("#paginationInfo").inner_text()

            page.click("#btnPageNext")
            assert "Page 2 of 20" in page.locator("#paginationInfo").inner_text()

            page.fill("#searchRecipients", "Parent 0999")
            assert "Parent 0999" in page.locator("#contactsTableBody").inner_text()
            assert "+919000000999" in page.locator("#contactsTableBody").inner_text()
            page.fill("#searchRecipients", "")

            # Screenshot of 1,000-contact desktop state
            page.evaluate("window.scrollTo(0, 0)")
            page.screenshot(path=str(SCREENSHOT_DIR / "desktop_light_1000.png"), full_page=True)

            # 8. Test real .xlsx spreadsheet import
            page.click("#btnClearContacts")
            page.set_input_files("#fileImportInput", str(sample_xlsx))
            page.wait_for_selector("#columnMapModal:not(.hidden)")
            page.click("#btnConfirmColMap")
            assert page.locator("#statTotal").inner_text() == "3"
            tbody_text = page.locator("#contactsTableBody").inner_text()
            assert "हरप्रीत कौर" in tbody_text
            assert "+919876543210" in tbody_text
            assert "ਗੁਰਪ੍ਰੀਤ ਸਿੰਘ" in tbody_text
            assert "+919811122233" in tbody_text
            assert "+919822233344" in tbody_text

            # 9. Test Bulk Paste with deduplication & invalid detection
            page.click("#btnOpenPasteModal")
            page.fill("#bulkPasteTextarea", "9876543210\nInvalid Phone, 123\nNew Parent, 9855566677, Class 5")
            page.click("#btnImportPaste")
            assert page.locator("#statTotal").inner_text() == "5"  # 3 + 1 invalid + 1 new (dup skipped)
            assert page.locator("#statFailed").inner_text() == "1"

            # 10. Test Guided 10s (set to 3s for fast CI) Queue + Pause + Resume + Stop
            page.fill("#intervalSecondsInput", "3")
            page.locator("#intervalSecondsInput").dispatch_event("change")
            page.evaluate("window.__openedUrls = []")
            page.click("#btnStartCampaign")
            time.sleep(0.4)
            opened = page.evaluate("window.__openedUrls")
            assert len(opened) >= 1, "Expected first WhatsApp chat to open immediately"
            assert "https://web.whatsapp.com/send?phone=919876543210" in opened[0]["url"]

            # Wait ~3.4s for second message to fire automatically at interval
            time.sleep(3.5)
            opened = page.evaluate("window.__openedUrls")
            assert len(opened) >= 2, f"Expected second scheduled WhatsApp chat after interval, got {len(opened)}"
            assert "919811122233" in opened[1]["url"]

            page.click("#btnPauseCampaign")
            assert not page.locator("#btnResumeCampaign").evaluate("el => el.classList.contains('hidden')")
            page.click("#btnStopCampaign")

            # 11. Test Official Cloud API Mode (Verify, Template Sync, Template Create, hello_world, & Text Send)
            page.click("#btnResetPending")
            page.click("#tabModeCloud")
            page.fill("#apiPhoneNumberId", "123456789012345")
            page.fill("#apiWabaId", "999888777666555")
            page.fill("#apiAccessToken", "TEST_TOKEN_ABC")

            captured_requests = []

            def handle_graph(route):
                req = route.request
                body_json = json.loads(req.post_data) if req.post_data else None
                captured_requests.append({
                    "method": req.method,
                    "url": req.url,
                    "headers": req.headers,
                    "post_data": body_json
                })
                if req.method == "GET" and "/message_templates" in req.url:
                    route.fulfill(
                        status=200,
                        content_type="application/json",
                        body=json.dumps({
                            "data": [
                                {
                                    "name": "cambridge_notice_hi",
                                    "status": "APPROVED",
                                    "language": "hi",
                                    "category": "UTILITY",
                                    "components": [{"type": "BODY", "text": "नमस्ते {{1}}, सूचना: {{2}}."}]
                                }
                            ]
                        })
                    )
                elif req.method == "GET":
                    route.fulfill(
                        status=200,
                        content_type="application/json",
                        body=json.dumps({
                            "display_phone_number": "+91 98765 00000",
                            "verified_name": "Cambridge Academy",
                            "quality_rating": "GREEN"
                        })
                    )
                elif req.method == "POST" and "/message_templates" in req.url:
                    route.fulfill(
                        status=200,
                        content_type="application/json",
                        body=json.dumps({"id": "tpl_999", "status": "PENDING"})
                    )
                else:
                    route.fulfill(
                        status=200,
                        content_type="application/json",
                        body=json.dumps({"messaging_product": "whatsapp", "messages": [{"id": "wamid.TEST_999"}]})
                    )

            page.route("https://graph.facebook.com/**", handle_graph)

            # Verify Connection
            page.click("#btnVerifyCloudApi")
            page.wait_for_selector("#apiTestResult.ok")
            assert "Cambridge Academy" in page.locator("#apiTestResult").inner_text()

            # Load Meta Templates & pick synced 2-var template
            page.click("#btnLoadMetaTemplates")
            page.wait_for_function("document.querySelector('#apiTemplatePicker').options.length >= 3")
            page.select_option("#apiTemplatePicker", "0")
            assert page.locator("#apiTemplateName").input_value() == "cambridge_notice_hi"
            assert page.locator("#apiTemplateLang").input_value() == "hi"
            assert page.locator("#apiTemplateVars").input_value() == "{Name}, {Message}"

            # Send 1 test with 2-variable template
            page.fill("#apiTestPhone", "9876543210")
            page.click("#btnTestCloudApi")
            page.wait_for_function("document.querySelector('#apiTestResult').textContent.includes('wamid.TEST_999')")
            send_req = [r for r in captured_requests if r["method"] == "POST" and "/messages" in r["url"]][-1]
            assert send_req["post_data"]["type"] == "template"
            assert send_req["post_data"]["template"]["name"] == "cambridge_notice_hi"
            assert len(send_req["post_data"]["template"]["components"][0]["parameters"]) == 2

            # Pick hello_world preset (0 vars -> omits components)
            page.select_option("#apiTemplatePicker", "__hello_world")
            assert page.locator("#apiTemplateVars").input_value() == ""
            page.click("#btnTestCloudApi")
            page.wait_for_function("document.querySelectorAll('#apiTestResult').length > 0")
            time.sleep(0.15)
            hw_req = [r for r in captured_requests if r["method"] == "POST" and "/messages" in r["url"]][-1]
            assert hw_req["post_data"]["template"]["name"] == "hello_world"
            assert hw_req["post_data"]["template"]["language"]["code"] == "en_US"
            assert "components" not in hw_req["post_data"]["template"]

            # Test Cloud Setup Wizard & Punjabi Template Submission
            page.click("#btnOpenCloudWizard")
            page.wait_for_selector("#cloudSetupModal:not(.hidden)")
            page.select_option("#tplCreatorPreset", "pa")
            page.click("#btnSubmitMetaTemplate")
            page.wait_for_function("document.querySelector('#tplCreatorStatus').textContent.includes('tpl_999')")
            tpl_post = [r for r in captured_requests if r["method"] == "POST" and "/message_templates" in r["url"]][-1]
            assert tpl_post["post_data"]["name"] == "cambridge_notice_pa"
            assert tpl_post["post_data"]["language"] == "pa"
            assert "example" in tpl_post["post_data"]["components"][0]
            page.click("#btnDoneCloudSetup")

            # Switch to Free-form Text and send 1 test
            page.select_option("#apiMessageType", "text")
            page.click("#btnTestCloudApi")
            time.sleep(0.15)
            txt_req = [r for r in captured_requests if r["method"] == "POST" and "/messages" in r["url"]][-1]
            assert txt_req["post_data"]["type"] == "text"
            assert txt_req["post_data"]["to"] == "919876543210"
            assert txt_req["headers"]["authorization"] == "Bearer TEST_TOKEN_ABC"

            # 12. Test UTF-8 BOM CSV export
            with page.expect_download() as dl_info:
                page.click("#btnExportCsv")
            dl = dl_info.value
            dl_path = SCREENSHOT_DIR / "exported_report.csv"
            dl.save_as(dl_path)
            csv_bytes = dl_path.read_bytes()
            assert csv_bytes.startswith(b"\xef\xbb\xbf"), "Missing UTF-8 BOM in CSV export"
            csv_text = csv_bytes.decode("utf-8-sig")
            assert "हरप्रीत कौर" in csv_text and "ਗੁਰਪ੍ਰੀਤ ਸਿੰਘ" in csv_text

            # 13. Test App Icon & Shortcut Modal downloads + embedded manifest
            manifest_href = page.locator('link[rel="manifest"]').get_attribute("href")
            assert manifest_href and manifest_href.startswith("data:application/manifest+json")
            page.click("#btnShortcutModal")
            page.wait_for_selector("#shortcutModal:not(.hidden)")
            with page.expect_download() as dl_ico:
                page.click("#btnDownloadIco")
            assert dl_ico.value.suggested_filename == "CambridgeConnect.ico"
            with page.expect_download() as dl_bat:
                page.click("#btnDownloadWinBat")
            bat_path = SCREENSHOT_DIR / "install.bat"
            dl_bat.value.save_as(bat_path)
            assert "Cambridge Connect.lnk" in bat_path.read_text(encoding="utf-8")
            page.click("#btnDoneShortcutModal")

            # 14. Test Dark Theme & Mobile 390px viewport layout
            page.click("#btnThemeToggle")
            assert page.locator("html").get_attribute("data-theme") == "dark"
            page.set_viewport_size({"width": 390, "height": 844})
            time.sleep(0.2)
            mobile_overflow = page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth")
            assert not mobile_overflow, "Mobile 390px layout has horizontal overflow"
            page.screenshot(path=str(SCREENSHOT_DIR / "mobile_dark.png"), full_page=False)

            browser.close()

        assert not console_errors, f"Console errors encountered: {console_errors}"
        assert not page_errors, f"Uncaught page errors encountered: {page_errors}"
        print("ALL VERIFICATION CHECKS PASSED!")
    finally:
        if sample_xlsx.exists():
            sample_xlsx.unlink()


if __name__ == "__main__":
    run_tests()
