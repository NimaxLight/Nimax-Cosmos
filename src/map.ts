const map = document.querySelector<SVGSVGElement>("#map")!;
const space = map.querySelector<SVGGElement>("#space")!;
let stars = Array.from(map.querySelectorAll<SVGGElement>(".star"));
let lines = map.querySelectorAll("line");
const kind = document.querySelector<HTMLSelectElement>("#kind")!;
const narrow = matchMedia("(max-width:660px)");
let width = 1000,
  height = 550,
  x = 0,
  y = 0,
  zoom = 1;
function draw(animate = false) {
  space.classList.toggle("returning", animate);
  space.setAttribute("transform", `translate(${x} ${y}) scale(${zoom})`);
}
function scale(factor: number, cx = width / 2, cy = height / 2) {
  const next = Math.min(4, Math.max(0.5, zoom * factor));
  x = cx + ((x - cx) * next) / zoom;
  y = cy + ((y - cy) * next) / zoom;
  zoom = next;
  draw();
}
const pos = (s: SVGGElement) =>
  narrow.matches
    ? (s.dataset.mobile?.split(",").map(Number) ?? [
        Number(s.dataset.y),
        Number(s.dataset.x) * 0.85,
      ])
    : [Number(s.dataset.x), Number(s.dataset.y)];
function reset(animate = false) {
  width = narrow.matches ? 550 : 1000;
  height = narrow.matches ? 850 : 550;
  map.setAttribute("viewBox", `0 0 ${width} ${height}`);
  for (const star of stars)
    star.setAttribute("transform", "translate(" + pos(star).join(" ") + ")");
  for (const line of lines) {
    for (const [i, id] of [line.dataset.from, line.dataset.to].entries()) {
      const [a, b] = pos(stars.find((s) => s.dataset.id === id)!);
      line.setAttribute("x" + (i + 1), String(a));
      line.setAttribute("y" + (i + 1), String(b));
    }
  }
  zoom = 1;
  x = y = 0;
  draw(animate);
}
function select(id?: string) {
  map.closest(".atlas")!.classList.remove("arriving");
  const connected = new Set<string>();
  const shown = new Set(
    stars
      .filter((s) => !kind.value || kind.value === s.dataset.kind)
      .map((s) => s.dataset.id),
  );
  for (const line of lines) {
    const { from, to } = line.dataset;
    line.parentElement!.classList.toggle(
      "filtered",
      !shown.has(from) || !shown.has(to),
    );
    line.classList.toggle("reverse", to === id);
    const active = from === id || to === id;
    line.classList.toggle("active", active);
    if (active) connected.add((from === id ? to : from)!);
  }
  for (const s of stars) {
    const key = s.dataset.id!;
    s.classList.toggle("filtered", !shown.has(key));
    s.setAttribute("tabindex", shown.has(key) ? "0" : "-1");
    s.setAttribute("aria-hidden", String(!shown.has(key)));
    s.setAttribute("aria-pressed", String(key === id));
    s.classList.toggle("linked", connected.has(key));
    document.getElementById("info-" + key)!.hidden = key !== id;
  }
}
function bindStars() {
  for (const s of stars) {
    s.onkeydown = (e) => {
      if (["Enter", " "].includes(e.key)) {
        e.preventDefault();
        select(s.dataset.id);
      }
    };
    s.onfocus = () => {
      const [a, b] = pos(s);
      if (
        a * zoom + x < 75 ||
        a * zoom + x > width - 75 ||
        b * zoom + y < 50 ||
        b * zoom + y > height - 55
      ) {
        x = width / 2 - a * zoom;
        y = height / 2 - b * zoom;
        draw();
      }
    };
  }
}
bindStars();
kind.onchange = () => {
  reset(true);
  select(
    stars.find((s) => !kind.value || kind.value === s.dataset.kind)?.dataset.id,
  );
};
narrow.onchange = () => reset();
document.getElementById("plus")!.onclick = () => scale(1.25);
document.getElementById("minus")!.onclick = () => scale(0.8);
document.getElementById("reset")!.onclick = () => reset(true);
map.onkeydown = (e) => {
  switch (e.key) {
    case "+":
    case "=":
      scale(1.25);
      break;
    case "-":
      scale(0.8);
      break;
    case "ArrowLeft":
      x += 35;
      break;
    case "ArrowRight":
      x -= 35;
      break;
    case "ArrowUp":
      y += 35;
      break;
    case "ArrowDown":
      y -= 35;
      break;
    case "Home":
      reset(true);
      e.preventDefault();
      return;
    default:
      return;
  }
  e.preventDefault();
  draw();
};
const point = (e: MouseEvent) =>
  new DOMPoint(e.clientX, e.clientY).matrixTransform(
    map.getScreenCTM()!.inverse(),
  );
