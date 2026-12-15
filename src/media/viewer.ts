const dialog = document.querySelector<HTMLDialogElement>("dialog.viewer")!;
const frame = dialog.querySelector<HTMLElement>(".frame")!;
const zoom = dialog.querySelector<HTMLButtonElement>("[data-zoom]")!;
const prev = dialog.querySelector<HTMLButtonElement>("[data-prev]")!;
const next = dialog.querySelector<HTMLButtonElement>("[data-next]")!;
const caption = dialog.querySelector<HTMLElement>(".viewer-caption")!;
const counter = dialog.querySelector<HTMLElement>(".viewer-index")!;
const groups = new Map<Element | null, HTMLImageElement[]>();
let slides: HTMLImageElement[] = [];
let index = 0;

function setZoom(enlarge: boolean, x = 0.5, y = 0.5) {
  dialog.classList.toggle("enlarged", enlarge);
  zoom.setAttribute("aria-label", enlarge ? "Уменьшить" : "Увеличить");
  frame.scrollTo(
    frame.scrollWidth * x - frame.clientWidth / 2,
    frame.scrollHeight * y - frame.clientHeight / 2,
  );
}

function show(step: number) {
  index = (index + step + slides.length) % slides.length;
  const source = slides[index];
  const image = new Image();
  image.src = source.currentSrc || source.src;
  image.alt = source.alt;
  image.draggable = false;
  frame.style.setProperty("--slide", step * 32 + "px");
  frame.replaceChildren(image);
  setZoom(false);
  caption.textContent =
    source.closest("figure")?.querySelector("figcaption")?.textContent ||
    source.alt;
  counter.hidden = prev.hidden = next.hidden = slides.length === 1;
  counter.textContent = index + 1 + " / " + slides.length;
}

for (const image of document.querySelectorAll<HTMLImageElement>(
  ".reader img",
)) {
  if (image.closest(".film, button")) continue;
  let link = image.closest("a");
  if (link && !link.closest(".media figure")) continue;
  if (!link) {
    link = document.createElement("a");
    link.href = image.currentSrc || image.src;
    const target = image.closest("picture") || image;
    target.replaceWith(link);
    link.append(target);
  }
  link.removeAttribute("target");
  link.title = "Открыть изображение";
  if (!image.alt) link.setAttribute("aria-label", "Открыть изображение");
  link.setAttribute("aria-haspopup", "dialog");
  link.dataset.viewImage = "";
  const key = image.closest(".gallery, .cover");
  const group = groups.get(key) ?? [];
  groups.set(key, group);
  const position = group.push(image) - 1;
  link.addEventListener("click", (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
      return;
    event.preventDefault();
    slides = group;
    index = position;
    show(0);
    dialog.showModal();
  });
}

prev.onclick = () => show(-1);
next.onclick = () => show(1);
zoom.onclick = () => setZoom(!dialog.classList.contains("enlarged"));
async function closeViewer() {
  if (dialog.classList.contains("closing")) return;
  dialog.classList.add("closing");
  const transitions = [...dialog.getAnimations(), ...frame.getAnimations()];
  await Promise.allSettled(transitions.map((animation) => animation.finished));
  dialog.close();
  dialog.classList.remove("closing");
}
dialog.addEventListener("cancel", (event) => {
  event.preventDefault();
  closeViewer();
});
dialog.addEventListener("click", (event) => {
  const target = event.target;
  if (
    target === dialog ||
    target === frame ||
    (target instanceof Element && target.closest("[data-close]"))
  ) {
    closeViewer();
  } else if (target instanceof HTMLImageElement) {
    setZoom(
      !dialog.classList.contains("enlarged"),
      event.offsetX / target.width,
      event.offsetY / target.height,
    );
  }
});
dialog.addEventListener("keydown", (event) => {
  if (
    slides.length < 2 ||
    event.altKey ||
    (event.target === frame && dialog.classList.contains("enlarged"))
  )
    return;
  if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
    event.preventDefault();
    show(event.key === "ArrowRight" ? 1 : -1);
  }
});

let start: PointerEvent | undefined;
let left = 0,
  top = 0;
frame.onpointerdown = (event) => {
  dialog.removeEventListener("click", suppressClick, true);
  start = event.isPrimary && event.button === 0 ? event : undefined;
  left = frame.scrollLeft;
  top = frame.scrollTop;
};
frame.onpointermove = (event) => {
  if (
    !start ||
    event.pointerType !== "mouse" ||
    !dialog.classList.contains("enlarged")
  )
    return;
  if (
    Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY) < 5
  )
    return;
  frame.setPointerCapture(event.pointerId);
  frame.scrollTo(
    left + start.clientX - event.clientX,
    top + start.clientY - event.clientY,
  );
};
frame.onpointercancel = () => {
  start = undefined;
};
frame.onpointerup = (event) => {
  if (!start || start.pointerId !== event.pointerId) return;
  const dx = event.clientX - start.clientX;
  const dy = event.clientY - start.clientY;
  start = undefined;
  if (
    slides.length > 1 &&
    !dialog.classList.contains("enlarged") &&
    Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.5)
  ) {
    show(dx > 0 ? -1 : 1);
  } else if (
    !frame.hasPointerCapture(event.pointerId) ||
    event.pointerType !== "mouse"
  ) {
    return;
  }
  // A drag may also synthesize a click on the frame.
  dialog.addEventListener("click", suppressClick, {
    capture: true,
    once: true,
  });
  setTimeout(() => dialog.removeEventListener("click", suppressClick, true), 0);
};
function suppressClick(event: MouseEvent) {
  event.stopPropagation();
}
export {};
