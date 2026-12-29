# Cambridge Connect

A self-contained WhatsApp Broadcast Desk (`CambridgeConnect.html`) with an official **App Icon**, **Windows Desktop Shortcut Launcher**, and **Android Launcher APK (`CambridgeConnect.apk`)** — built to send personalized WhatsApp messages to **1,000+ recipients at regular 10-second intervals**, with **typing and voice dictation in English, हिन्दी (Hindi), and ਪੰਜਾਬੀ (Punjabi)**.

## App Icon & Quick Launchers

- **Android Phone App (539 KB APK):** [`releases/CambridgeConnect.apk`](releases/CambridgeConnect.apk) — Installs the **Cambridge Connect** icon directly onto your Android home screen & app drawer with offline loading, native speech recognition (`en-IN`, `hi-IN`, `pa-IN`), `.xlsx`/`.csv` file picker, CSV export to `Downloads/CambridgeConnect/`, and direct WhatsApp launching.
- **Windows Desktop Icon Kit:** [`releases/CambridgeConnect-Windows-Launcher.zip`](releases/CambridgeConnect-Windows-Launcher.zip) — Extract and double-click `Install-Cambridge-Connect-Icon.bat` to place the **Cambridge Connect** icon ([`releases/CambridgeConnect.ico`](releases/CambridgeConnect.ico)) directly on your Windows Desktop and open the tool in its own dedicated app window.
- **Browser Single-File App:** [`CambridgeConnect.html`](CambridgeConnect.html) — Open in Chrome or Edge on any PC, Mac, or Android phone, and click **App Icon** in the top bar (or browser menu → *Create shortcut…* → *Open as window*) to pin it as a desktop/home-screen app.

## Key Features

- **Multilingual Message Composer (English, हिन्दी, ਪੰਜਾਬੀ):**
  - **Voice Dictation (`Speak`):** Real-time speech-to-text in `en-IN`, `hi-IN`, and `pa-IN` (via Chrome/Edge Web Speech API on desktop or Android's native `SpeechRecognizer` inside `CambridgeConnect.apk`).
  - **Offline Phonetic Typing (`abc → अ / ਅ`):** Type Hindi or Punjabi words using a normal English QWERTY keyboard (e.g., `namaste` → `नमस्ते`, `sat sri akal` → `ਸਤ ਸ੍ਰੀ ਅਕਾਲ`) with `Space` to convert and `Tab` to keep English words.
  - **On-Screen Script Keypad:** Clickable Devanagari and Gurmukhi characters and matras for zero-setup typing.
  - **Personalization & Previews:** Supports `{Name}`, `{Group}`, `{Custom1}` merge fields, WhatsApp `*bold*`/`_italic_`/`~strike~` formatting, ready-to-use English/Hindi/Punjabi school templates, and a live WhatsApp bubble preview.

- **1,000+ Contact Importer & Queue Management:**
  - Direct **Excel (`.xlsx`)**, **CSV**, **TSV**, **TXT**, and **Bulk Paste** import with smart column mapping, automatic `+91` (or custom) country-code normalization, duplicate removal, and invalid-number flagging.
  - High-speed paginated table (`50` contacts per page) with live search, status filter, `Jump to Active`, and **UTF-8 BOM CSV Report Export** (opens cleanly in Excel with Hindi/Punjabi fonts).

- **Dual WhatsApp Sending Engine (10-Second Regular Intervals):**
  - **My Own WhatsApp (10s Guided Queue):** Uses your personal or business WhatsApp with zero API setup and zero risk of violating WhatsApp anti-bot policies. Opens each pre-filled chat every 10 seconds with an optional chime and clipboard auto-copy.
  - **Official WhatsApp Business Cloud API:** Fully unattended automated sending every 10 seconds via Meta's Graph API, supporting free-form text (24h window) and approved Meta templates with dynamic variable mapping and a 1-click Test Send tool.

## Build & Verify From Source

```bash
python3 assets/generate_icons.py
node build.mjs
bash android/build_apk.sh
python3 verify.py
```
