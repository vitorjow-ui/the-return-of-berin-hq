(() => {
  const slider = document.querySelector("[data-main-slider]");
  if (!slider) return;
  const slides = [...slider.querySelectorAll("[data-main-slide]")];
  const controls = slider.querySelector("[data-main-controls]");
  if (slides.length < 2 || !controls) return;
  const dots = [...controls.querySelectorAll("[data-main-index]")];
  const rotation = controls.querySelector("[data-main-rotation]");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const delay = 6000;
  const intervalAfterManual = 10000;
  let index = 0, timer, paused = reduced.matches, hoverAction = false, visible = true, touch;

  function show(next) {
    index = (next + slides.length) % slides.length;
    slides.forEach((slide, i) => {
      slide.toggleAttribute("data-active", i === index);
      slide.inert = i !== index;
    });
    dots.forEach((dot, i) => {
      if (i === index) dot.setAttribute("aria-current", "true");
      else dot.removeAttribute("aria-current");
    });
  }

  function canRotate() {
    return !paused && !hoverAction && visible && !document.hidden &&
      !slider.closest("[hidden]") && !document.querySelector("dialog[open]");
  }

  function schedule(ms = delay) {
    clearTimeout(timer);
    if (!canRotate()) return;
    timer = setTimeout(() => {
      if (canRotate()) show(index + 1);
      schedule();
    }, ms);
  }

  function setPaused(value) {
    paused = value;
    rotation.querySelector("[data-rotation-icon]").textContent = value ? "▶" : "Ⅱ";
    const label = value ? "Reproduzir rotação" : "Pausar rotação";
    rotation.setAttribute("aria-label", label);
    rotation.title = label;
    schedule();
  }

  function select(next) {
    show(next);
    schedule(intervalAfterManual);
  }

  dots.forEach((dot, i) => dot.addEventListener("click", () => select(i)));
  rotation.addEventListener("click", () => setPaused(!paused));
  document.addEventListener("visibilitychange", () => schedule());
  window.addEventListener("hashchange", () => requestAnimationFrame(() => schedule()));
  reduced.addEventListener("change", e => setPaused(e.matches));

  // Keep links still during intentional pointer/keyboard interaction, not when
  // the load positions the mouse over the artwork.
  slider.querySelectorAll(".main-slide-actions a").forEach(link => {
    link.addEventListener("pointerenter", e => {
      if (e.pointerType === "mouse") { hoverAction = true; schedule(); }
    });
    link.addEventListener("pointerleave", () => { hoverAction = false; schedule(); });
  });
  slider.addEventListener("pointerleave", () => { hoverAction = false; schedule(); });
  slider.addEventListener("focusin", e => {
    if (e.target !== rotation && e.target.matches(":focus-visible")) setPaused(true);
  });
  slider.addEventListener("keydown", e => {
    if (!dots.includes(e.target) || !["ArrowLeft","ArrowRight"].includes(e.key)) return;
    e.preventDefault();
    select(index + (e.key === "ArrowLeft" ? -1 : 1));
    dots[index].focus();
  });
  slider.addEventListener("pointerdown", e => {
    if (e.pointerType === "touch" && e.isPrimary && !e.target.closest("a,button")) {
      touch = {id:e.pointerId, x:e.clientX, y:e.clientY};
    }
  });
  slider.addEventListener("pointercancel", () => { touch = undefined; });
  slider.addEventListener("pointerup", e => {
    if (!touch || touch.id !== e.pointerId) return;
    const x = e.clientX - touch.x, y = e.clientY - touch.y;
    touch = undefined;
    if (Math.abs(x) > 48 && Math.abs(x) > 1.5 * Math.abs(y)) select(index + (x < 0 ? 1 : -1));
  });

  new MutationObserver(() => { hoverAction = false; schedule(); }).observe(slider.closest(".series-home"), {
    attributes:true, attributeFilter:["hidden"]
  });
  const dialogs = new MutationObserver(() => schedule());
  document.querySelectorAll("dialog").forEach(dialog => dialogs.observe(dialog, {
    attributes:true, attributeFilter:["open"]
  }));
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => { visible = entry.intersectionRatio >= 0.25; schedule(); }, {threshold:0.25}).observe(slider);
  }
  controls.hidden = false;
  setPaused(paused);
})();
