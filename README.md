# The Arete Society — Official Corporate Website

Static corporate holding-company website for **The Arete Society LLC**, parent entity of **The Appearance Guide**.

## Brand Identity & Visual System

Anchored in the **Midnight-Slate Heritage Seal** identity:

| Token | Hex | Role |
| :--- | :--- | :--- |
| **Midnight Slate** | `#0E161D` | Primary background |
| **Obsidian Slate** | `#090F14` | Alternate band & deep surface |
| **Warm Alabaster Ivory** | `#F4EFE6` | Primary display & body foreground |
| **Antique Champagne Gold** | `#CEAE72` | Hairline rules, seal rings, stars & accents |

## Repository Structure

```text
the-arete-society/
├── index.html                          # Single-page corporate site (Ethos, Ventures)
├── styles.css                          # Editorial luxury design system (responsive, reduced-motion safe)
├── script.js                           # Sticky nav, mobile drawer & scroll reveals
├── assets/
│   ├── arete-seal.svg                  # Transparent Heritage Seal vector emblem
│   ├── arete-heritage-seal-full.svg    # Full stacked vector lockup (EST. MMXXVI)
│   ├── arete-heritage-seal-full.png    # 1024x1024 high-resolution lockup PNG
│   └── favicon.svg                     # Midnight-Slate & Gold circular favicon
└── README.md
```

## Local Preview

No build tools or dependencies required. Serve locally with Python:

```powershell
python -m http.server 8000
```

Then visit `http://127.0.0.1:8000`.

## Deployment

Ready for zero-config static hosting via **GitHub Pages** (`main` branch, root `/`) or Cloudflare Pages / Netlify.
