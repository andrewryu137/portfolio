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
  const bands = [...wipe.querySelectorAll("i")].filter((b) => getComputedStyle(b).display !== "none");

  // Stagger index for entrance animations
  pages.forEach((page) => {
    page.querySelectorAll("[data-anim]").forEach((el, i) => el.style.setProperty("--i", i));
  });

  let current = -1;
  let busy = false;

  const indexOf = (id) => ids.indexOf(id);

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
    const skew = "skewX(-12deg)";
    const ease = "cubic-bezier(.65,0,.35,1)";
    await Promise.all(
      bands.map((b, k) =>
        anim(b, [{ transform: `translateX(-120%) ${skew}` }, { transform: `translateX(0) ${skew}` }], {
          duration: 260, delay: k * 50, easing: ease,
        })
      )
    );
    setCurrent(i);
    await Promise.all(
      [...bands].reverse().map((b, k) =>
        anim(b, [{ transform: `translateX(0) ${skew}` }, { transform: `translateX(120%) ${skew}` }], {
          duration: 300, delay: 30 + k * 50, easing: ease,
        })
      )
    );
    bands.forEach((b) => b.getAnimations().forEach((a) => a.cancel()));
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

  pages.forEach((page) => (page.tabIndex = -1));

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
      setTimeout(() => pages[current].classList.add("is-current"), 120);
      setTimeout(() => intro.classList.remove("is-on", "is-leaving"), 480);
    };
    intro.addEventListener("click", leave);
    setTimeout(leave, 1300);
  }
})();
