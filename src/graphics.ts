import { frameMonitor } from "./frameMonitor";

// Only sample active interaction. No animation loop on idle or hidden pages.
const root = document.documentElement;
const monitoring = () => !document.hidden &&
  root.dataset.graphicsMode === "auto" && root.dataset.graphics === "full";

// WebGL and the page compositor may use different devices. Treat a known
// software renderer as a hint only, without retaining its name.
function softwareHint() {
  try {
    const gl = document.createElement("canvas").getContext("webgl");
    if (!gl) return false;
    try {
      const info = gl.getExtension("WEBGL_debug_renderer_info");
      return !!info && /swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render/i
        .test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
    } finally {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
  } catch {
    return false;
  }
}

let hint: boolean | undefined;
let frame = 0, lastInput = 0, previous = 0;
let measure = frameMonitor();

function resetSamples() {
  cancelAnimationFrame(frame);
  frame = previous = 0;
  measure = frameMonitor();
}

function sample(now: number) {
  frame = 0;
  if (!monitoring()) return resetSamples();
  const delta = now - previous;
  if (previous && delta > 0 && delta < 1000) {
    const result = measure(delta, hint);
    if (result === "check" && hint === undefined) {
      hint = false;
      window.requestIdleCallback?.(() => {
        if (monitoring()) hint = softwareHint();
      }, { timeout: 500 });
    }
    if (result === "lite") {
      document.dispatchEvent(new Event("graphics-slow"));
      return resetSamples();
    }
  }
  if (now - lastInput > 220) {
    previous = 0;
    return;
  }
  previous = now;
  frame = requestAnimationFrame(sample);
}

function interact() {
  if (!monitoring() || performance.now() < 750 || root.classList.contains("changing")) return;
  const now = performance.now();
  if (now - lastInput > 15000) resetSamples();
  lastInput = now;
  if (!frame) frame = requestAnimationFrame(sample);
}

window.addEventListener("scroll", interact, { passive: true });
const map = document.querySelector<SVGSVGElement>("#map");
map?.addEventListener("wheel", interact, { passive: true });
map?.addEventListener("pointermove", e => { if (e.buttons) interact(); });
map?.addEventListener("keydown", interact);
document.querySelector("#graphics")?.addEventListener("change", resetSamples);
document.addEventListener("visibilitychange", resetSamples);
window.addEventListener("pagehide", resetSamples);
