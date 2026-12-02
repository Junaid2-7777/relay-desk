# Relay Desk product site

[Open the live product site](https://relay-desk-site.vercel.app/). The public practice desk is available from the homepage.

Build and preview from the repository root with Node.js 24 or newer.

```sh
node website/build.mjs
node website/preview.mjs
```

Open [the local preview](http://127.0.0.1:4175/). Use `--port 4176` to choose another port.

The build runs the existing practice simulator in temporary directories and packages its synthetic outcomes at `/practice/`. The product page uses the same captured outcomes. The site runs with local assets and requires zero environment variables.

To exercise the landing page's scenarios and keyboard controls in Chromium, install the repository's development dependencies and browser, then run the check from the repository root.

```sh
npm ci
npx playwright-core install --only-shell chromium
node website/check-lab.mjs
```

With the local preview running, verify the full practice replay from another terminal.

```sh
node hosted/check.mjs http://127.0.0.1:4175/practice/
```

The [Vercel project configuration](../vercel.json) builds from the repository root and publishes `website/dist` as a static site. Use the Other framework preset and keep the repository root as the project root. [Vercel static configuration](https://vercel.com/docs/project-configuration/vercel-json)

The hero's paper still life was made with OpenAI ImageGen and encoded as two WebP sizes for the product page. [Hero artwork](assets/receipt-desk.webp)

<details>
<summary>Hero artwork prompt</summary>

Create a polished editorial product photograph to use as a background panel for a website. Portrait-ish four by five composition. Relay Desk brand identity Paper and Carbon: tabletop deep rich mulberry #321D3D, warm off-white receipts #FFF8F0, saturated carbon violet #5938C9 sheets, nearly white lavender #E8E4FF recycled paper, a single warm coral-orange #FFAA87 file tab. Shot with a medium format camera, overhead at about 35 degrees, controlled hard window light from top-left making distinct but soft-edged shadows. The scene is a newly opened thick folded mulberry file cover with large handmade paper receipts and a smaller coral index tab; clipped diagonal corners and fine perforations make the stationery credible. Quiet dramatic close-up, at least one big angle spanning diagonal from lower left to top right. Large documentary still life surfaces with real paper fibers and wiry curling paper edges. The artwork will sit behind a web interface card in the middle; place the most striking exposed shapes and paper folds along the upper and right edges and give the central area a plain dark plum surface to act as contrast. Use a clean, deep matte editorial style, precise composition, no gradients, no shiny glass, no computer, no visible people, no text, no writing, no logo, no UI, no coins, no decorative props. Make it feel like a premium product manual photographed for a design studio, not a vector illustration.

</details>
