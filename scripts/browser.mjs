import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { renderMedia } from "../src/media/markdown.ts";
import { base } from "../address.mjs";
const root = new URL(base, process.env.PREVIEW_URL || "http://localhost:4322")
  .href;
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
});
const errors = [];
// Check the rendered music map, including the mobile arrangement and actual font metrics.
function musicOverlaps() {
  const conflicts = [];
  const lines = [...document.querySelectorAll(".edge line:first-child")].map(line => ({
    name: line.dataset.from + " → " + line.dataset.to,
    segment: [0, line.getTotalLength()].map(distance =>
      line.getPointAtLength(distance).matrixTransform(line.getScreenCTM())),
  }));
  const labels = [...document.querySelectorAll(".star text")].map(text => ({
    name: text.closest(".star").dataset.id,
    box: text.getBoundingClientRect(),
  }));
  const side = (a,b,c) => (b.x-a.x)*(c.y-a.y) - (b.y-a.y)*(c.x-a.x);
  function crosses([a,b], [c,d]) {
    return side(a,b,c)*side(a,b,d)<0 && side(c,d,a)*side(c,d,b)<0;
  }
  for (const [i,line] of lines.entries()) {
    for (const other of lines.slice(i+1)) {
      if (crosses(line.segment, other.segment)) conflicts.push([line.name,other.name]);
    }
  }
  for (const [i,{name,box}] of labels.entries()) {
    const {left,right,top,bottom} = box;
    for (const other of labels.slice(i+1)) {
      const b = other.box;
      if (left<b.right && right>b.left && top<b.bottom && bottom>b.top)
        conflicts.push([name,other.name]);
    }
    const corners = [[left,top],[right,top],[right,bottom],[left,bottom]].map(([x,y])=>({x,y}));
    for (const line of lines) {
      if (corners.some((p,j)=>crosses(line.segment,[p,corners[(j+1)%4]])))
        conflicts.push([name,line.name]);
    }
  }
  return conflicts;
}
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
        if (m.type() === "error") errors.push(page.url()+" "+m.text());
      });
      // Let the browser reveal the new document before the next navigation.
      const waitForPage = async (url) => {
        await page.waitForURL(url);
        await page.evaluate(async () => {
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          await document.activeViewTransition?.finished;
        });
      };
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
        if (route === "") {
          assert.equal(await $("html.welcome").count(), 1);
          await page.waitForSelector("html:not(.welcome)");
          assert.equal(await $(".card img[loading=lazy]").count(), 0);
          await page.reload();
          assert.equal(await $("html.welcome").count(), 0);
          await page.evaluate(() => document.fonts.ready);
        }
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
        if (route === "about/") {
          const toc = $(".about-sidebar");
          await toc.locator('a[href="#ai"]').click();
          await page.waitForFunction(() => {
            const chapter = document.querySelector("#ai");
            return Math.abs(chapter.getBoundingClientRect().top -
              parseFloat(getComputedStyle(chapter).scrollMarginTop)) < 2;
          });
          const active = toc.locator('a[aria-current="location"]');
          assert.equal(await active.getAttribute("href"), "#ai");
          await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
          await toc.locator('a[href="#cosmos"][aria-current="location"]').waitFor();
        }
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
          assert.ok(await $("#empty button").evaluate(button =>
            button.scrollWidth <= button.clientWidth && button.scrollHeight <= button.clientHeight
          ), "Reset label must fit inside the button");
          await $("#empty button").click();
          assert.ok(await $("input").evaluate(input => input === document.activeElement));
          assert.equal(await $(".card:visible").count(), await $(".card").count());
          await $("[name=type]").selectOption("creative-work");
          const musicCount = await $(".card[data-type=creative-work]").count();
          assert.ok(musicCount >= 2);
          assert.equal(await $(".card:visible").count(), musicCount);
          await $("[name=sort]").selectOption("2");
          assert.equal(await $(".card:visible").count(), musicCount);
          const tracks = ["ghosts-of-the-past", "the-illusion-of-the-past", "time-to-forget", "backward-time"];
          for (const order of ["1", "2"]) {
            await $("[name=sort]").selectOption(order);
            const ids = await $(".card:visible").evaluateAll(cards =>
              cards.map(card => card.pathname.split("/").at(-2)));
            assert.deepEqual(ids.filter(id => tracks.includes(id)), tracks);
          }
          await $("[name=status]").selectOption("archived");
          assert.ok(await $("#empty").isVisible());
        }
      }
      assert.equal(await $("[data-id=lesson]").count(), 0);
      const star = $("[data-id=music-path] .core");
      if (mobile) await star.tap({ force: true });
      else await star.click({ force: true });
      const sky = await $("#map").elementHandle();
      const settled = async () => {
        await page.waitForSelector("main:not([aria-busy]) #map");
        assert.ok(await sky.evaluate(node => node === document.querySelector("#map")));
      };
      await $("#info-music-path .primary").click();
      await waitForPage(root+"constellation/music-path/");
      await settled();
      await page.evaluate(() => document.fonts.ready);
      assert.deepEqual(await page.evaluate(musicOverlaps), []);
      assert.ok((await $('link[rel="canonical"]').getAttribute("href")).endsWith("/constellation/music-path/"));
      await $(".map-back").click();
      await waitForPage(root+"constellation/");
      await settled();
      assert.ok(await $("#info-music-path").isVisible());
      await page.goBack();
      await waitForPage(root+"constellation/music-path/");
      await settled();
      await $("[data-id=lesson]").press("Enter");
      assert.ok(await $("#info-lesson").isVisible());
      await $(".map-list").click();
      await waitForPage(root+"works/music-path/");
      assert.ok(await $(".chronicle a[href$='/lesson/']").isVisible());
      const archive = await $(".chronicle a").evaluateAll(links =>
        links.map(a => a.pathname.split("/").at(-2)));
      for (const sequence of [
        ["lunas-future", "happy-birthday-wurdalak", "unsung"],
        ["through-time", "from-year-to-year", "time-has-passed", "ghosts-of-the-past",
          "the-illusion-of-the-past", "time-to-forget", "backward-time"],
      ]) {
        assert.deepEqual(archive.filter(id => sequence.includes(id)), sequence);
      }
      await page.goto(root+"constellation/");
      await $("[data-id=translate]").press("Enter");
      assert.ok(await $("#info-translate").isVisible());
      await $("#kind").selectOption("project");
      await page.waitForFunction(
        () =>
          document.querySelectorAll(".star:not(.filtered)").length === document.querySelectorAll(".star[data-kind=project]").length &&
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
      await page.locator(".map-list").click();
      await waitForPage(root + "works/");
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
      await waitForPage(/works\/[\w-]+\/$/);
      await page.goBack();
      await waitForPage(root+"works/");
      await page.waitForFunction((y) => Math.abs(window.scrollY - y) < 5, top);
      await page.goForward();
      await waitForPage(/works\/[\w-]+\/$/);
      await page.goBack();
      await waitForPage(root+"works/");
      await $(".heading a").click();
      await waitForPage(root + "constellation/");
      await $("#plus").click();
      assert.match(await transform(), /scale\(1\.25\)/);
      await $("#motion").click();
      await page.reload();
      assert.equal(await $("html").getAttribute("data-motion"), "off");
      assert.equal(await $("#graphics").inputValue(), "auto");
      await $("#graphics").selectOption("lite");
      await page.reload();
      assert.equal(await $("#graphics").inputValue(), "lite");
      assert.equal(await $("html").getAttribute("data-motion"), "off");
      await $("#motion").click();
      assert.equal(await $("html").getAttribute("data-motion"), "on");
      assert.equal(await $("html").getAttribute("data-graphics"), "lite");
      await $("#plus").click();
      assert.match(await transform(), /scale\(1\.25\)/);
      await $("#graphics").selectOption("full");
      await page.reload();
      assert.equal(await $("#graphics").inputValue(), "full");
      assert.equal(await $("html").getAttribute("data-graphics"), "full");
      await $("#graphics").selectOption("auto");
      assert.equal(await $("html").getAttribute("data-graphics-mode"), "auto");
      await page.emulateMedia({ reducedMotion: "reduce" });
      await $("#reset").click();
      assert.equal(
        await page.evaluate(() => document.getAnimations().length),
        0,
      );
      await $("#theme").click();
      assert.equal(await $("html").getAttribute("data-theme"), colorScheme);
      // Exercise a separate gallery without publishing a test article.
      const article = root + "works/optimum/";
      const gallery = renderMedia(
        "gallery:\n  - {src: optimum.svg, alt: A}\n  - {src: translate.svg, alt: B}",
      );
      await page.route(article, async route => {
        const response = await route.fetch();
        const body = (await response.text()).replace("</article>", gallery + "</article>");
        await route.fulfill({ response, body });
      });
      await page.goto(article);
      await $(".gallery a").first().click();
      await page.keyboard.press("ArrowRight");
      assert.equal(await $(".viewer img").getAttribute("alt"), "B");
      await page.keyboard.press("ArrowRight");
      assert.equal(await $(".viewer img").getAttribute("alt"), "A");
      await page.keyboard.press("Escape");
      await page.close();
      console.log(width, colorScheme, "OK");
    }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
