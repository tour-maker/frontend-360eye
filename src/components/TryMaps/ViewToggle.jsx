import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

// Gallery | 360 Map switch: sits in the exact centre of the bar on both pages, so it never moves;
// only the green thumb slides across, then the other page opens.
const GridIco = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg>
);
const Pin = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" /></svg>
);
const SLIDE_MS = 380;

export default function ViewToggle({ active = "grid", className = "", full = false, onGrid, glass = false }) {
  const [pos, setPos] = useState(active);
  const navigate = useNavigate();
  const go = (to, path) => (e) => {
    e.preventDefault();
    if (pos !== active || to === active) return;
    setPos(to);
    if (to === "grid" && onGrid) { onGrid(); return; } // map page runs its own closing effect while the thumb slides
    setTimeout(() => navigate(path), SLIDE_MS);
  };
  const item = (on) =>
    `relative z-10 flex items-center justify-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-semibold whitespace-nowrap transition-colors duration-300 ${on ? "text-black" : "text-white hover:text-[#86BA3A]"}`;
  return (
    <div
      className={`relative ${full ? "grid w-full" : "inline-grid"} grid-cols-2 items-center rounded-full border p-1 ${glass ? "border-white/25 bg-black/60 backdrop-blur-md" : "border-gray-600 bg-gray-900"} ${className}`}
      role="tablist"
      aria-label="Choose view"
    >
      <span
        aria-hidden="true"
        className="absolute left-1 top-1 bottom-1 w-[calc(50%-4px)] rounded-full bg-[#86BA3A] shadow-[0_0_16px_rgba(134,186,58,.45)]"
        style={{ transform: `translateX(${pos === "map" ? "100%" : "0"})`, transition: `transform ${SLIDE_MS}ms cubic-bezier(.65,0,.35,1)` }}
      />
      <Link to="/gallery-showcase360" onClick={go("grid", "/gallery-showcase360")} className={item(pos === "grid")} role="tab" aria-selected={active === "grid"}><GridIco /> Gallery</Link>
      <Link to="/tour-map" onClick={go("map", "/tour-map")} className={item(pos === "map")} role="tab" aria-selected={active === "map"}><Pin /> 360 Map</Link>
    </div>
  );
}
