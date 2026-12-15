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
          animations: "disabled",
          path:
            "screens/" +
            (route.slice(0, -1).replace("/", "-") || "home") +
            "-" +
            width +
            colorScheme +
            ".jpg",
          quality: 90,
        });
        if (route === "works/optimum/") {
          const images = $(".media:not(.gallery) [data-view-image]");
          const first = images.first();
          await first.click();
          await $(".viewer[open]").waitFor();
          await page.keyboard.press("ArrowLeft");
          assert.equal(await $(".viewer img").getAttribute("src"), await images.last().evaluate(a => a.href));
          await $("[data-next]").click();
          assert.equal(await $(".viewer img").getAttribute("src"), await first.evaluate(a => a.href));
          await $("[data-zoom]").click();
          assert.ok(await $(".viewer.enlarged").isVisible());
          await page.keyboard.press("Escape");
          await $(".viewer[open]").waitFor({ state: "detached" });
          assert.ok(await first.evaluate(a => a === document.activeElement));
        }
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
      await page.waitForFunction(
        () =>
          document.querySelectorAll(".star:not(.filtered)").length === 3 &&
          getComputedStyle(document.querySelector(".star.filtered"))
            .visibility === "hidden",
      );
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
      await page.waitForFunction(
        () => !document.documentElement.classList.contains("changing"),
      );
      await page.reload();
      assert.notEqual(await $("html").getAttribute("data-theme"), colorScheme);
      await page.locator(".heading a").click();
      await page.waitForURL(root + "works/");
      await $("input").fill("Архивы");
      assert.equal(await $(".card:visible").count(), 1);
      await $("input").fill("");
      // Measure restoration after the catalog has finished entering and reflowing.
      await page.evaluate(() => Promise.all(document.getAnimations()
        .filter(a=>a.effect?.getTiming().iterations===1)
        .map(a=>a.finished.catch(()=>{}))))
      await page.evaluate(() => window.scrollTo(0, 420));
      const card = $(".card").nth(mobile ? 1 : 4);
      await card.scrollIntoViewIfNeeded();
      const top = await page.evaluate(() => scrollY);
      await card.click();
      await page.waitForURL(/works\/[\w-]+\/$/);
      await page.goBack();
      await page.waitForFunction((y) => Math.abs(window.scrollY - y) < 5, top);
      await page.goForward();
      await page.waitForURL(/works\/[\w-]+\/$/);
      await page.goBack();
      await $(".heading a").click();
      await page.waitForURL(root + "constellation/");
      await $("#plus").click();
      assert.match(await transform(), /scale\(1\.25\)/);
      await $("#motion").click();
      await page.reload();
      assert.equal(await $("html").getAttribute("data-motion"), "off");
      await $("#motion").click();
      await page.emulateMedia({ reducedMotion: "reduce" });
      await $("#reset").click();
      assert.equal(
        await page.evaluate(() => document.getAnimations().length),
        0,
      );
      await $("#theme").click();
      assert.equal(await $("html").getAttribute("data-theme"), colorScheme);
      await page.close();
      console.log(width, colorScheme, "OK");
    }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
