# Everpath — Gemini Nano test (for the person with the Nano laptop)
# এভারপাথ — Gemini Nano টেস্ট (যাঁর ল্যাপটপে Nano চলে তাঁর জন্য)

Time needed / সময়: about 30 minutes, plus the model download once (can take several minutes).
You do **not** need an account, an API key, or to install anything except (maybe) Python.

## 0. Check your computer / কম্পিউটার যাচাই
Desktop Chrome (Windows 10/11, macOS 13+, Linux). Chrome's docs say: at least **22 GB free** on the drive holding your Chrome profile, and either a GPU with **more than 4 GB VRAM**, or **16 GB RAM and 4+ CPU cores**; an unmetered connection for the first download. Update Chrome to the latest version first (`chrome://settings/help`).

## 1. Open the test page / টেস্ট পাতা খুলুন
- **Option A (easiest):** open the link you were sent, ending in `/nano-check.html`.
- **Option B (zip file):** unzip `everpath-tester.zip`. Windows: double-click `start.bat`. Mac/Linux: run `./start.sh`. It needs Python 3 (or Node). Chrome should open `http://localhost:8080/nano-check.html`. (`localhost` counts as secure; do not open the files by double-clicking them.)

## 2. nano-check page: press the buttons in order / বোতামগুলো ক্রমানুযায়ী চাপুন
1. **Check availability.** Expect `available` or `downloadable`.
   - If it says the API is **MISSING** or `unavailable`: open `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input`, set **Enabled**, restart Chrome, retry. If still unavailable, also try `chrome://flags/#optimization-guide-on-device-model` = **Enabled BypassPerfRequirement**, restart, retry. Then look at `chrome://on-device-internals` (Broker State tab) and screenshot any error.
2. **Download & start.** Wait for "Ready". Do not close the tab.
3. Press **Simple JSON test**, **Everpath plan test**, **Everpath unsafe-input test**. Each should show PASS (the unsafe test is allowed to FAIL: that is useful information).
4. Turn Wi-Fi **off**. Press **Run Everpath plan test (record online state)**. Turn Wi-Fi back on.
5. Press **Copy report** and paste it into a message to Shahariar. Also send a screenshot of `chrome://on-device-internals`.

## 3. Full Everpath app test (only if Shahariar sent the full build or a hosting link)
Open the app link. Then:
1. **Settings → AI connection test:** press `ONLY_ON_DEVICE`, then `ONLY_IN_CLOUD`. Write down what each line says (should show `ON_DEVICE` / `IN_CLOUD` and milliseconds).
2. Do onboarding as: Bangladesh, English, mobility = **manual wheelchair**, floor 2, no lift, lives alone, **allow cloud AI = no**.
3. Open **My plan**. With the network ON, note the chip at the top and **How it works → Route chosen / Rule**. Expected: AI-refined **on this device**, rule R10.
4. Turn Wi-Fi OFF, reload the page, open **My plan** again. Expected: still works, on-device, rule R4.
5. Settings → turn on **Test mode** → **Inject unsafe AI output** → open **My plan**. Expected: yellow banner "AI output rejected" with V-codes and the normal steps unchanged.
6. Screen-record steps 3–5 (the whole screen including the Wi-Fi icon). Send the video.

## 4. What to send back / কী পাঠাবেন
Copied report text · screenshot of `chrome://on-device-internals` · Chrome version (`chrome://version`) · RAM/GPU model · the screen recording (if you did step 3) · anything that looked wrong.
Nothing you type in the test is sent anywhere except through the tests you press (the cloud button in step 3.1 sends one harmless sentence).
