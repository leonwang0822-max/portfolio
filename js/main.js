/* ============================================================
   LeonW personal site — app logic:
   Theme (Dark/Light), Clock, Reveal animations, smooth nav.
   Clean, fast, English only.
   ============================================================ */

import { createScene } from "./scene.js";

const storedMode = localStorage.getItem("leonw-mode");
const prefersLight = window.matchMedia("(prefers-color-scheme: light)").matches;
let dark = storedMode ? storedMode === "dark" : !prefersLight;

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const reducedMotionRef = { current: reducedMotion.matches };

const scroller = document.getElementById("page-content");
const shell = document.getElementById("site-shell");
const header = document.getElementById("site-header");
const clockEl = document.getElementById("clock-time");
const globeClock = document.querySelector(".globe-clock");
const modeToggle = document.getElementById("mode-toggle");
const modeLabel = modeToggle ? modeToggle.querySelector(".mode-label") : null;
const brandLink = document.getElementById("brand-link");

/* ------------------------------------------------------------------ */
/* Loader Dismissal                                                   */
/* ------------------------------------------------------------------ */

let isLoaderDismissed = false;

const hideLoader = () => {
  if (isLoaderDismissed) return;
  isLoaderDismissed = true;
  const loader = document.getElementById("site-loader");
  if (loader && !loader.classList.contains("is-hidden")) {
    loader.classList.add("is-hidden");
    setTimeout(() => {
      try { loader.remove(); } catch (e) {}
    }, 450);
  }
};

const fallbackTimer = setTimeout(hideLoader, 1500);

/* ------------------------------------------------------------------ */
/* Local Asset Caching (Service Worker)                               */
/* ------------------------------------------------------------------ */
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

/* ------------------------------------------------------------------ */
/* Scene Initialization                                               */
/* ------------------------------------------------------------------ */

const scene = createScene({
  mount: document.getElementById("scene-canvas"),
  scroller,
  getLocale: () => "en",
  getDark: () => dark,
  reducedMotionRef,
  onReady: () => {
    clearTimeout(fallbackTimer);
    setTimeout(hideLoader, 100);
  }
});

/* ------------------------------------------------------------------ */
/* Theme                                                               */
/* ------------------------------------------------------------------ */

const applyMode = () => {
  document.documentElement.dataset.mode = dark ? "dark" : "light";
  localStorage.setItem("leonw-mode", dark ? "dark" : "light");
  if (modeLabel) modeLabel.textContent = dark ? "Dark" : "Light";
  if (modeToggle) modeToggle.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
  if (scene && scene.setTheme) scene.setTheme();
};
applyMode();

if (modeToggle) {
  modeToggle.addEventListener("click", () => {
    dark = !dark;
    applyMode();
  });
}

/* ------------------------------------------------------------------ */
/* Time Clock — China (GMT+8) Asia/Shanghai                           */
/* ------------------------------------------------------------------ */

const fmtChina = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Shanghai"
});

const tickClock = () => {
  if (clockEl) clockEl.textContent = fmtChina.format(new Date());
};
tickClock();
setInterval(tickClock, 1000);

/* ------------------------------------------------------------------ */
/* Reveal animations                                                   */
/* ------------------------------------------------------------------ */

document.querySelectorAll(".home-hero [data-reveal]").forEach((el, i) => {
  el.style.setProperty("--reveal-delay", `${80 + i * 70}ms`);
});
document.querySelectorAll(".home-about [data-reveal]").forEach((el, i) => {
  el.setAttribute("data-spatial-reveal", "");
  el.style.setProperty("--spatial-delay", `${(i % 3) * 50}ms`);
  el.removeAttribute("data-reveal");
});

const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add("spatial-visible");
      revealObserver.unobserve(entry.target);
    }
  });
}, { root: scroller, threshold: 0.08 });
document.querySelectorAll("[data-spatial-reveal]").forEach((el) => revealObserver.observe(el));

requestAnimationFrame(() => {
  document.body.classList.add("is-loaded");
});

/* ------------------------------------------------------------------ */
/* Navigation & Scroll Handling                                        */
/* ------------------------------------------------------------------ */

// Brand link: smooth scroll to top instead of reloading page
if (brandLink) {
  brandLink.addEventListener("click", (e) => {
    e.preventDefault();
    scroller.scrollTo({ top: 0, behavior: reducedMotionRef.current ? "auto" : "smooth" });
  });
}

document.querySelectorAll("[data-scroll-to]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const target = scroller.querySelector(btn.dataset.scrollTo);
    if (target) target.scrollIntoView({ behavior: reducedMotionRef.current ? "auto" : "smooth", block: "start" });
  });
});

// Scroll state management
const transitionSection = scroller ? scroller.querySelector("[data-scene-transition]") : null;

const onScrollUpdate = () => {
  const H = window.innerHeight;
  const scroll = scroller.scrollTop;

  const transitionEnd = transitionSection ? transitionSection.offsetTop + transitionSection.offsetHeight : H;
  const inCaption = scroll > H * 0.45 && scroll < transitionEnd * 1.05;
  scroller.classList.toggle("is-scene-transition", inCaption);
};

let lastScroll = -1;
const pollScroll = () => {
  requestAnimationFrame(pollScroll);
  const s = scroller.scrollTop;
  if (s !== lastScroll) {
    lastScroll = s;
    onScrollUpdate();
  }
};
requestAnimationFrame(pollScroll);
window.addEventListener("resize", onScrollUpdate);
onScrollUpdate();
