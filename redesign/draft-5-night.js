// =============================================================
// Draft 5 · ليل Night window
// The spotlight eases toward the pointer; after a few idle seconds it
// sweeps the window by itself. Buttons glow where the pointer is, and a
// spark flies to the order list on "add".
// =============================================================
(function () {
  const hero = document.querySelector("[data-spotlight]");
  if (!hero) return;
  const lit = hero.querySelector(".window.lit");

  // -----------------------------
  // Spotlight: lerp toward the pointer, sweep a figure-of-eight when idle
  // -----------------------------
  let target = null;
  let lastMove = -Infinity;
  const pos = { x: 70, y: 45 };
  hero.addEventListener("pointermove", (e) => {
    const r = hero.getBoundingClientRect();
    target = { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 };
    lastMove = performance.now();
  });

  // data-idle="still" keeps the light where the pointer left it instead of sweeping.
  const sweeps = hero.dataset.idle !== "still";

  function frame(now) {
    if (window.IZZ.motionOn()) {
      const idle = now - lastMove > 2500 && sweeps;
      const sweep = { x: 50 + 34 * Math.sin(now / 2600), y: 48 + 18 * Math.sin(now / 1300) };
      const goal = idle || !target ? (sweeps ? sweep : pos) : target;
      pos.x += (goal.x - pos.x) * (idle ? 0.03 : 0.12);
      pos.y += (goal.y - pos.y) * (idle ? 0.03 : 0.12);
      lit.style.setProperty("--mx", `${pos.x}%`);
      lit.style.setProperty("--my", `${pos.y}%`);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // -----------------------------
  // Button glow follows the pointer inside the button
  // -----------------------------
  document.addEventListener("pointermove", (e) => {
    const btn = e.target.closest?.(".btn-light");
    if (!btn) return;
    const r = btn.getBoundingClientRect();
    btn.style.setProperty("--x", `${e.clientX - r.left}px`);
    btn.style.setProperty("--y", `${e.clientY - r.top}px`);
  });

  // -----------------------------
  // "Add": a spark flies to the order list and lights it up
  // -----------------------------
  const pill = document.querySelector(".cart-pill");
  window.IZZ_FLY = () => {
    const node = document.createElement("span");
    node.className = "spark";
    return {
      node,
      land() {
        pill.classList.remove("glow");
        void pill.offsetWidth;
        pill.classList.add("glow");
      },
    };
  };
})();
