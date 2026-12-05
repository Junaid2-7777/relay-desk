# Relay Desk product site

The live site has a homepage, a separate step-by-step guide and a public practice desk. [Product site](https://relay-desk-site.vercel.app/) · [Walkthrough](https://relay-desk-site.vercel.app/walkthrough/) · [Practice desk](https://relay-desk-site.vercel.app/practice/)

The homepage also links to **Try your own fictional note** at `/sample/`. Save a made-up repair, edit its goal and check date, advance the sample day and record progress. The note stays open. This page keeps its state in the browser tab’s session storage. **Discard sample** clears it. Editing, saving and advancing the day work offline once the page has loaded.

Build and preview from the repository root with Node.js 24 or newer.

```sh
node website/build.mjs
node website/preview.mjs
```

Open [the local preview](http://127.0.0.1:4175/). Use `--port 4176` to choose another port.

The build runs the existing practice simulator in temporary directories and packages its synthetic outcomes at `/practice/`. The product page uses the same captured outcomes. It also assembles the guide at `/walkthrough/` from [the page template](walkthrough/index.html) and [the chapter text](walkthrough/chapters.html). The [guide screenshots](assets/walkthrough/) come from isolated desks with synthetic records. The site runs with local assets and requires zero environment variables.

The browser checks exercise the practice scenarios and walk from the product site to the guide and back. They check keyboard navigation, chapter search, screenshot zoom, expanded text, reduced motion and reading with JavaScript disabled. Install the repository's development dependencies and browser, then run them from the repository root.

```sh
npm ci
npx playwright-core install --only-shell chromium
node website/check-opening.mjs
node website/check-lab.mjs
node website/check-walkthrough.mjs
```

With the local preview running, verify the full practice replay from another terminal.

```sh
node hosted/check.mjs http://127.0.0.1:4175/practice/
```

The [Vercel project configuration](../vercel.json) builds from the repository root and publishes `website/dist` as a static site. Use the Other framework preset and keep the repository root as the project root. [Vercel static configuration](https://vercel.com/docs/project-configuration/vercel-json)

The homepage opens with three paper sculptures made with the built-in ImageGen tool. Curled ivory and violet sheets follow a refund, offset invoice fans mark a revised bill, and an ivory strip crosses three lilac steps for a scholarship application. Choosing a study changes the artwork and the link to the corresponding practice case. Each has a smaller WebP for phones. [Refund](assets/case-refund.webp) · [Bill](assets/case-bill.webp) · [Scholarship](assets/case-scholarship.webp)

The art direction draws on WAKA WAKA’s object photography, Lusion’s reactive composition, and the scene pacing of The Boat. All three received Awwwards Site of the Day. [WAKA WAKA](https://www.awwwards.com/sites/waka-waka) · [Lusion v3](https://www.awwwards.com/sites/lusion-v3) · [The Boat](https://www.awwwards.com/sites/the-boat)

On a fresh visit, the folded cover displays progress as the responsive images, typefaces and practice record settle. It turns away when they are ready. Skip intro and Escape open the desk immediately. A five-second deadline releases a stalled load. Reduced-motion visits, section links and same-tab returns open directly. The build embeds the cover’s markup, styles and bootstrap in the first response and checks their hashes against the deployment policy. [Opening cover](opening.html) · [Deployment policy](../vercel.json)

Native scroll timelines move the sculpture within its frame, lift the mounted desk print and separate the bill from its carbon copy. Text and controls remain available with motion reduced and in browsers without scroll timelines. The archive folio behind the interactive receipt uses a separate crop for phones. [Desktop folio](assets/hero-archive.webp) · [Phone folio](assets/hero-archive-small.webp)

The walkthrough has its own light cover made with the built-in OpenAI ImageGen tool. Both pages have share previews rendered from their cover art and product typography. [Walkthrough cover](assets/walkthrough-cover.webp) · [Phone cover](assets/walkthrough-cover-small.webp) · [Product share image](assets/share-home.jpg) · [Walkthrough share image](assets/share-walkthrough.jpg)

<details>
<summary>Archive folio prompt</summary>

Create a wide horizontal 3:2 fine-art editorial still-life photograph for the background of the interactive demo panel on Relay Desk, a premium personal assistant website with a Paper and Carbon identity. This image is used underneath a real rectangular browser receipt card. The center of composition should be relatively understated and medium-dark, with the most beautiful physical forms visible at the top margin and side edges around the card. The subject is a sculptural opened archive folio made of heavy deep mulberry paper with an expressive rolled, diagonally folded corner. A crest of pale hand-pressed warm ivory sheets and one thin electric carbon-violet tracing sheet fan from upper left across top center. A small concentrated edge of warm melon/coral paper at the top right and a darker plum paper edge along the bottom. The paper is physically lit with a wide sharp-edged window reflection angled across the top, casting dramatic, true photographic shadows and revealing a microscopic fiber grain. Top left light ivory, richest violet/plum on the right, variation in color that looks hand-made and bookish. No curvy 3D render, no unnatural lighting, no glass, no computer, no people, no text, no letterforms, no logos, no writing, no interfaces, no geometric outlines, no decorative props. Fashion editorial art direction, medium format photograph, coarse handmade paper edge and clipped corner, intentional negative space, precisely tuned. Deep mulberry #321D3D, ivory #FFF8F0, intense but restrained violet #5938C9 and melon #FFAA87. One very strong asymmetrical light-shape, feel like a photograph from an independent design studio case study.

</details>

<details>
<summary>Walkthrough cover prompt</summary>

Wide 3:2 editorial still-life photograph intended as the full-bleed masthead background of a sophisticated product walkthrough called Relay Desk. Matte cream handmade case paper (#fff8f0), fine paper fibres, warm off-white sunlight across subtle pressing marks. The left two thirds must be near-uniform cream, beautifully tactile but quiet and low contrast, negative space for large dark mulberry typography. At the far right, the edge of a physically open folio of carbon violet (#5938c9) and pale lavender (#e8e4ff) stock runs diagonally across the picture, with a single understated melon (#ffaa87) index tab near the very far right edge and a soft raked shadow like window daylight. A third floating cream sheet crosses the bottom far right. Unexpected refined macro angle with crisp cut paper edges, real photographic fibres and slightly translucent tracing paper. Premium print design and intimate materials, very clean with no props other than the sheets. Avoid black backgrounds, large high-contrast marks in the left two thirds, letters, typography, logos, icons, drawn UI, computer screens, people, writing, grids, fake illustrations, gradient fills, and glossy effects. Photograph from above and off axis. The composition should look like a folder just opened to cream pages on a warm table.

</details>

<details>
<summary>Original receipt artwork prompt</summary>

Create a polished editorial product photograph to use as a background panel for a website. Portrait-ish four by five composition. Relay Desk brand identity Paper and Carbon: tabletop deep rich mulberry #321D3D, warm off-white receipts #FFF8F0, saturated carbon violet #5938C9 sheets, nearly white lavender #E8E4FF recycled paper, a single warm coral-orange #FFAA87 file tab. Shot with a medium format camera, overhead at about 35 degrees, controlled hard window light from top-left making distinct but soft-edged shadows. The scene is a newly opened thick folded mulberry file cover with large handmade paper receipts and a smaller coral index tab; clipped diagonal corners and fine perforations make the stationery credible. Quiet dramatic close-up, at least one big angle spanning diagonal from lower left to top right. Large documentary still life surfaces with real paper fibers and wiry curling paper edges. The artwork will sit behind a web interface card in the middle; place the most striking exposed shapes and paper folds along the upper and right edges and give the central area a plain dark plum surface to act as contrast. Use a clean, deep matte editorial style, precise composition, no gradients, no shiny glass, no computer, no visible people, no text, no writing, no logo, no UI, no coins, no decorative props. Make it feel like a premium product manual photographed for a design studio, not a vector illustration.

</details>

<details>
<summary>Textured cover prompt</summary>

Create one 3:2 landscape photographic background for a premium editorial website, a dark tabletop still life made entirely from handmade stationery. Macro close-up of very fine blind embossed parallel creases, thumb-cut registration notches, and quiet paper fibres on a rich matte near-black mulberry binder. A single broad arc of tightly stacked dark plum carbon copy paper runs diagonally across only the far right side, with a narrow lit violet edge and one restrained warm peach edge in the far bottom-right. A little dark mulberry under-sheet enters from the far left edge. The whole left and central two thirds stay a quiet, almost uniform dark aubergine so paper-white website typography can be legible anywhere on that area. Top and bottom edges deep dark mulberry. Fine surface texture and tactile physical shadow. Off-axis soft gallery light rakes across the paper from far right; theatrical contrast, muted body, deep rich shadows, precise physical composition. No letters, text, logo, printed line art, circles, people, monitors, objects other than paper, purple light effects, gloss, or graphic UI. Render as real photographed paper, refined, quiet, intimate, still and richly detailed. Brand near-black #1b1024, mulberry #321d3d, subtle carbon violet #5938c9, one edge of melon #ffaa87.

</details>
