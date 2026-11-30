import { useEffect, useState } from "react";

// Phone header title = the heading of the section you are looking at.
// Page headings carry data-mtitle; on phones they are hidden on the page (the header shows them instead),
// and as you scroll the header switches to the heading of the section now at the top.
const CSS = `@media (max-width:767px){[data-mtitle]{height:0!important;min-height:0!important;margin:0!important;padding:0!important;border:0!important;overflow:hidden!important;visibility:hidden!important}}`;

export default function useSectionTitle(pathname) {
  const [title, setTitle] = useState("");
  useEffect(() => {
    if (typeof document === "undefined") return undefined;
    if (!document.getElementById("mtitle-css")) {
      const st = document.createElement("style"); st.id = "mtitle-css"; st.textContent = CSS; document.head.appendChild(st);
    }
    let raf = 0, t = 0;
    const pick = () => {
      raf = 0;
      if (window.innerWidth >= 768) { setTitle(""); return; }
      const line = window.innerHeight * 0.092 + window.innerHeight * 0.3; // header + top third
      let best = "";
      document.querySelectorAll("[data-mtitle]").forEach((el) => {
        if (!el.getClientRects().length || el.closest("[role=dialog],[aria-modal=true]")) return; // not on screen / in a popup
        const r = el.getBoundingClientRect();
        if (r.top <= line && r.top > -100000) best = (el.getAttribute("data-mtitle") || el.textContent || "").trim();
      });
      if (!best) {
        // nothing passed yet: the first heading still near the top counts
        const first = Array.from(document.querySelectorAll("[data-mtitle]")).find((el) => el.getClientRects().length && !el.closest("[role=dialog],[aria-modal=true]"));
        if (first && first.getBoundingClientRect().top < window.innerHeight * 0.6) best = (first.getAttribute("data-mtitle") || first.textContent || "").trim();
      }
      setTitle(best);
    };
    const soon = () => { if (!raf) raf = requestAnimationFrame(pick); };
    const later = () => { clearTimeout(t); t = setTimeout(soon, 120); };
    document.addEventListener("scroll", soon, true); // inner scroll boxes too
    window.addEventListener("resize", soon);
    const mo = new MutationObserver(later);
    mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["data-mtitle"] });
    later();
    return () => { document.removeEventListener("scroll", soon, true); window.removeEventListener("resize", soon); mo.disconnect(); clearTimeout(t); if (raf) cancelAnimationFrame(raf); };
  }, [pathname]);
  return title;
}
