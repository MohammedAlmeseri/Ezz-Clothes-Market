// =============================================================
// Draft 4 · حبر Ink
// Builds the large background mark from the real logo paths, places the
// ink fill where the pointer enters a button, and pulls buttons toward
// the pointer (magnetic). Sends an ink drop to the order list on "add".
// =============================================================
(function () {
  const L = window.IZZ_LOGO;

  // -----------------------------
  // Background mark: the logo's Arabic word, stroke length measured for the draw
  // -----------------------------
  const svg = document.querySelector("[data-ink-mark]");
  if (svg && L) {
    svg.setAttribute("viewBox", L.mark.viewBox);
    svg.innerHTML = `<g transform="${L.mark.arabic}"><path d="${L.arabic}"></path></g>`;
    const path = svg.querySelector("path");
    path.style.setProperty("--len", String(Math.ceil(path.getTotalLength())));
  }

  // -----------------------------
  // Ink fill starts at the entry point; diameter covers the whole button
  // -----------------------------
  document.querySelectorAll(".btn-ink").forEach((btn) => {
    btn.addEventListener("pointerenter", (e) => {
      const r = btn.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      btn.style.setProperty("--x", `${x}px`);
      btn.style.setProperty("--y", `${y}px`);
      btn.style.setProperty("--d", `${Math.ceil(Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y)) * 2)}px`);
    });
  });

  // -----------------------------
  // Magnetic pull: within REACH px the button leans up to MAX px toward the pointer
  // -----------------------------
  const REACH = 90;
  const MAX = 10;
  const magnets = [...document.querySelectorAll(".magnetic")];
  if (matchMedia("(hover: hover)").matches) {
    document.addEventListener("pointermove", (e) => {
      for (const btn of magnets) {
        if (!window.IZZ.motionOn()) {
          btn.style.translate = "";
          continue;
        }
        const r = btn.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        const near = Math.abs(dx) < r.width / 2 + REACH && Math.abs(dy) < r.height / 2 + REACH;
        btn.style.translate = near
          ? `${Math.max(-MAX, Math.min(MAX, dx * 0.2))}px ${Math.max(-MAX, Math.min(MAX, dy * 0.3))}px`
          : "";
      }
    });
  }

  // -----------------------------
  // "Add": an ink drop flies to the order list and splashes there
  // -----------------------------
  const pill = document.querySelector(".cart-pill");
  window.IZZ_FLY = () => {
    const node = document.createElement("span");
    node.className = "fly-drop";
    return {
      node,
      land() {
        pill.classList.remove("splash");
        void pill.offsetWidth;
        pill.classList.add("splash");
      },
    };
  };
})();
