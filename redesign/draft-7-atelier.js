// =============================================================
// Draft 7 · مشغل Atelier
//   * stitch field: a page-wide grid of cross-stitches; near the cursor
//     they grow, turn burgundy and lean toward it; a click or tap sends a
//     ring through them; when idle a slow wave passes
//   * hero deck: four pieces that tilt toward the cursor and are dealt
//     front-to-back on a timer; clicking one brings it forward
//   * custom cursor: exact diamond + lagging brass ring with states
// One requestAnimationFrame loop drives all three.
// =============================================================
(function () {
  const D = window.IZZ;
  const fine = matchMedia("(hover: hover) and (pointer: fine)");

  // -----------------------------
  // Shared pointer: exact position and a smoothed (lagging) one
  // -----------------------------
  const pointer = { x: innerWidth * 0.3, y: innerHeight * 0.4, active: false };
  const smooth = { ...pointer };
  const ripples = [];
  document.addEventListener("pointermove", (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.active = true;
  });
  document.addEventListener("pointerdown", (e) => {
    if (!window.IZZ.motionOn()) return;
    ripples.push({ x: e.clientX, y: e.clientY, born: performance.now() });
    if (ripples.length > 6) ripples.shift();
  });
  document.documentElement.addEventListener("pointerleave", () => (pointer.active = false));

  // -----------------------------
  // Stitch field
  // -----------------------------
  const canvas = document.querySelector("[data-field]");
  const ctx = canvas.getContext("2d");
  const GAP = 34; // px between stitches
  const REACH = 130; // px radius of the cursor's pull
  const BRASS = [179, 156, 107];
  const WINE = [110, 31, 43];
  let dpr = 1;

  let drawnAt = null; // scroll position of the last still frame
  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    drawnAt = null;
  }
  addEventListener("resize", resize);
  resize();

  function drawField(now, moving) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    ctx.lineWidth = 1.4;
    ctx.lineCap = "round";
    const shift = -(scrollY * 0.2) % GAP; // slow parallax against the page
    const live = ripples.filter((r) => now - r.born < 1400);
    for (let y = shift - GAP; y < innerHeight + GAP; y += GAP) {
      for (let x = GAP / 2; x < innerWidth; x += GAP) {
        const dx = smooth.x - x;
        const dy = smooth.y - y;
        const d = Math.hypot(dx, dy) || 1;
        let pull = moving && pointer.active ? Math.exp(-(d * d) / (2 * REACH * REACH)) : 0;
        for (const r of live) {
          const age = now - r.born;
          const ring = Math.hypot(r.x - x, r.y - y) - age * 0.55;
          pull += Math.exp(-(ring * ring) / (2 * 26 * 26)) * (1 - age / 1400);
        }
        pull = Math.min(1, pull);
        const wave = moving ? 0.5 + 0.5 * Math.sin(now / 1100 - (x * 0.6 + y) / 170) : 0.5;
        const size = 2.6 + 4.6 * pull + wave * 0.6;
        const angle = Math.PI / 4 + pull * Math.atan2(dy, dx) * 0.5;
        const px = x - (dx / d) * 9 * pull;
        const py = y - (dy / d) * 9 * pull;
        const c = BRASS.map((v, i) => Math.round(v + (WINE[i] - v) * pull));
        ctx.strokeStyle = `rgba(${c[0]},${c[1]},${c[2]},${0.2 + 0.1 * wave + 0.6 * pull})`;
        const ax = Math.cos(angle) * size;
        const ay = Math.sin(angle) * size;
        ctx.beginPath();
        ctx.moveTo(px - ax, py - ay);
        ctx.lineTo(px + ax, py + ay);
        ctx.moveTo(px + ay, py - ax);
        ctx.lineTo(px - ay, py + ax);
        ctx.stroke();
      }
    }
  }

  // -----------------------------
  // Hero deck
  // -----------------------------
  const deck = document.querySelector("[data-deck]");
  const picks = [0, 1, 2, 3].map((i) => D.grid[i]);
  deck.innerHTML = `<div class="deck-tilt">${picks
    .map(
      (p, k) => `
      <button type="button" class="deck-card" data-k="${k}" aria-label="${p.name}، ${p.color}، ${D.price(p.price)}">
        <img src="${D.img(p.front)}" alt="">
        <span class="deck-tag" aria-hidden="true"><b>${p.name}</b><bdi>${D.price(p.price)}</bdi></span>
      </button>`,
    )
    .join("")}</div>`;
  const tilt = deck.querySelector(".deck-tilt");
  const cards = [...deck.querySelectorAll(".deck-card")];
  let order = [0, 1, 2, 3];
  let holdUntil = 0;

  function layDeck() {
    order.forEach((k, i) => {
      cards[k].style.setProperty("--i", String(i));
      cards[k].dataset.cursor = i === 0 ? "تسوّق" : "قدّم";
    });
  }
  layDeck();

  deck.addEventListener("click", (e) => {
    const card = e.target.closest(".deck-card");
    if (!card) return;
    const k = Number(card.dataset.k);
    if (order[0] === k) {
      document.querySelector("#collection").scrollIntoView({ behavior: "smooth" });
      return;
    }
    order = [k, ...order.filter((o) => o !== k)];
    holdUntil = performance.now() + 8000; // let them look before dealing again
    layDeck();
  });

  setInterval(() => {
    if (!window.IZZ.motionOn() || performance.now() < holdUntil || deck.matches(":hover")) return;
    order.push(order.shift());
    layDeck();
  }, 3800);

  const tiltNow = { x: 0, y: 0 };
  function tiltDeck() {
    const r = deck.getBoundingClientRect();
    const nx = pointer.active ? Math.max(-1, Math.min(1, (pointer.x - (r.left + r.width / 2)) / (r.width * 0.9))) : 0;
    const ny = pointer.active ? Math.max(-1, Math.min(1, (pointer.y - (r.top + r.height / 2)) / (r.height * 0.9))) : 0;
    tiltNow.x += (nx - tiltNow.x) * 0.08;
    tiltNow.y += (ny - tiltNow.y) * 0.08;
    tilt.style.setProperty("--ry", `${(tiltNow.x * 12).toFixed(2)}deg`);
    tilt.style.setProperty("--rx", `${(-tiltNow.y * 9).toFixed(2)}deg`);
  }

  // -----------------------------
  // Custom cursor (mouse and trackpad only; touch keeps the system behaviour)
  // -----------------------------
  const cursor = document.createElement("div");
  cursor.className = "cursor is-hidden";
  cursor.setAttribute("aria-hidden", "true");
  cursor.innerHTML = '<span class="cursor-ring"><span class="cursor-label"></span></span><span class="cursor-dot"></span>';
  document.body.append(cursor);
  const ring = cursor.querySelector(".cursor-ring");
  const dot = cursor.querySelector(".cursor-dot");
  const label = cursor.querySelector(".cursor-label");

  // Grid cards take the shopper to the hang tag.
  document.querySelectorAll("[data-grid] .card").forEach((c) => (c.dataset.cursor = "اختر"));

  const cursorOn = () => fine.matches && window.IZZ.motionOn();
  function syncCursor() {
    document.documentElement.classList.toggle("has-cursor", cursorOn());
    cursor.hidden = !cursorOn();
  }
  window.addEventListener("izz-motion", syncCursor);
  syncCursor();

  document.addEventListener("pointerover", (e) => {
    const labelled = e.target.closest("[data-cursor]");
    const swatch = e.target.closest(".swatches button");
    const link = e.target.closest("a, button, output");
    cursor.classList.toggle("is-label", !!labelled);
    cursor.classList.toggle("is-link", !labelled && !!link);
    cursor.classList.toggle("is-dark", !!e.target.closest(".night-band, .draftbar"));
    label.textContent = labelled?.dataset.cursor ?? "";
    cursor.style.setProperty("--cc", swatch ? swatch.style.background : "");
  });
  document.addEventListener("pointerdown", () => cursor.classList.add("is-down"));
  document.addEventListener("pointerup", () => cursor.classList.remove("is-down"));
  document.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse") cursor.classList.remove("is-hidden");
  });
  document.documentElement.addEventListener("pointerleave", () => cursor.classList.add("is-hidden"));

  // -----------------------------
  // One loop for everything
  // -----------------------------
  function frame(now) {
    const moving = window.IZZ.motionOn();
    smooth.x += (pointer.x - smooth.x) * (moving ? 0.18 : 1);
    smooth.y += (pointer.y - smooth.y) * (moving ? 0.18 : 1);
    // Paused: draw a still field once, and again only when the page scrolls.
    if (moving || drawnAt !== scrollY) {
      drawField(now, moving);
      drawnAt = moving ? null : scrollY;
    }
    if (moving) tiltDeck();
    if (cursorOn()) {
      dot.style.transform = `translate3d(${pointer.x}px, ${pointer.y}px, 0)`;
      ring.style.transform = `translate3d(${smooth.x}px, ${smooth.y}px, 0)`;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
