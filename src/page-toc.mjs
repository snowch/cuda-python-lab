// "On this page" section list for wide screens. CSS shows it only when the
// viewport has room for a margin column; narrow layouts are unchanged.
// Links scroll within the page instead of changing the hash, because the
// hash holds the route (#lesson/...).
const minimumSections = 3;
let observer = null;

const slugify = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "section";

export function unmountPageToc(main) {
  observer?.disconnect();
  observer = null;
  main.classList.remove("has-page-toc");
  main.querySelector(":scope > .page-toc")?.remove();
}

export function mountPageToc(main, { chapterHTML = "" } = {}) {
  unmountPageToc(main);
  const article = main.querySelector(":scope > article");
  if (!article) return;
  const headings = [...article.querySelectorAll("h2")].filter((h) =>
    !h.closest("details:not([open]), [hidden], nav, figure, svg, .lesson-resources") && h.textContent.trim());
  const showSections = headings.length >= minimumSections;
  if (!showSections && !chapterHTML) return;

  const aside = document.createElement("aside");
  aside.className = "page-toc";
  aside.setAttribute("aria-label", "Lesson navigation");
  main.prepend(aside);
  main.classList.add("has-page-toc");

  if (showSections) mountSections(aside, headings);
  if (chapterHTML) aside.insertAdjacentHTML("beforeend", chapterHTML);
}

function mountSections(aside, headings) {
  const used = new Set([...document.querySelectorAll("[id]")].map((e) => e.id));
  const entries = headings.map((heading) => {
    if (!heading.id) {
      let id = "section-" + slugify(heading.textContent.trim()), n = 2;
      while (used.has(id)) id = `section-${slugify(heading.textContent.trim())}-${n++}`;
      used.add(id);
      heading.id = id;
    }
    // Visible text only: some headings carry a subordinate status badge.
    const label = (heading.firstChild?.nodeType === Node.TEXT_NODE ? heading.firstChild.textContent : heading.textContent).trim();
    return { heading, label: label || heading.textContent.trim() };
  });

  const nav = document.createElement("nav");
  nav.className = "page-toc-sections";
  nav.setAttribute("aria-labelledby", "page-toc-sections-title");
  const title = document.createElement("p");
  title.className = "page-toc-title";
  title.id = "page-toc-sections-title";
  title.textContent = "On this page";
  const list = document.createElement("ol");
  const links = entries.map(({ heading, label }) => {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.href = location.hash || "#";
    link.textContent = label;
    link.addEventListener("click", (event) => {
      event.preventDefault();
      if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
      const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
      heading.scrollIntoView({ block: "start", behavior: smooth ? "smooth" : "auto" });
      heading.focus({ preventScroll: true });
      setCurrent(link);
    });
    item.append(link);
    list.append(item);
    return link;
  });
  nav.append(title, list);
  aside.append(nav);

  function setCurrent(current) {
    for (const link of links) {
      if (link === current) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
  }
  // The current section is the last heading above a line near the top of the viewport.
  const update = () => {
    const line = innerHeight * 0.25;
    let index = 0;
    entries.forEach(({ heading }, i) => { if (heading.getBoundingClientRect().top <= line) index = i; });
    setCurrent(links[index]);
  };
  observer = new IntersectionObserver(update, { rootMargin: "0px 0px -75% 0px" });
  for (const { heading } of entries) observer.observe(heading);
  update();
}
