import { chromium } from "playwright";

const BASE = "http://localhost:3000";

const ARTICLE = `Central bank holds rates steady amid cooling inflation.

Policymakers voted unanimously to keep the benchmark rate unchanged, citing
easing price pressures and a resilient labour market. Officials signalled that
future decisions would remain data dependent, extraordinarily so.

Analysts expect the first cut no earlier than the autumn.`;

const results = [];
const check = (name, pass, detail = "") => {
  results.push({ name, pass, detail });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? " — " + detail : ""}`);
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

const errors = [];
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
page.on("pageerror", (e) => errors.push(String(e)));

// 1. Library page
await page.goto(BASE, { waitUntil: "networkidle" });
check("library page loads", await page.getByRole("heading", { name: "fastread" }).isVisible());

// 2. Create article
await page.getByLabel("Title").fill("Rates hold steady");
await page.getByLabel("Source").fill("Reuters");
await page.getByLabel("Article text").fill(ARTICLE);
await page.getByRole("button", { name: /Add & read/i }).click();
await page.waitForURL(/\/read\//, { timeout: 15000 });
check("redirects to reader after submit", true, page.url());

// 3. Reader renders a word at the fixed point
const wordBox = page.locator("div.grid.grid-cols-\\[1fr_auto_1fr\\]");
await wordBox.waitFor();
const firstWord = (await wordBox.innerText()).replace(/\s+/g, "");
check("first word rendered", firstWord.length > 0, firstWord);
check("starts at word 1", (await page.getByText(/^1 \/ \d+ words$/).count()) === 1);

// 4. Pivot letter is red and horizontally fixed across words
const pivot = wordBox.locator("span.text-red-500");
const pivotColor = await pivot.evaluate((el) => getComputedStyle(el).color);
// Chrome reports the Tailwind red-500 oklch token as lab(); just assert it is a
// distinct warm colour rather than the default foreground.
const isRed =
  /^lab\(\s*[45][0-9.]*\s+[5-9][0-9.]/.test(pivotColor) ||
  /^rgb\(\s*2[0-9]{2},\s*\d{1,2},/.test(pivotColor);
check("pivot letter is red", isRed, pivotColor);
const pivotX1 = (await pivot.boundingBox()).x;

// 5. Playback advances words
await page.keyboard.press("Space");
await page.waitForTimeout(2500);
await page.keyboard.press("Space"); // pause
const counterText = await page.locator("text=/ \\d+ words/").first().innerText();
const idx = parseInt(counterText, 10);
check("playback advanced words", idx > 3, counterText);
const secondWord = (await wordBox.innerText()).replace(/\s+/g, "");
check("word changed", secondWord !== firstWord, `${firstWord} -> ${secondWord}`);

// 6. Fixed focal point: pivot x must not drift
const pivotX2 = (await pivot.boundingBox()).x;
check("pivot stays at fixed x", Math.abs(pivotX1 - pivotX2) < 1.5, `${pivotX1} vs ${pivotX2}`);

// 7. Speed keys
const wpmBefore = parseInt(await page.locator("text=/\\d+ wpm/").first().innerText(), 10);
await page.keyboard.press("ArrowUp");
const wpmAfter = parseInt(await page.locator("text=/\\d+ wpm/").first().innerText(), 10);
check("ArrowUp raises wpm", wpmAfter === wpmBefore + 25, `${wpmBefore} -> ${wpmAfter}`);

// 8. Arrow seek
await page.keyboard.press("ArrowRight");
const idxAfterSeek = parseInt(await page.locator("text=/ \\d+ words/").first().innerText(), 10);
check("ArrowRight steps forward", idxAfterSeek === idx + 1, `${idx} -> ${idxAfterSeek}`);

// 9. Chunk mode — words per flash
// The flash is three sibling spans (before / pivot / after), so innerText would
// wrap a newline around the pivot letter. textContent rejoins the real string.
const flashText = () =>
  page.locator('[data-testid="flash"]').evaluate((el) => el.textContent ?? "");
const wordsIn = async () =>
  (await flashText()).trim().split(/\s+/).filter(Boolean).length;
check("default is one word per flash", (await wordsIn()) === 1, await flashText());

const anchorBefore = parseInt(
  await page.locator("text=/ \\d+ words/").first().innerText(),
  10,
);
await page.getByRole("button", { name: "3 words per flash" }).click();
const chunkPivotX = (await pivot.boundingBox()).x;
check("chunk of 3 shows multiple words", (await wordsIn()) > 1, await flashText());
check(
  "pivot stays at fixed x in chunk mode",
  Math.abs(chunkPivotX - pivotX1) < 1.5,
  `${pivotX1} vs ${chunkPivotX}`,
);

// The pivot must sit near 35% into the chunk, not a couple of letters into the
// first word — otherwise the group hangs off to the right of the fixed column.
const pivotRatio = async () =>
  page.locator('[data-testid="flash"]').evaluate((el) => {
    const [before, , after] = [...el.children].map((c) => c.textContent ?? "");
    const total = before.length + 1 + after.length;
    return before.length / Math.max(total - 1, 1);
  });
const ratio3 = await pivotRatio();
check(
  "pivot is balanced within the chunk",
  ratio3 > 0.2 && ratio3 < 0.5,
  `${ratio3.toFixed(2)} of chunk width`,
);
check(
  "pivot is a letter, not a space or comma",
  /[\p{L}\p{N}]/u.test(
    await page.locator('[data-testid="flash"] span.text-red-500').innerText(),
  ),
);

// Re-anchoring: switching size must not throw us to a different part of the text.
const anchorAfter = parseInt(
  await page.locator("text=/ \\d+ words/").first().innerText(),
  10,
);
check(
  "chunk size change keeps position",
  Math.abs(anchorAfter - anchorBefore) <= 3,
  `${anchorBefore} -> ${anchorAfter}`,
);

// Keyboard shortcut for chunk size.
await page.keyboard.press("2");
check("number key sets chunk size", (await wordsIn()) <= 2, await flashText());
check(
  "chunk button reflects active size",
  (await page.getByRole("button", { name: "2 words per flash" }).getAttribute(
    "aria-pressed",
  )) === "true",
);

// A chunk must never straddle a sentence boundary.
await page.getByRole("button", { name: "4 words per flash" }).click();
const straddles = await page.evaluate(() => {
  const el = document.querySelector('[data-testid="flash"]');
  return el ? /[.!?]["')\]]?\s+\S/.test(el.textContent ?? "") : true;
});
check("chunk never straddles a sentence end", !straddles, await flashText());

// 10. Progress persists — reload and confirm resume
await page.getByRole("button", { name: "3 words per flash" }).click();
const readerUrl = page.url();
await page.waitForTimeout(3500); // let autosave fire
await page.goto(readerUrl, { waitUntil: "networkidle" });
const resumedIdx = parseInt(await page.locator("text=/ \\d+ words/").first().innerText(), 10);
const resumedWpm = parseInt(await page.locator("text=/\\d+ wpm/").first().innerText(), 10);
check("resumes saved word index", resumedIdx > 1, `resumed at ${resumedIdx}`);
check("resumes saved wpm", resumedWpm === wpmAfter, `${resumedWpm}`);
check(
  "resumes saved chunk size",
  (await page.getByRole("button", { name: "3 words per flash" }).getAttribute(
    "aria-pressed",
  )) === "true",
);

// 11. Library shows progress badge
await page.getByRole("link", { name: "Back to library" }).click();
await page.waitForURL(BASE + "/");
check("article listed in library", await page.getByText("Rates hold steady").isVisible());
check("source shown", await page.getByText("Reuters").isVisible());
const badge = await page.getByText(/^\d+%$/).first().innerText().catch(() => "");
check("progress badge shown", /%$/.test(badge), badge);

// 12. Delete
await page.getByRole("button", { name: "Delete article" }).first().click();
await page.waitForTimeout(1500);
check("delete removes article", (await page.getByText("Rates hold steady").count()) === 0);

check("no console/page errors", errors.length === 0, errors.slice(0, 3).join(" | "));

await browser.close();

const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
