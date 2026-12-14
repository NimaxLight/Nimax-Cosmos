const map = document.querySelector<SVGSVGElement>("#map")!;
const space = map.querySelector<SVGGElement>("#space")!;
const stars = Array.from(map.querySelectorAll<SVGGElement>(".star"));
const lines = map.querySelectorAll("line");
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
    ? [Number(s.dataset.y), Number(s.dataset.x) * 0.85]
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
