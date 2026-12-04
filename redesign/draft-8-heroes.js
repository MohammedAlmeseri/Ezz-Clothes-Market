// =============================================================
// Draft 8 · opening-section options (switch with ?hero=a | b | c)
//   A  الأقسام   headline row + four category tiles
//   B  مجلة      magazine grid: headline panel, one big photo, two small
//   C  خط وصور   one big headline with product photos set into the words
// Runs before app.js so the chosen hero gets the normal reveal and cursor.
// Every photo, count and "from" price comes from the real catalogue.
// =============================================================
(function () {
  const D = window.IZZ;
  const choice = new URLSearchParams(location.search).get("hero") ?? "";

  // -----------------------------
  // Switcher in the prototype bar
  // -----------------------------
  const bar = document.querySelector(".draftbar");
  const sw = document.createElement("nav");
  sw.className = "hero-switch";
  sw.setAttribute("aria-label", "Opening section options");
  sw.innerHTML =
    "<span>Opening:</span>" +
    [["", "Deck"], ["a", "A · Categories"], ["b", "B · Magazine"], ["c", "C · Type"]]
      .map(([k, label]) => `<a href="${k ? `?hero=${k}` : "draft-8-calm.html"}"${choice === k ? ' aria-current="page"' : ""}>${label}</a>`)
      .join("");
  bar.after(sw);

  // -----------------------------
  // Category facts from the catalogue
  // -----------------------------
  const LABELS = { hoodie: "هوديز", sweatshirt: "سويت شيرت", tshirt: "تيشيرتات", pants: "بناطيل" };
  // The photo each category leads with (plain pieces read best at this size).
  const LEAD = {
    hoodie: "hoodie-embroidered-burgundy-oversize-plain.webp",
    sweatshirt: "sweat-croc-white-depth.webp",
    tshirt: "catalog-35.webp",
    pants: "pants-adjustable-gray.webp",
  };
  const pieces = (n) => (n === 1 ? "قطعة واحدة" : n === 2 ? "قطعتان" : `${n} قطع`);
  function info(key) {
    const list = window.IZZ_CATALOG.filter((p) => p.category === key);
    const prices = list.flatMap((p) => p.variants.filter((v) => !v.soon).map((v) => v.price));
    const other = list.map((p) => p.variants[0].front).find((f) => f !== LEAD[key]) ?? LEAD[key];
    return { key, label: LABELS[key], count: list.length, from: D.price(Math.min(...prices)), lead: D.img(LEAD[key]), other: D.img(other) };
  }

  const TITLE = "حضور هادئ،<br>طابع لا يُنسى";
  const LINE = "مطرّز، مش مطبوع. هوديز وتيشيرتات وبناطيل على ذوقك، بأسعار واضحة.";

  // -----------------------------
  // The three options
  // -----------------------------
  const build = {
    a() {
      const tiles = ["hoodie", "sweatshirt", "tshirt", "pants"].map(info);
      return `
      <section class="hero hero-cats">
        <div class="wrap">
          <div class="cats-top">
            <h1 class="ink-title">${TITLE}</h1>
            <div class="cats-side reveal">
              <p>${LINE}</p>
              <div class="actions">
                <a class="btn btn-primary btn-ink" href="#shop">تسوّق المجموعة</a>
                <a class="btn btn-ghost btn-ink" href="#spotlight">جرّب البطاقة</a>
              </div>
            </div>
          </div>
          <ul class="cat-tiles">
            ${tiles
              .map(
                (t) => `
              <li class="reveal">
                <button type="button" class="cat-tile" data-go-cat="${t.key}" aria-label="${t.label}، ${pieces(t.count)}، من ${t.from}">
                  <span class="cat-tile-photo"><img src="${t.lead}" alt=""><img class="alt" src="${t.other}" alt=""></span>
                  <span class="cat-tile-name">${t.label}</span>
                  <span class="cat-tile-meta">${pieces(t.count)} · من <bdi>${t.from}</bdi></span>
                </button>
              </li>`,
              )
              .join("")}
          </ul>
        </div>
      </section>`;
    },

    b() {
      const [big, s1, s2] = ["hoodie", "tshirt", "pants"].map(info);
      const tile = (t, cls) => `
        <button type="button" class="bento-tile ${cls}" data-go-cat="${t.key}" aria-label="${t.label}، من ${t.from}">
          <img src="${t.lead}" alt="">
          <span class="bento-cap"><b>${t.label}</b> من <bdi>${t.from}</bdi></span>
        </button>`;
      return `
      <section class="hero hero-bento">
        <div class="wrap bento" data-bento>
          <div class="bento-text">
            <h1 class="ink-title">${TITLE}</h1>
            <p>${LINE}</p>
            <div class="actions"><a class="btn btn-primary" href="#shop">تسوّق المجموعة</a></div>
          </div>
          ${tile(big, "big")}${tile(s1, "s1")}${tile(s2, "s2")}
        </div>
      </section>`;
    },

    c() {
      const [h, t, p] = ["hoodie", "tshirt", "pants"].map(info);
      const pill = (x) => `<button type="button" class="pill" data-go-cat="${x.key}" aria-label="${x.label}"><img src="${x.lead}" alt=""></button>`;
      return `
      <section class="hero hero-type">
        <div class="wrap">
          <h1 class="type-line ink-title"><span>حضور</span> ${pill(h)} <span>هادئ،</span><br><span>طابع</span> ${pill(t)} <span>لا</span> <span>يُنسى</span> ${pill(p)}</h1>
          <div class="type-foot reveal">
            <p>${LINE}</p>
            <div class="actions">
              <a class="btn btn-primary btn-ink" href="#shop">تسوّق المجموعة</a>
              <a class="btn btn-ghost btn-ink" href="#spotlight">جرّب البطاقة</a>
            </div>
          </div>
        </div>
      </section>`;
    },
  };

  if (build[choice]) {
    const holder = document.createElement("div");
    holder.innerHTML = build[choice]();
    document.querySelector(".hero-calm").replaceWith(holder.firstElementChild);
  }

  // -----------------------------
  // Category links: open the shop on that category
  // -----------------------------
  document.addEventListener("click", (e) => {
    const go = e.target.closest("[data-go-cat]");
    if (!go) return;
    document.querySelector(`[data-chip="${go.dataset.goCat}"]`)?.click();
    document.getElementById("shop").scrollIntoView();
  });

  // -----------------------------
  // B: photos drift a few pixels against the mouse (eased by CSS)
  // -----------------------------
  const bento = document.querySelector("[data-bento]");
  bento?.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || !window.IZZ.motionOn()) return;
    const r = bento.getBoundingClientRect();
    bento.style.setProperty("--px", ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
    bento.style.setProperty("--py", ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
  });
  bento?.addEventListener("pointerleave", () => {
    bento.style.setProperty("--px", "0");
    bento.style.setProperty("--py", "0");
  });
})();