map.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    const p = point(e);
    scale(e.deltaY < 0 ? 1.12 : 1 / 1.12, p.x, p.y);
  },
  { passive: false },
);
let drag:
  | { id: number; start: DOMPoint; x: number; y: number; star?: string }
  | undefined;
map.onpointerdown = (e) => {
  if (!e.isPrimary) return;
  drag = {
    id: e.pointerId,
    start: point(e),
    x,
    y,
    star: (e.target as Element).closest<SVGGElement>(".star")?.dataset.id,
  };
  map.setPointerCapture(e.pointerId);
};
map.onpointermove = (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  const p = point(e),
    dx = p.x - drag.start.x,
    dy = p.y - drag.start.y;
  if (Math.hypot(dx, dy) > 6) {
    drag.star = undefined;
    x = drag.x + dx;
    y = drag.y + dy;
    draw();
  }
};
map.onpointerup = (e) => {
  if (drag?.id === e.pointerId && drag.star) select(drag.star);
};
map.onlostpointercapture = () => {
  drag = undefined;
};
reset();
select(
  stars.find((s) => !kind.value || kind.value === s.dataset.kind)?.dataset.id,
);
window.addEventListener("pageshow", () => {
  if (
    kind.value &&
    map.querySelector(".star[aria-pressed=true]")?.getAttribute("data-kind") !==
      kind.value
  )
    kind.dispatchEvent(new Event("change"));
});

// Only the current level changes. The sky, controls and article shell stay mounted.
const flight = map.querySelector<SVGGElement>("#flight")!;
const main = document.querySelector("main")!;
const atlas = document.querySelector<HTMLElement>(".atlas")!;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const motionEnabled = () =>
  !reduced.matches && document.documentElement.dataset.motion !== "off";
let currentPath = location.pathname;
let navigating = false;
const views = new Map<
  string,
  { x: number; y: number; zoom: number; kind: string; narrow: boolean }
>();

function focalTransform(inward: boolean) {
  const star = stars.find((s) => s.getAttribute("aria-pressed") === "true");
  const [a, b] = star ? pos(star) : [width / 2, height / 2];
  const cx = inward ? x + a * zoom : width / 2;
  const cy = inward ? y + b * zoom : height / 2;
  // Interpolate a single translation so the chosen star follows a straight path.
  const scale = inward ? 5 : 0.24;
  return `translate(${width / 2 - cx * scale}px, ${height / 2 - cy * scale}px) scale(${scale})`;
}

function animateLabels(
  departing: boolean,
  deeper: boolean,
  listChanged: boolean,
) {
  const labels = main.querySelectorAll<HTMLElement>(
    ".map-heading h1, .map-back:not([hidden]), .atlas aside > div:not([hidden]) h2" +
      (listChanged ? ", .map-list" : ""),
  );
  const direction = departing === deeper ? -1 : 1;
  return Array.from(labels, (label) => {
    const back = label.classList.contains("map-back");
    const rest = { opacity: 1, translate: "0px 0px" };
    const away = {
      opacity: 0,
      translate: back ? `${direction * 12}px 0px` : `0px ${direction * 8}px`,
    };
    return label.animate(departing ? [rest, away] : [away, rest], {
      delay: departing ? 260 : back ? 60 : 0,
      duration: departing ? 260 : 380,
      easing: departing ? "ease-in" : "cubic-bezier(.2,.72,.26,1)",
      fill: "both",
    });
  });
}

async function fly(departing: boolean, deeper: boolean, listChanged: boolean) {
  if (!motionEnabled()) return;
  const transform = focalTransform(departing === deeper);
  const frames = [
    { transform: "none", opacity: 1 },
    { opacity: 0.94, offset: 0.32 },
    { transform, opacity: 0 },
  ];
  if (departing) main.classList.add("exploring");
  flight.classList.toggle("departing", departing);
  const labels = animateLabels(departing, deeper, listChanged);
  const anim = flight.animate(frames, {
    duration: departing ? 520 : 630,
    direction: departing ? "normal" : "reverse",
    easing: "cubic-bezier(.44,0,.8,.55)",
    fill: "both",
  });
  await anim.finished;
  for (const label of labels) label.cancel();
  anim.cancel();
}

