# components.plopes.org

Static site: `index.html` + ES-module JavaScript. No build step, no server code, no API calls.
Every value is computed in the browser from small embedded tables (`assets/js/data.js`).

## Want to see it live?

Just test it at [components.plopes.org](https://components.plopes.org/)

## URLs

    /resistor/100          100 Ω
    /resistor/4k7          4.7 kΩ   (RKM: letter replaces the decimal point)
    /resistor/100M         100 MΩ   (m and M both mean mega for resistors)
    /resistor/0R47         0.47 Ω
    /resistor/2k2/1%       optional tolerance (1%, 1pct, or letter F/J/...)
    /capacitor/100u        100 µF   (p, n, u/µ, m, F; unit required)
    /capacitor/4n7/50V     optional voltage (16V, 6V3, 1kV)

Aliases: `r`, `res`, `c`, `cap`.

## Deploy (Apache)

Copy this folder to the document root of components.plopes.org. `.htaccess` contains
`FallbackResource /index.html`, so every path that isn't a real file loads the app.
That needs `AllowOverride Indexes` (or FileInfo for the mod_rewrite fallback that's
commented out in the same file). If your host serves static files with nginx, `.htaccess`
is ignored; use:

    location / { try_files $uri /index.html; }

Asset paths are absolute (`/assets/...`), so the site expects to live at the domain root.

## Local testing

    npx serve -s .                 # -s = single-page fallback, real paths work
    python3 -m http.server         # then use hash URLs: http://localhost:8000/#/resistor/4k7

ES modules don't load from `file://`, so open it through a server.

## Files

    assets/js/app.js        routing, search box, landing page
    assets/js/parse.js      "4k7"/"100u" parsing, formatting, E-series helpers
    assets/js/data.js       all tables: colors, E12/E24/E96, EIA-96, voltage codes, package sizes
    assets/js/resistor.js   color bands, 3-digit / 4-digit / EIA-96 codes, drawings
    assets/js/capacitor.js  pF codes, availability rules, drawings
    assets/js/svg.js        drawing helpers (breadboard and PCB surfaces, all in mm)
    assets/js/ui.js         shared HTML pieces
    assets/fonts/           Barlow (SIL Open Font License, see OFL.txt), subset to ~80 KB

Drawings are SVG in millimetre units, so they are to scale; "About actual size" sets
1 SVG unit = 1 CSS mm.

## Adding a component type

Write `assets/js/<type>.js` exporting a `<type>Page(parsed, extra)` that returns
`{ title, headline, facts, tht, smt, reference }` (see resistor.js), then add the type
and a parser to `TYPES` and `render()` in app.js.
# components
