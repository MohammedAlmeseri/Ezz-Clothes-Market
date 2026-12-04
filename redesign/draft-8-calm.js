// =============================================================
// Draft 8 · هادئ Calm
//   * hero field: faint cross-stitches behind the hero that only react
//     near the mouse; nothing is redrawn while nothing changes
//   * hero deck: four pieces, a light tilt toward the mouse, no timer
//   * cursor: exact diamond + a brass ring that follows; grows on controls
//   * shop: the whole catalogue grouped by category, chips to filter,
//     colour dots on every card swap its photo and price
// =============================================================
(function () {
  const D = window.IZZ;
  const $ = (s, root = document) => root.querySelector(s);
  const fine = matchMedia("(hover: hover) and (pointer: fine)");

  // -----------------------------
  // One animation loop that sleeps when nothing is moving.
  // A task returns true while it still has easing left to do.
  // -----------------------------
  const tasks = new Set();
  let running = false;
  function wake(...more) {
    more.forEach((t) => tasks.add(t));
    if (!running) {
      running = true;
      requestAnimationFrame(loop);
    }
  }
  function loop() {
    for (const task of [...tasks]) if (!task()) tasks.delete(task);
    if (tasks.size) requestAnimationFrame(loop);
    else running = false;
  }
  const ease = (from, to, k) => from + (to - from) * k;

  // Mouse only: a finger's last touch must not leave anything "pulled".
  const mouse = { x: 0, y: 0, in: false };
  document.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    Object.assign(mouse, { x: e.clientX, y: e.clientY, in: true });
    if (window.IZZ.motionOn()) wake(stepField, stepDeck, stepCursor);
  });
  document.documentElement.addEventListener("mouseleave", () => {
    mouse.in = false;
    wake(stepField, stepDeck);
  });

  // -----------------------------
  // Hero field
  // -----------------------------
  const hero = $(".hero-calm"); // missing when an opening option (?hero=) replaced it
  const canvas = $("[data-field]");
  const ctx = canvas?.getContext("2d");
  const GAP = 40;
  const REACH = 110;
  const BRASS = [179, 156, 107];
  const WINE = [110, 31, 43];
  const spot = { x: 0, y: 0, k: 0 }; // k: how strongly the mouse pulls (eases 0..1)
  let size = { w: 0, h: 0 };

  function drawField() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size.w, size.h);
    ctx.lineWidth = 1.3;
    ctx.lineCap = "round";
    for (let y = GAP / 2; y < size.h; y += GAP) {
      for (let x = GAP / 2; x < size.w; x += GAP) {
        const d = Math.hypot(spot.x - x, spot.y - y);
        const pull = spot.k * Math.exp(-(d * d) / (2 * REACH * REACH));
        const arm = 2.4 + 3 * pull;
        const c = BRASS.map((v, i) => Math.round(v + (WINE[i] - v) * pull));
        ctx.strokeStyle = `rgba(${c[0]},${c[1]},${c[2]},${0.16 + 0.5 * pull})`;
        ctx.beginPath();
        ctx.moveTo(x - arm, y - arm);
        ctx.lineTo(x + arm, y + arm);
        ctx.moveTo(x + arm, y - arm);
        ctx.lineTo(x - arm, y + arm);
        ctx.stroke();
      }
    }
  }

  if (hero) {
    new ResizeObserver(([entry]) => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      size = { w: entry.contentRect.width, h: entry.contentRect.height };
      canvas.width = size.w * dpr;
      canvas.height = size.h * dpr;
      drawField();
    }).observe(hero);
  }

  function stepField() {
    if (!hero) return false;
    const r = hero.getBoundingClientRect();
    const inside = mouse.in && window.IZZ.motionOn() && mouse.y > r.top && mouse.y < r.bottom;
    const tx = mouse.x - r.left;
    const ty = mouse.y - r.top;
    spot.x = ease(spot.x, tx, 0.2);
    spot.y = ease(spot.y, ty, 0.2);
    spot.k = ease(spot.k, inside ? 1 : 0, 0.12);
    drawField();
    return Math.abs(spot.k - (inside ? 1 : 0)) > 0.01 || (inside && Math.hypot(tx - spot.x, ty - spot.y) > 0.5);
  }

  // -----------------------------
  // Hero deck: four pieces, front one opens the shop, others come forward
  // -----------------------------
  const deck = $("[data-deck]");
  const picks = [0, 1, 2, 3].map((i) => D.grid[i]);
  if (deck) deck.innerHTML = `<div class="deck-tilt">${picks
    .map(
      (p, k) => `
      <button type="button" class="deck-card" data-k="${k}">
        <img src="${D.img(p.front)}" alt="">
        <span class="deck-tag" aria-hidden="true"><b>${p.name}</b><bdi>${D.price(p.price)}</bdi></span>
      </button>`,
    )
    .join("")}</div>`;
  const tilt = deck && $(".deck-tilt", deck);
  const cards = deck ? [...deck.querySelectorAll(".deck-card")] : [];
  let order = [0, 1, 2, 3];

  function layDeck() {
    order.forEach((k, i) => {
      const p = picks[k];
      cards[k].style.setProperty("--i", String(i));
      cards[k].setAttribute("aria-label", i === 0 ? `${p.name}، افتح المتجر` : `اعرض ${p.name}`);
    });
  }
  if (deck) layDeck();

  deck?.addEventListener("click", (e) => {
    const card = e.target.closest(".deck-card");
    if (!card) return;
    const k = Number(card.dataset.k);
    if (order[0] === k) {
      $("#shop").scrollIntoView(); // follows the page's scroll-behavior, so reduced motion jumps
      return;
    }
    order = [k, ...order.filter((o) => o !== k)];
    layDeck();
  });

  const lean = { x: 0, y: 0 };
  function stepDeck() {
    if (!deck) return false;
    const r = deck.getBoundingClientRect();
    const h = hero.getBoundingClientRect();
    const near = mouse.in && window.IZZ.motionOn() && mouse.y > h.top && mouse.y < h.bottom;
    const nx = near ? Math.max(-1, Math.min(1, (mouse.x - (r.left + r.width / 2)) / r.width)) : 0;
    const ny = near ? Math.max(-1, Math.min(1, (mouse.y - (r.top + r.height / 2)) / r.height)) : 0;
    lean.x = ease(lean.x, nx, 0.08);
    lean.y = ease(lean.y, ny, 0.08);
    tilt.style.setProperty("--ry", `${(lean.x * 6).toFixed(2)}deg`);
    tilt.style.setProperty("--rx", `${(-lean.y * 4).toFixed(2)}deg`);
    return Math.abs(nx - lean.x) > 0.002 || Math.abs(ny - lean.y) > 0.002;
  }

  // -----------------------------
  // Cursor: shown only after the mouse first moves, and only with motion on
  // -----------------------------
  const cursor = document.createElement("div");
  cursor.className = "cursor";
  cursor.hidden = true;
  cursor.setAttribute("aria-hidden", "true");
  cursor.innerHTML = '<span class="cursor-ring"></span><span class="cursor-dot"></span>';
  document.body.append(cursor);
  const ring = $(".cursor-ring", cursor);
  const dot = $(".cursor-dot", cursor);
  const ringAt = { x: 0, y: 0 };

  function showCursor(on) {
    document.documentElement.classList.toggle("has-cursor", on);
    cursor.hidden = !on;
  }
  window.addEventListener("izz-motion", () => showCursor(mouse.in && fine.matches && window.IZZ.motionOn()));

  function stepCursor() {
    const on = mouse.in && fine.matches && window.IZZ.motionOn();
    if (cursor.hidden === on) {
      if (on) Object.assign(ringAt, { x: mouse.x, y: mouse.y }); // start under the mouse, not at 0,0
      showCursor(on);
    }
    if (!on) return false;
    ringAt.x = ease(ringAt.x, mouse.x, 0.22);
    ringAt.y = ease(ringAt.y, mouse.y, 0.22);
    dot.style.transform = `translate3d(${mouse.x}px, ${mouse.y}px, 0)`;
    ring.style.transform = `translate3d(${ringAt.x}px, ${ringAt.y}px, 0)`;
    return Math.hypot(mouse.x - ringAt.x, mouse.y - ringAt.y) > 0.3;
  }
  document.addEventListener("pointerover", (e) => {
    cursor.classList.toggle("is-link", !!e.target.closest("a, button, output"));
    cursor.classList.toggle("is-dark", !!e.target.closest(".night-band, .draftbar"));
  });
  document.addEventListener("pointerdown", () => cursor.classList.add("is-down"));
  document.addEventListener("pointerup", () => cursor.classList.remove("is-down"));
  document.documentElement.addEventListener("mouseleave", () => showCursor(false));

  // -----------------------------
  // Shop: every product, grouped by category
  // -----------------------------
  const CATEGORIES = [
    ["hoodie", "هوديز"],
    ["sweatshirt", "سويت شيرت"],
    ["tshirt", "تيشيرتات"],
    ["polo", "بولو"],
    ["pants", "بناطيل"],
    ["jacket", "جاكيت"],
  ];
  const OFFERS = { three_for_1000: "3 قطع بـ1000 ₺", four_for_1000: "4 قطع بـ1000 ₺" };
  const products = window.IZZ_CATALOG;
  const byCat = Object.fromEntries(CATEGORIES.map(([key]) => [key, products.filter((p) => p.category === key)]));
  const pieces = (n) => (n === 1 ? "قطعة واحدة" : n === 2 ? "قطعتان" : n <= 10 ? `${n} قطع` : `${n} قطعة`);
  const priceHtml = (v) => `<bdi>${D.price(v.price)}</bdi>${v.old ? `<s><bdi>${D.price(v.old)}</bdi></s>` : ""}`;
  function cardHtml(p, n) {
    const vi = Math.max(0, p.variants.findIndex((v) => !v.soon)); // first colour on sale, else the first

    const v = p.variants[vi];
    return `
      <li style="--n:${n}">
        <article class="card" data-slug="${p.slug}">
          <div class="card-photo">
            <span class="card-soon" data-soon ${v.soon ? "" : "hidden"}>قريبًا</span>
            <img class="front" src="${D.img(v.front)}" alt="${p.name}، ${v.color}" loading="lazy">
            <img class="back" src="${D.img(v.back)}" alt="" loading="lazy">
          </div>
          <div class="card-body">
            <p class="card-name">${p.name}</p>
            <p class="card-meta"><span class="card-price" data-price>${priceHtml(v)}</span><span data-colour>${v.color}</span></p>
            ${p.offer ? `<p class="card-offer">${OFFERS[p.offer]}</p>` : ""}
            <div class="card-colours" role="group" aria-label="ألوان ${p.name}">
              ${p.variants
                .map(
                  (c, i) =>
                    `<button type="button" data-v="${i}" style="background:${c.hex}" aria-label="${c.color}${c.soon ? "، قريبًا" : ""}" aria-pressed="${i === vi}"></button>`,
                )
                .join("")}
            </div>
          </div>
        </article>
      </li>`;
  }

  const shop = $("[data-shop]");
  shop.innerHTML = CATEGORIES.filter(([key]) => byCat[key].length)
    .map(
      ([key, label]) => `
      <section class="cat" data-cat="${key}" aria-labelledby="cat-${key}">
        <div class="cat-head"><h3 id="cat-${key}">${label}</h3><span>${pieces(byCat[key].length)}</span></div>
        <ul class="grid">${byCat[key].map(cardHtml).join("")}</ul>
      </section>`,
    )
    .join("");

  // Colour dots: swap the card's photos, price and colour name.
  shop.addEventListener("click", (e) => {
    const dotBtn = e.target.closest(".card-colours button");
    if (!dotBtn) return;
    const card = dotBtn.closest(".card");
    const p = products.find((x) => x.slug === card.dataset.slug);
    const v = p.variants[Number(dotBtn.dataset.v)];
    const front = $(".front", card);
    front.src = D.img(v.front);
    front.alt = `${p.name}، ${v.color}`;
    $(".back", card).src = D.img(v.back);
    $("[data-price]", card).innerHTML = priceHtml(v);
    $("[data-colour]", card).textContent = v.color;
    $("[data-soon]", card).hidden = !v.soon;
    card.querySelectorAll(".card-colours button").forEach((b) => b.setAttribute("aria-pressed", String(b === dotBtn)));
    front.classList.remove("swap");
    void front.offsetWidth;
    front.classList.add("swap");
  });

  // Chips: "all" shows every category block, a category shows only its block.
  const chips = $("[data-chips]");
  chips.innerHTML = [["all", "الكل", products.length], ...CATEGORIES.filter(([k]) => byCat[k].length).map(([k, l]) => [k, l, byCat[k].length])]
    .map(([key, label, n]) => `<button type="button" data-chip="${key}" aria-pressed="${key === "all"}">${label} <small>${n}</small></button>`)
    .join("");
  chips.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-chip]");
    if (!chip) return;
    const key = chip.dataset.chip;
    chips.querySelectorAll("[data-chip]").forEach((c) => c.setAttribute("aria-pressed", String(c === chip)));
    shop.querySelectorAll(".cat").forEach((cat) => {
      cat.hidden = key !== "all" && cat.dataset.cat !== key;
      cat.classList.remove("show");
      void cat.offsetWidth;
      if (!cat.hidden) cat.classList.add("show");
    });
  });
})();
