# Cambridge Connect

A self-contained, single-file HTML WhatsApp Broadcast Desk (`CambridgeConnect.html`) built for schools, institutes, and organizations to send personalized WhatsApp notices to **1,000+ recipients at regular 10-second intervals**, with full **typing and voice dictation in English, हिन्दी (Hindi), and ਪੰਜਾਬੀ (Punjabi)**.

## Download & Run

1. Download **`CambridgeConnect.html`** directly from this repository.
2. Double-click `CambridgeConnect.html` to open it in **Google Chrome** or **Microsoft Edge** (on Windows, macOS, Linux, or Android).
3. No server setup or installation required — contacts, templates, and campaign progress are saved locally inside your browser.

## Key Features

- **Multilingual Message Composer (English, हिन्दी, ਪੰਜਾਬੀ):**
  - **Voice Dictation (`Speak`):** Real-time speech-to-text in `en-IN`, `hi-IN`, and `pa-IN` using Chrome/Edge Web Speech API with live interim transcript preview and seamless mid-message language switching.
  - **Offline Phonetic Typing (`abc → अ / ਅ`):** Type Hindi or Punjabi words using a normal English QWERTY keyboard (e.g., `namaste` → `नमस्ते`, `sat sri akal` → `ਸਤ ਸ੍ਰੀ ਅਕਾਲ`) with `Space` to convert and `Tab` to keep English words.
  - **On-Screen Script Keypad:** Clickable Devanagari and Gurmukhi characters and matras for zero-setup typing.
  - **Personalization & Previews:** Supports `{Name}`, `{Group}`, `{Custom1}` merge fields, WhatsApp `*bold*`/`_italic_`/`~strike~` formatting, ready-to-use English/Hindi/Punjabi school templates, and a live WhatsApp bubble preview.

- **1,000+ Contact Importer & Queue Management:**
  - Direct **Excel (`.xlsx`)**, **CSV**, **TSV**, **TXT**, and **Bulk Paste** import with smart column mapping, automatic `+91` (or custom) country-code normalization, duplicate removal, and invalid-number flagging.
  - High-speed paginated table (`50` contacts per page) with live search, status filter, `Jump to Active`, and **UTF-8 BOM CSV Report Export** (opens cleanly in Excel with Hindi/Punjabi fonts).

- **Dual WhatsApp Sending Engine (10-Second Regular Intervals):**
  - **My Own WhatsApp (10s Guided Queue):** Uses your personal or business WhatsApp with zero API setup and zero risk of violating WhatsApp anti-bot policies. Opens each pre-filled chat in a single reused WhatsApp Web tab or WhatsApp Desktop app (`whatsapp://send`) every 10 seconds with an optional chime and auto-copy.
  - **Official WhatsApp Business Cloud API:** Fully unattended automated sending every 10 seconds via Meta's Graph API, supporting free-form text (24h window) and approved Meta templates with dynamic variable mapping and a 1-click Test Send tool.

## Build & Verify From Source

```bash
node build.mjs
python3 verify.py
```
