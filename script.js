// Chapter navigation with a slanted "page turn" wipe.
(() => {
  const pages = [...document.querySelectorAll(".page")];
  const ids = pages.map((p) => p.id);
  const numerals = ["✦", "I", "II", "III", "IV", "V"];
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const menu = document.getElementById("menu");
  const menuBtn = document.querySelector(".menu-btn");
  const menuLinks = [...menu.querySelectorAll(".menu__list a")];
  const prevBtn = document.querySelector(".pager__prev");
  const nextBtn = document.querySelector(".pager__next");
  const pagerNum = document.querySelector(".pager__num");
  const pagerTitle = document.querySelector(".pager__title");
  const nextLabel = document.querySelector(".pager__next-label");
  const wipe = document.querySelector(".wipe");
  const bands = [...wipe.querySelectorAll("i")];

  // Label shown on the wipe while the page turns
  const label = document.createElement("div");
  label.className = "wipe__label";
  label.innerHTML = "<span></span><strong></strong>";
  wipe.appendChild(label);

  // Stagger index for entrance animations
  pages.forEach((page) => {
    page.querySelectorAll("[data-anim]").forEach((el, i) => el.style.setProperty("--i", i));
  });

  let current = -1;
  let busy = false;

  const indexOf = (id) => ids.indexOf(id);
  const chapterName = (i) => (i === 0 ? "Prologue" : "Chapter " + numerals[i]);

  function setCurrent(i) {
    pages.forEach((p, j) => {
      const on = j === i;
      p.classList.toggle("is-current", on);
      p.setAttribute("aria-hidden", on ? "false" : "true");
      p.inert = !on;
    });
    pages[i].scrollTop = 0;
    menuLinks.forEach((a) => {
      const on = a.dataset.go === ids[i];
      a.classList.toggle("is-current", on);
      if (on) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    pagerNum.textContent = numerals[i];
    pagerTitle.textContent = pages[i].dataset.title;
    prevBtn.disabled = i === 0;
    nextBtn.disabled = i === pages.length - 1;
    nextLabel.textContent = i < pages.length - 1 ? pages[i + 1].dataset.title : "";
    document.title =
      i === 0 ? "Andrew Ryu — Computer Science @ UIUC" : `${pages[i].dataset.title} · Andrew Ryu`;
    current = i;
  }

  const anim = (el, frames, opts) => el.animate(frames, { fill: "forwards", ...opts }).finished;

  async function turnTo(i) {
    // bands sweep in from the left
    label.querySelector("span").textContent = chapterName(i);
    label.querySelector("strong").textContent = pages[i].dataset.title;
    await Promise.all(
      bands.map((b, k) =>
        anim(b, [{ transform: "translateX(-120%) skewX(-16deg)" }, { transform: "translateX(0) skewX(-16deg)" }], {
          duration: 520,
          delay: k * 70,
          easing: "cubic-bezier(.76,0,.24,1)",
        })
      )
    );
    setCurrent(i);
    await anim(label, [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], {
      duration: 260,
      easing: "ease-out",
    });
    await new Promise((r) => setTimeout(r, 260));
    anim(label, [{ opacity: 1 }, { opacity: 0 }], { duration: 200 });
    // and continue off to the right, revealing the new chapter
    await Promise.all(
      [...bands].reverse().map((b, k) =>
        anim(b, [{ transform: "translateX(0) skewX(-16deg)" }, { transform: "translateX(120%) skewX(-16deg)" }], {
          duration: 560,
          delay: 80 + k * 70,
          easing: "cubic-bezier(.76,0,.24,1)",
        })
      )
    );
    bands.forEach((b) => b.getAnimations().forEach((a) => a.cancel()));
    label.getAnimations().forEach((a) => a.cancel());
  }

  async function go(id, { push = true } = {}) {
    const i = indexOf(id);
    if (i < 0 || i === current || busy) return;
    busy = true;
    closeMenu();
    if (push) history.pushState({ id }, "", "#" + id);
    if (reduced || current < 0) setCurrent(i);
    else await turnTo(i);
    pages[i].focus({ preventScroll: true });
    busy = false;
  }

  // Links to chapters
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = (a.dataset.go || a.getAttribute("href").slice(1)) || "home";
    if (indexOf(id) < 0) return;
    e.preventDefault();
    go(id);
  });
  prevBtn.addEventListener("click", () => current > 0 && go(ids[current - 1]));
  nextBtn.addEventListener("click", () => current < ids.length - 1 && go(ids[current + 1]));
  window.addEventListener("popstate", () => go(location.hash.slice(1) || "home", { push: false }));

  // Keyboard: ← →
  document.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest("input, textarea, select")) return;
    if (e.key === "ArrowRight" && current < ids.length - 1) go(ids[current + 1]);
    if (e.key === "ArrowLeft" && current > 0) go(ids[current - 1]);
    if (e.key === "Escape") closeMenu();
  });

  // Scrolling past the end of a chapter turns the page
  let push = 0;
  let pushTimer;
  pages.forEach((page) => {
    page.tabIndex = -1;
    page.addEventListener(
      "wheel",
      (e) => {
        if (busy) return;
        const atBottom = page.scrollTop + page.clientHeight >= page.scrollHeight - 2;
        const atTop = page.scrollTop <= 0;
        if ((e.deltaY > 0 && atBottom) || (e.deltaY < 0 && atTop)) {
          push += e.deltaY;
          clearTimeout(pushTimer);
          pushTimer = setTimeout(() => (push = 0), 350);
          if (push > 420 && current < ids.length - 1) { push = 0; go(ids[current + 1]); }
          if (push < -420 && current > 0) { push = 0; go(ids[current - 1]); }
        } else {
          push = 0;
        }
      },
      { passive: true }
    );
  });

  // Horizontal swipe on touch screens
  let sx = 0, sy = 0, st = 0, skip = false;
  document.addEventListener("touchstart", (e) => {
    const t = e.touches[0];
    sx = t.clientX; sy = t.clientY; st = Date.now();
    skip = !!e.target.closest(".table-wrap, .menu");
  }, { passive: true });
  document.addEventListener("touchend", (e) => {
    if (skip || busy) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - sx, dy = t.clientY - sy;
    if (Date.now() - st < 600 && Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6) {
      if (dx < 0 && current < ids.length - 1) go(ids[current + 1]);
      if (dx > 0 && current > 0) go(ids[current - 1]);
    }
  }, { passive: true });

  // Mobile menu
  function closeMenu() {
    menu.classList.remove("is-open");
    menuBtn.setAttribute("aria-expanded", "false");
    menuBtn.setAttribute("aria-label", "Open menu");
  }
  menuBtn.addEventListener("click", () => {
    const open = !menu.classList.contains("is-open");
    menu.classList.toggle("is-open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  });

  // Start on the chapter in the URL
  const start = indexOf(location.hash.slice(1));
  setCurrent(start >= 0 ? start : 0);

  // Title card on the first visit of a session
  const intro = document.querySelector(".intro");
  let seen = false;
  try { seen = sessionStorage.getItem("ar-intro") === "1"; sessionStorage.setItem("ar-intro", "1"); } catch {}
  if (!reduced && !seen) {
    intro.classList.add("is-on");
    pages[current].classList.remove("is-current");
    const leave = () => {
      if (intro.classList.contains("is-leaving")) return;
      intro.classList.add("is-leaving");
      setTimeout(() => pages[current].classList.add("is-current"), 250);
      setTimeout(() => intro.classList.remove("is-on", "is-leaving"), 850);
    };
    intro.addEventListener("click", leave);
    setTimeout(leave, 1900);
  }
})();
