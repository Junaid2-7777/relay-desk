# Relay Desk public practice household

The public production deployment is available signed out. [Open the Vercel demo](https://relay-desk-demo.vercel.app/)

Build from the repository root with Node.js 24 or newer.

```sh
node hosted/build.mjs
```

The build uses the real practice server and fresh synthetic databases. It checks a refund against unrelated and matching posted credits, runs both branches of the revised bill decision, and checks an archived Olostep notice against distinct synthetic district receipts. A failed assertion stops the build. Only the fields the three examples need are written to the public JSON asset.

Deploy `hosted/dist` as a static site. Its Vercel configuration sets the framework to Other, skips install and build, and serves the files from the deployment directory. The upload contains the demo HTML, CSS, JavaScript, evidence JSON, Vercel configuration and two brand SVGs. The page has preset controls, public source links, and in-memory state cleared on reload. It requires zero environment variables.

To verify locally after building, run `node hosted/check.mjs`. Pass the production URL as its argument to exercise the deployed build. The browser test needs the repository’s development dependency and the bundled Chromium headless shell. Install them with `npm ci` and `npx playwright-core install --only-shell chromium`.