function swapLevel(doc: Document, deeper: boolean) {
  const next = doc.querySelector("#map")!;
  const previous = map.dataset.level || "";
  const before = map.getBoundingClientRect().top;
  const oldTitle = atlas
    .querySelector("div:not([hidden]) h2")
    ?.getBoundingClientRect().top;
  if (deeper)
    views.set(previous, {
      x,
      y,
      zoom,
      kind: kind.value,
      narrow: narrow.matches,
    });
  const level = next.getAttribute("data-level") || "";
  const saved = deeper ? undefined : views.get(level);
  document.title = doc.title;
  for (const selector of [
    'link[rel="canonical"]', 'meta[name="description"]', 'meta[property="og:url"]',
    'meta[property="og:title"]', 'meta[property="og:description"]',
    'meta[name="twitter:title"]', 'meta[name="twitter:description"]',
  ]) {
    const source = doc.head.querySelector(selector);
    if (source) document.head.querySelector(selector)?.replaceWith(source);
  }
  for (const selector of [
    ".map-heading h1",
    ".map-back",
    ".map-list",
    ".map-help",
    ".atlas aside",
    "#kind",
    "#space",
  ]) {
    const target = main.querySelector(selector)!;
    const source = doc.querySelector(selector)!;
    target.replaceChildren(...source.childNodes);
    if (target instanceof HTMLAnchorElement) {
      target.href = source.getAttribute("href")!;
      target.hidden = source.hasAttribute("hidden");
    }
  }
  map.dataset.level = level;
  map.classList.toggle("dense", next.classList.contains("dense"));
  stars = Array.from(map.querySelectorAll<SVGGElement>(".star"));
  lines = map.querySelectorAll("line");
  bindStars();
  reset();
  if (saved && saved.narrow === narrow.matches) {
    ({ x, y, zoom } = saved);
    draw();
  }
  const returning = stars.find((s) => s.dataset.id === previous);
  kind.value = saved?.kind === returning?.dataset.kind ? saved?.kind || "" : "";
  select(returning?.dataset.id ?? stars[0]?.dataset.id);
  atlas.classList.add("arriving");
  const newTitle = atlas.querySelector("div:not([hidden]) h2");
  if (newTitle && oldTitle !== undefined && motionEnabled()) {
    const shift =
      oldTitle -
      newTitle.getBoundingClientRect().top -
      (before - map.getBoundingClientRect().top);
    if (shift)
      newTitle.parentElement!.animate(
        [{ translate: "0 " + shift + "px" }, { translate: "0 0" }],
        { duration: 420, easing: "cubic-bezier(.2,.72,.26,1)" },
      );
  }
  const delta = before - map.getBoundingClientRect().top;
  if (delta && motionEnabled()) {
    atlas.animate([{ translate: "0 " + delta + "px" }, { translate: "0 0" }], {
      duration: 420,
      easing: "ease-out",
    });
  }
  map.focus({ preventScroll: true });
}

async function visitLevel(path: string, push: boolean) {
  if (navigating) return;
  navigating = true;
  main.setAttribute("aria-busy", "true");
  try {
    const response = await fetch(path);
    if (!response.ok) throw Error("Map unavailable");
    const doc = new DOMParser().parseFromString(
      await response.text(),
      "text/html",
    );
    const next = doc.querySelector("#map");
    if (!next) throw Error("Missing level");
    const deeper = stars.some(
      (s) => s.dataset.id === next.getAttribute("data-level"),
    );
    const bounds = map.getBoundingClientRect();
    if (
      bounds.top < -bounds.height * 0.2 ||
      bounds.bottom > innerHeight + bounds.height * 0.2
    )
      map.scrollIntoView({
        block: "center",
        behavior: motionEnabled() ? "smooth" : "instant",
      });
    const listChanged =
      main.querySelector(".map-list")?.textContent !==
      doc.querySelector(".map-list")?.textContent;
    await fly(true, deeper, listChanged);
    if (push && currentPath !== location.pathname) return;
    swapLevel(doc, deeper);
    if (push) history.pushState(null, "", path);
    currentPath = path;
    await fly(false, deeper, listChanged);
  } catch {
    // All levels are also standalone static pages.
    currentPath = location.pathname;
    location.assign(path);
  } finally {
    main.removeAttribute("aria-busy");
    navigating = false;
    flight.classList.remove("departing");
    if (location.pathname !== currentPath)
      void visitLevel(location.pathname, false);
  }
}

main.addEventListener("click", (event) => {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.shiftKey
  )
    return;
  const link = (event.target as Element).closest<HTMLAnchorElement>(
    "a[data-level-link]",
  );
  if (!link || link.origin !== location.origin) return;
  event.preventDefault();
  void visitLevel(link.pathname, true);
});
window.addEventListener("popstate", () => {
  if (location.pathname !== currentPath)
    void visitLevel(location.pathname, false);
});
