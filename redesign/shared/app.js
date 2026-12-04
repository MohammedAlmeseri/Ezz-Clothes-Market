// =============================================================
// Shared behaviour for the redesign drafts:
//   * renders the collection grid and the interactive hang tag
//   * ripple from the exact tap/click point on every .btn
//   * order-list peek + header count bump on "add"
//   * scroll reveal, and the motion pause switch (saved per browser)
// Drafts add their own background scripts on top.
// =============================================================
(function () {
  const D = window.IZZ;
  const $ = (sel, root = document) => root.querySelector(sel);

  // -----------------------------
  // Collection grid
  // -----------------------------
  const grid = $("[data-grid]");
  if (grid) {
    grid.innerHTML = D.grid
      .map(
        (p) => `
      <li class="reveal">
        <a class="card" href="#spotlight">
          <div class="card-photo">
            <img class="front" src="${D.img(p.front)}" alt="${p.name}، ${p.color}" loading="lazy">
            <img class="back" src="${D.img(p.back)}" alt="" loading="lazy">
          </div>
          <div class="card-body">
            <p class="card-name">${p.name}</p>
            <p class="card-meta">
              <span class="dots" aria-hidden="true">${p.hexes.map((h) => `<i style="background:${h}"></i>`).join("")}</span>
              <span class="card-price"><bdi>${D.price(p.price)}</bdi>${p.old ? `<s><bdi>${D.price(p.old)}</bdi></s>` : ""}</span>
            </p>
            ${p.offer ? `<p class="card-offer">${p.offer}</p>` : ""}
          </div>
        </a>
      </li>`,
      )
      .join("");
  }

  // -----------------------------
  // Hang tag: colour recolours the tag and swaps the photo; ‹ size › steps
  // -----------------------------
  const SIZES = ["S", "M", "L", "XL", "XXL"];
  const tag = $("[data-tag]");
  if (tag) {
    const product = D.tagProduct;
    let variant = product.variants[0];
    let size = "M";
    const inkFor = (hex) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
      const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
      return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b) > 0.36 ? "#231a1a" : "#f3eee6";
    };
    const available = () => SIZES.filter((s) => variant.sizes[s]);

    tag.innerHTML = `
      <span class="tag-hole" aria-hidden="true"></span>
      <span class="tag-logo">عز</span>
      <span class="tag-rule" aria-hidden="true"><span></span></span>
      <span class="tag-label">اللون: <b data-color></b></span>
      <div class="swatches" role="group" aria-label="اللون">
        ${product.variants.map((v, i) => `<button type="button" style="background:${v.hex}" aria-label="${v.color}" data-i="${i}"></button>`).join("")}
      </div>
      <span class="tag-label">المقاس</span>
      <div class="stepper" role="group" aria-label="المقاس">
        <button type="button" data-step="-1" aria-label="مقاس أصغر">›</button>
        <output class="size" aria-live="polite" data-size></output>
        <button type="button" data-step="1" aria-label="مقاس أكبر">‹</button>
      </div>
      <p class="sizes-row" aria-hidden="true" data-sizes></p>
      <p class="tag-price" data-price></p>`;

    const photo = $("[data-spot-photo]");

    function render(changed) {
      tag.style.setProperty("--tag-color", variant.hex);
      tag.style.setProperty("--tag-ink", inkFor(variant.hex));
      $("[data-color]", tag).textContent = variant.color;
      const sizeEl = $("[data-size]", tag);
      sizeEl.textContent = size ?? "نفدت";
      sizeEl.classList.remove("roll");
      void sizeEl.offsetWidth; // restart the roll animation
      sizeEl.classList.add("roll");
      $("[data-sizes]", tag).innerHTML = SIZES.map(
        (s) => `<span ${variant.sizes[s] ? "" : "data-out"} ${s === size ? "data-on" : ""}>${s}</span>`,
      ).join("");
      $("[data-price]", tag).innerHTML = `<bdi>${D.price(variant.price)}</bdi><s><bdi>${D.price(product.oldPrice)}</bdi></s>`;
      tag.querySelectorAll(".swatches button").forEach((b) => b.setAttribute("aria-pressed", String(product.variants[b.dataset.i] === variant)));
      if (photo) {
        photo.innerHTML = `<img src="${D.img(variant.images[0])}" alt="${product.name}، ${variant.color}"><img class="angle" src="${D.img(variant.images[1])}" alt="">`;
      }
      if (changed) {
        tag.classList.remove("flip");
        void tag.offsetWidth;
        tag.classList.add("flip");
      }
    }

    tag.addEventListener("click", (e) => {
      const swatch = e.target.closest(".swatches button");
      const step = e.target.closest("[data-step]");
      if (swatch) {
        variant = product.variants[swatch.dataset.i];
        if (!variant.sizes[size]) size = available()[0] ?? null;
        render(true);
      }
      if (step) {
        const list = available();
        const i = list.indexOf(size);
        // In Arabic "next" points left, so the step buttons follow reading order.
        size = list[(i + Number(step.dataset.step) + list.length) % list.length];
        render(false);
      }
    });
    render(false);
  }

  // -----------------------------
  // Ripple from the exact contact point
  // -----------------------------
  document.addEventListener("pointerdown", (e) => {
    const btn = e.target.closest(".btn");
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const dot = document.createElement("span");
    dot.className = "ripple";
    dot.style.left = `${e.clientX - rect.left}px`;
    dot.style.top = `${e.clientY - rect.top}px`;
    dot.style.setProperty("--s", String(Math.ceil((Math.hypot(rect.width, rect.height) * 2) / 16)));
    btn.append(dot);
    dot.addEventListener("animationend", () => dot.remove());
  });

  // -----------------------------
  // "Add to order list": count bump + peek card
  // -----------------------------
  const count = $("[data-count]");
  const peek = $("[data-peek]");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const motionOn = () => document.documentElement.dataset.motion !== "paused" && !reduced.matches;
  window.IZZ.motionOn = motionOn;
  let added = 0;

  function bump() {
    if (!count) return;
    count.textContent = String(added);
    count.classList.remove("bump");
    void count.offsetWidth;
    count.classList.add("bump");
  }

  // A draft may set window.IZZ_FLY = () => ({ node, land }) to send something
  // from the button to the order-list count along an arc before the count bumps.
  function flyToCart(button, flyer) {
    const a = button.getBoundingClientRect();
    const b = count.getBoundingClientRect();
    const [x0, y0, x1, y1] = [a.left + a.width / 2, a.top + a.height / 2, b.left + b.width / 2, b.top + b.height / 2];
    const lift = Math.min(160, Math.abs(y0 - y1) * 0.35 + 60);
    const frames = Array.from({ length: 13 }, (_, i) => {
      const t = i / 12;
      const x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t - lift * 4 * t * (1 - t);
      return { transform: `translate(${x}px, ${y}px)` };
    });
    const wrap = document.createElement("div");
    wrap.className = "flyer";
    wrap.append(flyer.node);
    document.body.append(wrap);
    wrap.animate(frames, { duration: 700, easing: "cubic-bezier(0.45, 0, 0.25, 1)" }).finished.then(() => {
      wrap.remove();
      bump();
      flyer.land?.();
    });
  }

  document.addEventListener("click", (e) => {
    const button = e.target.closest("[data-add]");
    if (!button) return;
    added += 1;
    const flyer = count && motionOn() ? window.IZZ_FLY?.() : null;
    if (flyer) flyToCart(button, flyer);
    else bump();
    if (peek) {
      const size = $("[data-size]")?.textContent ?? "";
      const colour = $("[data-color]")?.textContent ?? "";
      peek.innerHTML = `<img src="${$("[data-spot-photo] img")?.src ?? ""}" alt=""><span>أُضيفت إلى قائمة طلبك<br><b>${D.tagProduct.name}، ${colour}، ${size}</b></span>`;
      peek.classList.add("show");
      clearTimeout(peek.timer);
      peek.timer = setTimeout(() => peek.classList.remove("show"), 3200);
    }
  });

  // -----------------------------
  // Scroll reveal
  // -----------------------------
  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          io.unobserve(entry.target);
        }
      }),
    { threshold: 0.15 },
  );
  document.querySelectorAll(".reveal").forEach((el, i) => {
    el.style.transitionDelay = `${(i % 3) * 90}ms`;
    io.observe(el);
  });

  // -----------------------------
  // Motion pause switch (moving backgrounds can always be stopped)
  // -----------------------------
  const toggle = $("[data-motion-toggle]");
  const apply = (paused) => {
    document.documentElement.dataset.motion = paused ? "paused" : "on";
    if (toggle) toggle.textContent = paused ? "▶ شغّل الحركة" : "❚❚ أوقف الحركة";
    window.dispatchEvent(new CustomEvent("izz-motion", { detail: { paused } }));
  };
  apply(localStorage.getItem("izz-motion") === "paused");
  toggle?.addEventListener("click", () => {
    const paused = document.documentElement.dataset.motion !== "paused";
    localStorage.setItem("izz-motion", paused ? "paused" : "on");
    apply(paused);
  });
})();
