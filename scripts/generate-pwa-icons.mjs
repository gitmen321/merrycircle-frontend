import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const directory = new URL("../public/icons/", import.meta.url);
await mkdir(directory, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const [name, size] of [
    ["icon-192", 192],
    ["icon-512", 512],
    ["maskable-512", 512],
    ["apple-touch-icon", 180],
  ]) {
    const page = await browser.newPage({
      viewport: { width: size, height: size },
      deviceScaleFactor: 1,
    });
    await page.setContent(
      `<style>html,body{margin:0;width:100%;height:100%;overflow:hidden}svg{width:100%;height:100%;display:block}</style><svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><rect width="100" height="100" fill="#103e33"/><g transform="translate(22 22) scale(2)"><path d="M14 14C-3 17 5-3 14 14C11-3 31 5 14 14C31 11 23 31 14 14C17 31-3 23 14 14Z" fill="none" stroke="#ffe098" stroke-width="1.7" stroke-linejoin="round"/></g></svg>`,
    );
    await page.screenshot({
      path: fileURLToPath(new URL(`${name}.png`, directory)),
    });
    await page.close();
  }
} finally {
  await browser.close();
}
