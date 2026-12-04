// =============================================================
// Draft 3 · علّاقة Rail
// Each hanger (and the spotlight tag) is a damped pendulum: a soft breeze
// keeps it swaying, and the pointer passing across gives it a push.
// =============================================================
(function () {
  const hangers = [...document.querySelectorAll(".hangers li")];
  const tag = document.querySelector("[data-tag]");

  // -----------------------------
  // Pendulums: angle (deg), speed, and a phase so they never sway in step
  // -----------------------------
  const STIFF = 0.012; // pull back to rest
  const DAMP = 0.035; // air friction
  const items = [...hangers, ...(tag ? [tag] : [])].map((el, i) => ({
    el,
    angle: 0,
    speed: 0,
    phase: i * 1.7,
    breeze: el === tag ? 0.0025 : 0.012,
  }));

  // -----------------------------
  // The pointer brushes whatever it passes over, in the direction it moves
  // -----------------------------
  let lastX = null;
  document.addEventListener("pointermove", (e) => {
    const dx = lastX === null ? 0 : e.clientX - lastX;
    lastX = e.clientX;
    if (!window.IZZ.motionOn()) return;
    for (const item of items) {
      const r = item.el.getBoundingClientRect();
      const inside = e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom;
      if (inside) item.speed += Math.max(-1.2, Math.min(1.2, dx * (item.el === tag ? 0.02 : 0.06)));
    }
  });

  // Choosing a colour on the tag gives it a small swing of its own.
  tag?.addEventListener("click", (e) => {
    const item = items.find((it) => it.el === tag);
    if (e.target.closest(".swatches button") && item) item.speed += 0.6;
  });

  function frame(now) {
    if (window.IZZ.motionOn()) {
      for (const item of items) {
        const breeze = Math.sin(now / 1300 + item.phase) * item.breeze;
        item.speed += -STIFF * item.angle - DAMP * item.speed + breeze;
        item.angle = Math.max(-14, Math.min(14, item.angle + item.speed));
        item.el.style.transform = `rotate(${item.angle.toFixed(2)}deg)`;
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // -----------------------------
  // "Add": a mini tag flies to the order list, which swings when it lands
  // -----------------------------
  const pill = document.querySelector(".cart-pill");
  window.IZZ_FLY = () => {
    const node = document.createElement("span");
    node.className = "fly-tag";
    node.style.background = tag?.style.getPropertyValue("--tag-color") || "";
    return {
      node,
      land() {
        pill.classList.remove("swing");
        void pill.offsetWidth;
        pill.classList.add("swing");
      },
    };
  };
})();
