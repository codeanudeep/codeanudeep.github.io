# Anudeep Bayard, portfolio

Home: a skateboard rides through the work, services, process, about,
questions and contact. Work: all seven projects, each with its own case study page.

```powershell
npm install      # only the first time
npm run dev      # then open http://localhost:5180
npm run build    # finished site lands in dist/
```

| Change | Where |
|---|---|
| Home page texts, links and the projects in the ride | `index.html` |
| Work page: its list, texts and links | `work.html` |
| Work page: look and behavior | `src/work.css`, `src/work.js` |
| Case study texts, colors and picture order | `scripts/cases.data.mjs` (the seven pages are written from it) |
| Case study look and behavior | `src/case.css`, `src/case.js` |
| Case study pictures | `public/case/large/`, sizes in `scripts/large.json` |
| The two 3D websites, opened from their case studies | `public/live/`, copies of the `dist` folders of NAVE and ORIEL |
| Case study videos | `public/case/video/` |
| Header, footer board and scrolling on work and case pages | `src/page.css`, `src/page.js` |
| Work page pictures | `public/case/`, sizes listed in `src/shots.js` |
| The quote after the projects | `quote` in `src/main.js`, and the `blockquote` in `index.html` |
| Colors, sizes, positions | `src/styles.css` |
| How slow or fast the ride scrolls | `CALM` in `src/ride.js`, and `wheelMultiplier` in `src/main.js` for the mouse wheel |
| Order and length of the sections, where the board goes | `src/ride.js` (`T` and `keys`) |
| Projects and quote gliding past | `src/signs.js` |
| Floating, tricks, hand control | `src/stage.js` |
| The 3D skateboard itself | `src/board.js` |
| Window light in the background | `src/light.js` |
| Project pictures (1280 x 800) | `public/work/` |
| Small pictures in the "design file" part | `public/frames/`, screenshots of this site |

Fonts: Instrument Sans and Geist Mono, both SIL Open Font License (`public/fonts/`).
Concrete and gravel are based on CC0 textures from Poly Haven. The skateboard is
modelled in code for this site.

## Online

The site is at https://codeanudeep.github.io/ and is hosted by GitHub Pages. Every push to `main`
builds it and puts it online (`.github/workflows/deploy.yml`). If the address
changes, replace it in the `og:image` lines of `index.html` and `work.html`
and in `scripts/cases.mjs`.
