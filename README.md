# Odd & Daily, a shop you walk around

A 3D shop with a basket, likes, search, checkout and receipts. Plain files, no build step.

## Run it

    cd site && python3 -m http.server 8000     # then open http://localhost:8000

Any static host works: upload the `site` folder.

## Change things

| What | Where |
| --- | --- |
| Shop name, prices, stock, colours, texts, delivery, tax, discount codes | `site/js/catalog.js` |
| Panels, list, basket, checkout | `site/js/ui.js`, `site/css/site.css` |
| Moving, picking things up, the till | `site/js/floor.js`, `walk.js`, `hands.js` |
| The room and what stands where | `site/js/store.js` |
| Product shapes | `site/js/models.js` |

The shop's light is calculated ahead of time. The tools for that need Node, a C compiler and a browser they can drive: run `npm install`, `npm install --no-save playwright` and `npx playwright install chromium` once. After changing `store.js`, `models.js` or `kit.js`, run:

    gcc -O3 -march=native -ffast-math -o tools/bake tools/bake.c -lm -lpthread
    THREADS=4 node tools/bake.mjs 220          # 10 to 15 minutes; use 24 for a quick preview
    node tools/thumbs.mjs && node tools/poster.mjs   # product pictures and loading picture

New prices show up on the price cards by themselves. A new shop name also needs `npm install` and then `node tools/sign.mjs` for the letters over the door.

## Before selling for real

Checkout is a demonstration: it takes no payment and sends nothing. To take orders, replace `settle()` in `site/js/ui.js` with a call to a payment provider's hosted checkout, and read stock and prices from your own server. Basket, likes and receipts are kept in the visitor's browser only.

## Other people's work in here

three.js (MIT) is in `site/vendor`, and the fonts Caprasimo and Instrument Sans (SIL Open Font License) are in `site/fonts`, each with its licence next to it.
