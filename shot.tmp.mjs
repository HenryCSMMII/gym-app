import { chromium } from "@playwright/test";
const [, , file, out] = process.argv;
const b = await chromium.launch();
const p = await b.newPage({
  viewport: { width: 760, height: 280 },
  deviceScaleFactor: 2,
});
await p.goto("file:///" + file);
await p.screenshot({ path: out });
await b.close();
