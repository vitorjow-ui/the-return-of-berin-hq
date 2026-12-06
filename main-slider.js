(() => {
  const slider = document.querySelector("[data-main-slider]");
  if (!slider) return;
  const slides = [...slider.querySelectorAll("[data-main-slide]")];
  const controls = slider.querySelector("[data-main-controls]");
  if (slides.length < 2 || !controls) return;
  const dots = [...controls.querySelectorAll("[data-main-index]")];
  const rotation = controls.querySelector("[data-main-rotation]");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let current = 0, timer, paused = reduced.matches, hovered = false, visible = true;
  const delay = 11000;

  function show(i) {
    current = (i + slides.length) % slides.length;
    slides.forEach((slide, j) => {
      slide.toggleAttribute("data-active", j === current);
      slide.inert = j !== current;
    });
    dots.forEach((dot, j) => {
      if (j === current) dot.setAttribute("aria-current", "true");
      else dot.removeAttribute("aria-current");
    });
  }

  function schedule() {
    clearTimeout(timer);
    if (paused || hovered || !visible || document.hidden || document.querySelector("dialog[open]") || slider.closest("[hidden]")) {
      if (!paused && !hovered && visible && !document.hidden && !slider.closest("[hidden]")) {
        timer = setTimeout(schedule, 1000);
      }
      return;
    }
    timer = setTimeout(() => {
      if (!document.querySelector("dialog[open]") && !slider.closest("[hidden]")) show(current + 1);
      schedule();
    }, delay);
  }

  function setPaused(value) {
    paused = value;
    rotation.textContent = paused ? "Reproduzir rotação" : "Pausar rotação";
    schedule();
  }

  dots.forEach(dot => dot.addEventListener("click", () => {
    setPaused(true);
    show(Number(dot.dataset.mainIndex));
  }));
  rotation.addEventListener("click", () => setPaused(!paused));
  slider.addEventListener("focusin", event => {
    if (event.target !== rotation) setPaused(true);
  });
  slider.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") { hovered = true; schedule(); } });
  slider.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") { hovered = false; schedule(); } });
  document.addEventListener("visibilitychange", schedule);
  window.addEventListener("hashchange", () => {
    requestAnimationFrame(schedule);
  });
  reduced.addEventListener("change", e => { if (e.matches) setPaused(true); });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); }).observe(slider);
  }
  controls.hidden = false;
  setPaused(paused);
})();
