# Relay Desk product site

[Open the live product site](https://relay-desk-site.vercel.app/). The public practice desk is available from the homepage.

Build and preview from the repository root with Node.js 24 or newer.

```sh
node website/build.mjs
node website/preview.mjs
```

Open [the local preview](http://127.0.0.1:4175/). Use `--port 4176` to choose another port.

The build runs the existing practice simulator in temporary directories and packages its synthetic outcomes at `/practice/`. The product page uses the same captured outcomes. The site runs with local assets and requires zero environment variables.

The browser check exercises the practice scenarios, keyboard navigation, setup copy, the sticky section links and the reduced-motion view. Install the repository's development dependencies and browser, then run it from the repository root.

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

The receipt still life and the textured cover used in the hero and footer were made with OpenAI ImageGen. Both use responsive WebP variants. [Receipt still life](assets/receipt-desk.webp) · [Wide cover](assets/carbon-cover.webp) · [Phone cover](assets/carbon-cover-small.webp)

<details>
<summary>Hero artwork prompt</summary>

Create a polished editorial product photograph to use as a background panel for a website. Portrait-ish four by five composition. Relay Desk brand identity Paper and Carbon: tabletop deep rich mulberry #321D3D, warm off-white receipts #FFF8F0, saturated carbon violet #5938C9 sheets, nearly white lavender #E8E4FF recycled paper, a single warm coral-orange #FFAA87 file tab. Shot with a medium format camera, overhead at about 35 degrees, controlled hard window light from top-left making distinct but soft-edged shadows. The scene is a newly opened thick folded mulberry file cover with large handmade paper receipts and a smaller coral index tab; clipped diagonal corners and fine perforations make the stationery credible. Quiet dramatic close-up, at least one big angle spanning diagonal from lower left to top right. Large documentary still life surfaces with real paper fibers and wiry curling paper edges. The artwork will sit behind a web interface card in the middle; place the most striking exposed shapes and paper folds along the upper and right edges and give the central area a plain dark plum surface to act as contrast. Use a clean, deep matte editorial style, precise composition, no gradients, no shiny glass, no computer, no visible people, no text, no writing, no logo, no UI, no coins, no decorative props. Make it feel like a premium product manual photographed for a design studio, not a vector illustration.

</details>

<details>
<summary>Textured cover prompt</summary>

Create one 3:2 landscape photographic background for a premium editorial website, a dark tabletop still life made entirely from handmade stationery. Macro close-up of very fine blind embossed parallel creases, thumb-cut registration notches, and quiet paper fibres on a rich matte near-black mulberry binder. A single broad arc of tightly stacked dark plum carbon copy paper runs diagonally across only the far right side, with a narrow lit violet edge and one restrained warm peach edge in the far bottom-right. A little dark mulberry under-sheet enters from the far left edge. The whole left and central two thirds stay a quiet, almost uniform dark aubergine so paper-white website typography can be legible anywhere on that area. Top and bottom edges deep dark mulberry. Fine surface texture and tactile physical shadow. Off-axis soft gallery light rakes across the paper from far right; theatrical contrast, muted body, deep rich shadows, precise physical composition. No letters, text, logo, printed line art, circles, people, monitors, objects other than paper, purple light effects, gloss, or graphic UI. Render as real photographed paper, refined, quiet, intimate, still and richly detailed. Brand near-black #1b1024, mulberry #321d3d, subtle carbon violet #5938c9, one edge of melon #ffaa87.

</details>
