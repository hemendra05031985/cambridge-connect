import base64
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
ASSETS_DIR = ROOT / "assets" / "icons"
ASSETS_DIR.mkdir(parents=True, exist_ok=True)

ICON_SVG = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <defs>
    <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#149a70"/>
      <stop offset="55%" stop-color="#0b6e4f"/>
      <stop offset="100%" stop-color="#064532"/>
    </linearGradient>
    <linearGradient id="goldRim" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#fde68a" stop-opacity="0.65"/>
      <stop offset="100%" stop-color="#f59e0b" stop-opacity="0.22"/>
    </linearGradient>
    <linearGradient id="bubbleGrad" x1="0.2" y1="0" x2="0.8" y2="1">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="100%" stop-color="#eef7f3"/>
    </linearGradient>
    <clipPath id="tileClip">
      <rect x="32" y="32" width="960" height="960" rx="224"/>
    </clipPath>
    <filter id="dropShadow" x="-15%" y="-15%" width="130%" height="135%">
      <feDropShadow dx="0" dy="22" stdDeviation="24" flood-color="#022419" flood-opacity="0.42"/>
    </filter>
  </defs>

  <!-- Squircle App Tile -->
  <g clip-path="url(#tileClip)">
    <rect x="32" y="32" width="960" height="960" rx="224" fill="url(#bgGrad)"/>
    <circle cx="320" cy="240" r="380" fill="#34d399" fill-opacity="0.14"/>
  </g>
  <rect x="46" y="46" width="932" height="932" rx="210" fill="none" stroke="url(#goldRim)" stroke-width="8"/>

  <!-- Foreground Emblem Group -->
  <g filter="url(#dropShadow)">
    <!-- WhatsApp-inspired Speech Bubble -->
    <path d="M512 192c-184 0-332 134-332 299 0 65 23 125 62 174l-46 167 175-47c44 16 92 25 141 25 184 0 332-134 332-299S696 192 512 192z" fill="url(#bubbleGrad)"/>
  </g>

  <!-- Academic Open Book / Crest Inside Bubble -->
  <g transform="translate(512, 496)" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="M0 -84 C-52 -118 -126 -112 -162 -88 L-162 84 C-122 60 -52 56 0 90 Z" fill="#0b6e4f" fill-opacity="0.12" stroke="#0b6e4f" stroke-width="24"/>
    <path d="M0 -84 C52 -118 126 -112 162 -88 L162 84 C122 60 52 56 0 90 Z" fill="#0b6e4f" fill-opacity="0.12" stroke="#0b6e4f" stroke-width="24"/>
    <line x1="0" y1="-82" x2="0" y2="90" stroke="#0b6e4f" stroke-width="22"/>
    <line x1="-116" y1="-34" x2="-42" y2="-22" stroke="#0b6e4f" stroke-width="18"/>
    <line x1="-116" y1="16" x2="-42" y2="28" stroke="#0b6e4f" stroke-width="18"/>
    <line x1="42" y1="-22" x2="116" y2="-34" stroke="#0b6e4f" stroke-width="18"/>
    <line x1="42" y1="28" x2="116" y2="16" stroke="#0b6e4f" stroke-width="18"/>
  </g>

  <!-- Broadcast Signal Badge at Top-Right of Bubble -->
  <g transform="translate(744, 266)">
    <circle cx="0" cy="0" r="88" fill="#f59e0b" stroke="#ffffff" stroke-width="16"/>
    <circle cx="-24" cy="24" r="11" fill="#ffffff"/>
    <path d="M-24 -8 A32 32 0 0 1 8 24" fill="none" stroke="#ffffff" stroke-width="13" stroke-linecap="round"/>
    <path d="M-24 -34 A58 58 0 0 1 34 24" fill="none" stroke="#ffffff" stroke-width="13" stroke-linecap="round"/>
  </g>
