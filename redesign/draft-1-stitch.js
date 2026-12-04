// =============================================================
// Draft 1 · غرزة Stitch
// Sews the hero threads in one after another with a needle at the tip,
// then starts again; sends a spool of thread to the order list on "add".
// =============================================================
(function () {
  const svg = document.querySelector(".stitches");
  if (!svg) return;
  const NS = "http://www.w3.org/2000/svg";
  const threads = [...svg.querySelectorAll("path")];

  // -----------------------------
  // A solid mask per thread: growing the mask "sews" the dashed thread in
  // -----------------------------
  const defs = document.createElementNS(NS, "defs");
  svg.prepend(defs);
  const sewn = threads.map((path, i) => {
    const length = path.getTotalLength();
    const mask = document.createElementNS(NS, "mask");
    mask.id = `sew-${i}`;
    mask.setAttribute("maskUnits", "userSpaceOnUse");
    const solid = path.cloneNode();
    solid.removeAttribute("class");
    solid.setAttribute("style", `fill:none;stroke:#fff;stroke-width:8;stroke-dasharray:${length};stroke-dashoffset:${length};animation:none`);
    mask.append(solid);
    defs.append(mask);
    path.setAttribute("mask", `url(#sew-${i})`);
    return { path, solid, length };
  });

  const needle = document.createElementNS(NS, "circle");
  needle.setAttribute("r", "5");
  needle.setAttribute("class", "needle");
  svg.append(needle);

  // -----------------------------
  // Sewing loop: each thread takes SEW ms, all stay, then they unpick together
  // -----------------------------
  const SEW = 3200;
  const HOLD = 4000;
  const cycle = sewn.length * SEW + HOLD;
  let elapsed = 0;
  let last = performance.now();

  function frame(now) {
    const dt = now - last;
    last = now;
    if (window.IZZ.motionOn()) elapsed = (elapsed + dt) % cycle;
    const active = Math.floor(elapsed / SEW);
    sewn.forEach(({ path, solid, length }, i) => {
      let done = i < active ? 1 : i > active ? 0 : (elapsed % SEW) / SEW;
      if (!window.IZZ.motionOn() && elapsed === 0) done = 1; // paused from the start: show it finished
      solid.style.strokeDashoffset = String(length * (1 - done));
      if (i === active && done < 1) {
        const p = path.getPointAtLength(length * done);
        needle.setAttribute("cx", p.x);
        needle.setAttribute("cy", p.y);
      }
    });
    needle.style.opacity = active < sewn.length && window.IZZ.motionOn() ? "1" : "0";
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // -----------------------------
  // "Add": a spool of thread flies to the order list
  // -----------------------------
  window.IZZ_FLY = () => {
    const node = document.createElement("span");
    node.className = "spool";
    return { node };
  };
})();
