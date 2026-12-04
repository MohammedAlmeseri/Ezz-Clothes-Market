// =============================================================
// Draft 2 · قماش Drape
// Pauses the fabric (SVG SMIL) with the motion switch, eases the satin
// sheen toward the pointer, and throws a fabric swatch to the order list.
// =============================================================
(function () {
  const hero = document.querySelector(".hero-drape");
  const fabric = document.querySelector(".fabric");
  if (!hero || !fabric) return;

  // -----------------------------
  // Fabric folds follow the motion switch
  // -----------------------------
  const sync = () => (window.IZZ.motionOn() ? fabric.unpauseAnimations() : fabric.pauseAnimations());
  window.addEventListener("izz-motion", sync);
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", sync);
  sync();

  // -----------------------------
  // Sheen eases toward the pointer (lerp), drifts slowly when idle
  // -----------------------------
  let target = { x: 70, y: 30 };
  const pos = { ...target };
  let idle = 0;
  hero.addEventListener("pointermove", (e) => {
    const r = hero.getBoundingClientRect();
    target = { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 };
    idle = 0;
  });

  function frame(now) {
    if (window.IZZ.motionOn()) {
      idle += 1;
      if (idle > 180) target = { x: 50 + 30 * Math.sin(now / 4200), y: 40 + 20 * Math.cos(now / 5300) };
      pos.x += (target.x - pos.x) * 0.06;
      pos.y += (target.y - pos.y) * 0.06;
      hero.style.setProperty("--mx", `${pos.x}%`);
      hero.style.setProperty("--my", `${pos.y}%`);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // -----------------------------
  // "Add": a swatch in the chosen colour tumbles to the order list
  // -----------------------------
  const pill = document.querySelector(".cart-pill");
  window.IZZ_FLY = () => {
    const node = document.createElement("span");
    node.className = "fly-swatch";
    node.style.setProperty("--swatch", document.querySelector("[data-tag]")?.style.getPropertyValue("--tag-color") || "");
    return {
      node,
      land() {
        pill.classList.remove("squish");
        void pill.offsetWidth;
        pill.classList.add("squish");
      },
    };
  };
})();