</svg>
"""

ADAPTIVE_FG_SVG = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <defs>
    <linearGradient id="bubbleGrad" x1="0.2" y1="0" x2="0.8" y2="1">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="100%" stop-color="#eef7f3"/>
    </linearGradient>
    <filter id="dropShadow" x="-15%" y="-15%" width="130%" height="135%">
      <feDropShadow dx="0" dy="16" stdDeviation="18" flood-color="#022419" flood-opacity="0.4"/>
    </filter>
  </defs>
  <!-- Safe-zone scaled (64%) for Android Adaptive Icon -->
  <g transform="translate(184, 184) scale(0.64)">
    <g filter="url(#dropShadow)">
      <path d="M512 192c-184 0-332 134-332 299 0 65 23 125 62 174l-46 167 175-47c44 16 92 25 141 25 184 0 332-134 332-299S696 192 512 192z" fill="url(#bubbleGrad)"/>
    </g>
    <g transform="translate(512, 496)" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="M0 -84 C-52 -118 -126 -112 -162 -88 L-162 84 C-122 60 -52 56 0 90 Z" fill="#0b6e4f" fill-opacity="0.12" stroke="#0b6e4f" stroke-width="24"/>
      <path d="M0 -84 C52 -118 126 -112 162 -88 L162 84 C122 60 52 56 0 90 Z" fill="#0b6e4f" fill-opacity="0.12" stroke="#0b6e4f" stroke-width="24"/>
      <line x1="0" y1="-82" x2="0" y2="90" stroke="#0b6e4f" stroke-width="22"/>
      <line x1="-116" y1="-34" x2="-42" y2="-22" stroke="#0b6e4f" stroke-width="18"/>
      <line x1="-116" y1="16" x2="-42" y2="28" stroke="#0b6e4f" stroke-width="18"/>
      <line x1="42" y1="-22" x2="116" y2="-34" stroke="#0b6e4f" stroke-width="18"/>
      <line x1="42" y1="28" x2="116" y2="16" stroke="#0b6e4f" stroke-width="18"/>
    </g>
    <g transform="translate(744, 266)">
      <circle cx="0" cy="0" r="88" fill="#f59e0b" stroke="#ffffff" stroke-width="16"/>
      <circle cx="-24" cy="24" r="11" fill="#ffffff"/>
      <path d="M-24 -8 A32 32 0 0 1 8 24" fill="none" stroke="#ffffff" stroke-width="13" stroke-linecap="round"/>
      <path d="M-24 -34 A58 58 0 0 1 34 24" fill="none" stroke="#ffffff" stroke-width="13" stroke-linecap="round"/>
    </g>
  </g>
</svg>
"""


def render_svg_to_png(page, svg_text: str, out_png: Path):
    html = f"""<!DOCTYPE html>
    <html><body style="margin:0;padding:0;background:transparent;overflow:hidden;">
    {svg_text}
    </body></html>"""
    page.set_viewport_size({"width": 1024, "height": 1024})
    page.set_content(html)
    page.locator("svg").screenshot(path=str(out_png), omit_background=True)


def main():
    (ASSETS_DIR / "cambridge-connect.svg").write_text(ICON_SVG, encoding="utf-8")
    (ASSETS_DIR / "ic_launcher_foreground.svg").write_text(ADAPTIVE_FG_SVG, encoding="utf-8")

    master_png = ASSETS_DIR / "cambridge-connect-1024.png"
    fg_1024 = ASSETS_DIR / "ic_launcher_foreground-1024.png"

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()
        render_svg_to_png(page, ICON_SVG, master_png)
        render_svg_to_png(page, ADAPTIVE_FG_SVG, fg_1024)
        browser.close()

    base = Image.open(master_png).convert("RGBA")
    for sz in [512, 192, 180, 144, 96, 72, 48, 32, 16]:
        resized = base.resize((sz, sz), Image.Resampling.LANCZOS)
        resized.save(ASSETS_DIR / f"icon-{sz}.png", format="PNG", optimize=True)

    # Multi-resolution Windows ICO
    ico_path = ASSETS_DIR / "CambridgeConnect.ico"
    base.save(
        ico_path,
        format="ICO",
        sizes=[(256, 256), (128, 128), (64, 64), (48, 48), (32, 32), (16, 16)],
    )

    # Adaptive icon foreground mipmaps (108dp: 108/162/216/324/432 px)
    fg = Image.open(fg_1024).convert("RGBA")
    for density, px in [("mdpi", 108), ("hdpi", 162), ("xhdpi", 216), ("xxhdpi", 324), ("xxxhdpi", 432)]:
        fg.resize((px, px), Image.Resampling.LANCZOS).save(
            ASSETS_DIR / f"fg-{density}.png", format="PNG", optimize=True
        )

    # Legacy rounded Android mipmaps (48/72/96/144/192 px)
    for density, px in [("mdpi", 48), ("hdpi", 72), ("xhdpi", 96), ("xxhdpi", 144), ("xxxhdpi", 192)]:
        base.resize((px, px), Image.Resampling.LANCZOS).save(
            ASSETS_DIR / f"legacy-{density}.png", format="PNG", optimize=True
        )

    print("Generated icons in", ASSETS_DIR)


if __name__ == "__main__":
    main()
