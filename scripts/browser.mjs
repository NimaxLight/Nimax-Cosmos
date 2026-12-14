import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { base } from "../address.mjs";
const root = new URL(base, process.env.PREVIEW_URL || "http://localhost:4322")
  .href;
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
});
const errors = [];
mkdirSync("screens", { recursive: true });
try {
  for (const width of [1440, 390])
    for (const colorScheme of ["dark", "light"]) {
      const mobile = width < 500;
      const page = await browser.newPage({
        viewport: { width, height: mobile ? 844 : 960 },
        colorScheme,
        hasTouch: mobile,
      });
      page.setDefaultTimeout(4500);
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      const $ = (s) => page.locator(s);
      for (const route of [
        "",
        "about/",
        "resume/",
        "works/optimum/",
        "works/",
        "constellation/",
      ]) {
        const res = await page.goto(root + route);
        assert.equal(res.status(), 200);
        await page.evaluate(() => document.fonts.ready);
        assert.equal(await $("html").getAttribute("data-theme"), colorScheme);
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          route + " overflow",
        );
        await page.screenshot({
          fullPage: true,
          path:
            "screens/" +
            (route.slice(0, -1).replace("/", "-") || "home") +
            "-" +
            width +
            colorScheme +
            ".jpg",
          quality: 90,
        });
        if (route === "works/") {
          await $("input").fill("Архивы");
          assert.equal(await $(".card:visible").count(), 1);
          await $("[name=categories]").selectOption("music");
          assert.ok(await $("#empty").isVisible());
          await $("#empty button").click();
          await $("[name=type]").selectOption("creative-work");
          assert.equal(await $(".card:visible").count(), 3);
          await $("[name=status]").selectOption("archived");
          assert.ok(await $("#empty").isVisible());
        }
      }
      const star = $("[data-id=lesson] .core");
      if (mobile) await star.tap({ force: true });
      else await star.click({ force: true });
      assert.ok(await $("#info-lesson").isVisible());
      await $("[data-id=translate]").press("Enter");
      assert.ok(await $("#info-translate").isVisible());
      await $("#kind").selectOption("creative-work");
      assert.equal(await $(".star:visible").count(), 3);
      const transform = () => $("#space").getAttribute("transform");
      const initial = await transform();
      await $("#plus").click();
      assert.notEqual(initial, await transform());
      await $("#reset").click();
      assert.equal(initial, await transform());
      await $("#map").press("ArrowDown");
      assert.notEqual(initial, await transform());
      await $("#reset").click();
      const box = await $("#map").boundingBox();
      await page.mouse.move(box.x + 40, box.y + 30);
      await page.mouse.down();
      await page.mouse.move(box.x + 80, box.y + 80, { steps: 5 });
      await page.mouse.up();
      assert.notEqual(initial, await transform());
      await $("#theme").click();
      await page.reload();
      assert.notEqual(await $("html").getAttribute("data-theme"), colorScheme);
      await page.close();
      console.log(width, colorScheme, "OK");
    }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
