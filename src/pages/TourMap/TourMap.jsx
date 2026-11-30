import { createPortal } from "react-dom";
import { useEffect, useMemo, useRef, useState } from "react";
import { FiSearch, FiX, FiMapPin, FiHome, FiFilter, FiLayers, FiCheck, FiPlus, FiMinus, FiMaximize } from "react-icons/fi";
import { IoMdArrowDropdown } from "react-icons/io";
import { getSiteSettings } from "../../services/siteSettingsPublic";
import ViewToggle from "../../components/TryMaps/ViewToggle";
import { useNavigate } from "react-router-dom";

// Try Maps: every Showcase360 tour on the map. Filter bar = the Showcase360 gallery bar.
// Pins show the project's own image; hover shows a preview, click opens the tour.
const API_URL = String(import.meta.env.VITE_BACKEND_URL || "").replace(/\/+$/, "");
const uniq = (a) => [...new Set(a.filter((v) => v != null && String(v).trim() !== ""))].sort((x, y) => String(x).localeCompare(String(y), undefined, { numeric: true }));
const inIndia = (p) => p.lat > 6 && p.lat < 37.5 && p.lng > 68 && p.lng < 98;
const absUrl = (u) => (!u ? "" : /^https?:\/\//i.test(u) ? u : `${API_URL}${u.startsWith("/") ? "" : "/"}${u}`);
const esc = (t) => String(t || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
// tours saved as https://360eye.in/gallery/... open on whichever site this is (staging stays on staging)
const tourHref = (u) => {
  try {
    const x = new URL(u, window.location.origin);
    return /(^|\.)360eye\.in$/i.test(x.hostname) && x.pathname.startsWith("/gallery/") ? x.pathname + x.search + x.hash : x.href;
  } catch (_e) { return u || "#"; }
};
// "Ongoing Project (3D Render)" -> "3D Render", "Ready Project (Photography)" -> "Photography"
// tiny server-made pin image (112px webp) instead of the full photo; falls back to the photo if it fails
const pinImg = (u, logo) => (u ? `${API_URL}/public/tour-map/pin?fit=${logo ? "contain" : "cover"}&u=${encodeURIComponent(u)}` : "");
const statusShort = (s) => { const m = String(s || "").match(/\(([^)]+)\)/); return m ? m[1] : String(s || ""); };
const STYLES = [
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
  { featureType: "road", elementType: "labels.icon", stylers: [{ visibility: "off" }] },
];
// every tour is its own pin (no "220" bubbles); pins shrink when zoomed out so they don't pile up
const pinSize = (z) => (z <= 9 ? 16 : z <= 10 ? 20 : z <= 11 ? 24 : z <= 12 ? 30 : z <= 13 ? 36 : 42);

// fast load: open the connections to Google early; pins + key come from the last visit while fresh data loads
if (typeof document !== "undefined" && !document.getElementById("tm-preconnect")) {
  ["https://maps.googleapis.com", "https://maps.gstatic.com"].forEach((h, i) => {
    const l = document.createElement("link"); l.rel = "preconnect"; l.href = h; l.crossOrigin = ""; if (!i) l.id = "tm-preconnect"; document.head.appendChild(l);
  });
}
const cache = {
  get: (k) => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (_e) { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_e) { /* storage full / blocked */ } },
};
let mapsPromise = null;
const loadScript = (src) => new Promise((res, rej) => { const el = document.createElement("script"); el.src = src; el.async = true; el.onload = res; el.onerror = rej; document.head.appendChild(el); });
const loadMaps = (key) => {
  if (window.google && window.google.maps) return Promise.resolve();
  if (!mapsPromise) mapsPromise = new Promise((res, rej) => { window.__tourMapReady = () => res(); loadScript(`https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly&callback=__tourMapReady`).catch(rej); });
  return mapsPromise;
};

// Satellite lock-on intro: grid + crosshair hunts, coordinates type in, then the map blooms open at the city
const FX = `
.lk{position:absolute;inset:0;z-index:15;pointer-events:none;contain:strict}
.lkbg{position:absolute;inset:0;background:#000;background-image:linear-gradient(rgba(134,186,58,.12) 1px,transparent 1px),linear-gradient(90deg,rgba(134,186,58,.12) 1px,transparent 1px);background-size:40px 40px}
.lk .ch{position:absolute;left:0;top:0;width:90px;height:90px;margin:-45px 0 0 -45px;will-change:transform,opacity}
.lk .rim{position:absolute;left:0;top:0;border-radius:50%;border:1.5px solid rgba(159,207,85,.9);box-shadow:0 0 24px 4px rgba(134,186,58,.35);will-change:transform,opacity;opacity:0}
.lk .tx{position:absolute;left:0;top:0;will-change:transform,opacity;font:600 12px/1.4 ui-monospace,Menlo,Consolas,monospace;color:#9fcf55;letter-spacing:.12em;white-space:nowrap;text-shadow:0 0 10px rgba(134,186,58,.6)}
`;
const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const CSS = `
.tmp{position:absolute;left:0;top:0;display:flex;flex-direction:column;align-items:center;cursor:pointer;text-decoration:none;-webkit-tap-highlight-color:transparent;contain:layout style}
.tmp .pw{display:flex;flex-direction:column;align-items:center;transform-origin:50% 100%;animation:tmrise .95s backwards;animation-delay:var(--d,0ms)}
/* pins grow up out of the ground: slow start, then a fast surge, then a tiny settle (like a fountain) */
@keyframes tmrise{
  0%{opacity:0;transform:scale(.25,0);animation-timing-function:cubic-bezier(.7,0,.95,.35)}
  72%{opacity:1;transform:scale(.92,1.14);animation-timing-function:cubic-bezier(.3,0,.4,1)}
  86%{transform:scale(1.05,.94)}
  100%{opacity:1;transform:none}}
.tmp .ph{position:relative;width:var(--pz,42px);height:var(--pz,42px);border-radius:50%;background:#fff;padding:2px;box-shadow:0 4px 12px -3px rgba(0,0,0,.6);transition:transform .15s ease;transform-origin:50% 100%}
.tmp .ph img{display:block;width:100%;height:100%;border-radius:50%;object-fit:cover;background:#0b0b0b url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='30' height='30'%3E%3Ctext x='15' y='18.5' font-family='Arial' font-size='9' font-weight='800' fill='%2386BA3A' text-anchor='middle'%3E360%3C/text%3E%3C/svg%3E") center/100% no-repeat}
.tmp.lg .ph img{object-fit:contain;background:#fff;padding:3px}
.tmp .tip{width:0;height:0;margin-top:-1px;border-left:6px solid transparent;border-right:6px solid transparent;border-top:8px solid #fff;filter:drop-shadow(0 2px 1px rgba(0,0,0,.3))}
.tmp:hover,.tmp.open{z-index:999999 !important}.tmp:hover .ph,.tmp.open .ph{transform:scale(1.12)}
.tmp.sel .ph{box-shadow:0 0 0 3px #86BA3A,0 6px 16px rgba(0,0,0,.6);transform:scale(1.15)}
/* one hover card for the whole map: image shown in full on top, details below */
.tmc{position:absolute;left:0;top:0;z-index:1000000;width:300px;border-radius:16px;overflow:hidden;background:#000;border:1px solid rgba(134,186,58,.35);color:#fff;text-decoration:none;
  font-family:Montserrat,system-ui,sans-serif;box-shadow:0 0 10px 5px rgba(128,187,15,.35),0 24px 50px -15px rgba(0,0,0,.9);opacity:0;visibility:hidden;transition:opacity .14s ease,visibility 0s .14s}
.tmc.on{opacity:1;visibility:visible;transition:opacity .14s ease}
.tmc .im{position:relative;background:#0b0b0b;min-height:120px;display:flex;align-items:center;justify-content:center}
.tmc .im img{display:block;width:100%;height:auto;max-height:260px;object-fit:contain}
.tmc .im:after{content:"";position:absolute;left:0;right:0;bottom:0;height:3px;background:#86BA3A}
.tmc .bd{padding:10px 13px 12px}
.tmc .k{display:block;font:700 10px/1.2 Montserrat,system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#86BA3A}
.tmc b{display:block;margin-top:3px;font-size:15px;font-weight:800;line-height:1.25}
.tmc .ch{display:flex;flex-wrap:wrap;gap:5px;margin-top:7px}
.tmc .ch span{font:600 10.5px/1 Montserrat,system-ui,sans-serif;padding:4px 8px;border-radius:99px;background:rgba(134,186,58,.14);color:#b5dd7a;white-space:nowrap}
@media (hover:none){.tmc{display:none}}
`;

// One overlay for all pins: a single draw pass per frame, off-screen pins are hidden, positions use
// translate3d (GPU), and only changed values are written - keeps zooming/panning smooth with 300 pins.
let LayerClass = null;
const pinLayer = (g) => {
  if (LayerClass) return LayerClass;
  if (!document.getElementById("tm-pin-css")) { const st = document.createElement("style"); st.id = "tm-pin-css"; st.textContent = CSS; document.head.appendChild(st); }
  LayerClass = class extends g.OverlayView {
    constructor(pins, touch, onPick) { super(); this.pins = pins; this.touch = touch; this.onPick = onPick; this.items = []; }
    onAdd() {
      const box = document.createElement("div");
      box.style.cssText = "position:absolute;left:0;top:0";
      const m0 = this.getMap(), c0 = m0 && m0.getCenter();
      // shared hover card (built once, filled on hover) - 300 hidden cards made zooming heavy
      const card = document.createElement("a");
      card.className = "tmc"; card.target = "_blank"; card.rel = "noopener noreferrer";
      card.addEventListener("mouseenter", () => clearTimeout(this.hideT));
      card.addEventListener("mouseleave", () => this.hideSoon());
      this.card = card; this.cur = null;
      this.items = this.pins.map((p) => {
        const logo = absUrl(p.logo), src = logo || p.thumbnail || "";
        const d = document.createElement("a");
        d.className = `tmp${logo ? " lg" : ""}`;
        d.href = tourHref(p.tourUrl);
        d.target = "_blank"; d.rel = "noopener noreferrer"; // tours open in a new tab, the map stays open
        d.setAttribute("aria-label", `Open 360° tour: ${p.name}`);
        d.style.zIndex = String(Math.round((90 - p.lat) * 1000));
        // pins nearest the centre rise first, the rest follow outwards
        if (c0) d.style.setProperty("--d", `${Math.min(900, Math.round(Math.hypot(p.lat - c0.lat(), p.lng - c0.lng()) * 3000))}ms`);
        d.innerHTML = `<span class="pw"><span class="ph">${src ? `<img src="${esc(pinImg(src, !!logo))}" alt="" decoding="async" width="56" height="56">` : ""}</span><span class="tip"></span></span>`;
        const im = d.querySelector("img");
        if (im) im.onerror = () => { im.onerror = null; im.src = src; };
        const it = { d, p, ll: new g.LatLng(p.lat, p.lng), x: null, y: null, vis: true };
        if (!this.touch) {
          d.addEventListener("mouseenter", () => this.show(it));
          d.addEventListener("mouseleave", () => this.hideSoon());
        }
        d.addEventListener("click", (e) => {
          e.stopPropagation();
          // phones have no hover: a tap shows the bottom card, which opens the tour
          if (this.touch) {
            e.preventDefault();
            document.querySelectorAll(".tmp.sel").forEach((x) => x.classList.remove("sel"));
            d.classList.add("sel");
            this.onPick(p);
          }
        });
        box.appendChild(d);
        return it;
      });
      box.appendChild(card);
      this.box = box;
      this.getPanes().overlayMouseTarget.appendChild(box);
    }
    show(it) {
      clearTimeout(this.hideT);
      const p = it.p, c = this.card;
      if (this.cur !== it) {
        this.cur = it;
        c.href = tourHref(p.tourUrl);
        c.innerHTML = `<div class="im">${p.thumbnail ? `<img src="${esc(p.thumbnail)}" alt="" decoding="async">` : ""}</div><div class="bd">
          ${p.propertyType ? `<span class="k">${esc(p.propertyType)}</span>` : ""}<b>${esc(p.name)}</b>
          <div class="ch">${[p.area ? `📍 ${p.area}` : "", statusShort(p.propertyStatus), "360° Tour"].filter(Boolean).map((t) => `<span>${esc(t)}</span>`).join("")}</div></div>`;
        const im = c.querySelector("img");
        if (im) im.onload = () => this.place();
      }
      this.place();
      c.classList.add("on");
    }
    hideSoon() { clearTimeout(this.hideT); this.hideT = setTimeout(() => { this.card && this.card.classList.remove("on"); this.cur = null; }, 140); }
    place() {
      const it = this.cur, m = this.getMap(), pr = this.getProjection();
      if (!it || !m || !pr || it.x == null) return;
      // above the pin when there is room, otherwise below; kept inside the map sideways
      const c = m.getCenter(), dc = pr.fromLatLngToDivPixel(c), cc = pr.fromLatLngToContainerPixel(c);
      const ox = dc.x - cc.x, oy = dc.y - cc.y, el = m.getDiv(), W = el.clientWidth;
      const ch = this.card.offsetHeight || 260, pinH = (parseFloat(getComputedStyle(it.d).getPropertyValue("--pz")) || 42) + 10;
      const sx = it.x - ox, sy = it.y - oy;
      const up = sy - pinH - ch - 8 > 70;
      const left = Math.max(8, Math.min(W - 308, sx - 150));
      const top = up ? sy - pinH - ch - 6 : sy + 6;
      this.card.style.transform = `translate(${Math.round(left + ox)}px,${Math.round(top + oy)}px)`;
    }
    draw() {
      const pr = this.getProjection(), m = this.getMap();
      if (!pr || !m || !this.box) return;
      const c = m.getCenter(), dc = pr.fromLatLngToDivPixel(c), cc = pr.fromLatLngToContainerPixel(c);
      const ox = dc.x - cc.x, oy = dc.y - cc.y, el = m.getDiv(), W = el.clientWidth, H = el.clientHeight;
      for (const it of this.items) {
        const pt = pr.fromLatLngToDivPixel(it.ll);
        const cx = pt.x - ox, cy = pt.y - oy;
        const vis = cx > -120 && cx < W + 120 && cy > -60 && cy < H + 160;
        if (vis !== it.vis) { it.d.style.display = vis ? "" : "none"; it.vis = vis; }
        if (!vis) continue;
        const x = Math.round(pt.x), y = Math.round(pt.y);
        if (x !== it.x || y !== it.y) { it.d.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`; it.x = x; it.y = y; }
      }
      if (this.cur && this.card.classList.contains("on")) this.place();
    }
    onRemove() { if (this.box) this.box.remove(); this.box = null; this.items = []; }
  };
  return LayerClass;
};

// Heat map: deck.gl HeatmapLayer on the Google map (Google's own HeatmapLayer was switched off in May 2026;
// deck.gl is the replacement Google recommends). Loaded only the first time someone presses Heat.
let deckReq = null;
const loadDeck = () => {
  if (window.deck && window.deck.GoogleMapsOverlay) return Promise.resolve(window.deck);
  if (!deckReq) {
    deckReq = new Promise((res, rej) => {
      const el = document.createElement("script");
      el.src = "https://cdn.jsdelivr.net/npm/deck.gl@9.1.14/dist.min.js";
      el.async = true;
      el.onload = () => (window.deck && window.deck.GoogleMapsOverlay ? res(window.deck) : rej(new Error("deck.gl did not load")));
      el.onerror = () => { deckReq = null; rej(new Error("deck.gl did not load")); };
      document.head.appendChild(el);
    });
  }
  return deckReq;
};
// Warm heat (soft yellow > orange > deep red).
const HEAT_COLORS = [[255,224,130],[255,202,95],[254,178,76],[253,141,60],[247,104,40],[236,72,32],[215,48,31],[179,0,0]];
// The heat is painted ON THE GROUND: every tour spreads 250 km, so zooming only enlarges the same hot areas - they do not
// shrink, move or change colour. Colours use one fixed scale for the whole map (not re-fitted to what is on screen),
// so a place keeps its colour at every zoom. Close in (zoom 8-9) the heat fades out and the pins take over.
const HEAT_KM = 250, HEAT_FADE_ZOOM = 8, HEAT_MAX_ZOOM = 9, HEAT_MIN_PX = 30;
const KDE0 = 1 / (1.77245385 * 0.166666); // deck.gl's kernel value at a pin's centre
const heatRadiusPx = (zoom, lat) => {
  const mPerPx = (156543.03392 * Math.cos((lat * Math.PI) / 180)) / Math.pow(2, zoom);
  return Math.max(HEAT_MIN_PX, (HEAT_KM * 1000) / mPerPx); // only far out (whole India) is it kept a little bigger, to stay visible
};
// fixed colour scale from the tours themselves: a lone tour = soft yellow, the busiest areas = deep red
const domainCache = new WeakMap();
const heatDomain = (pins) => {
  if (domainCache.has(pins)) return domainCache.get(pins);
  const ds = pins.map((a) => {
    let s = 0;
    for (const b of pins) {
      const dx = (a.lng - b.lng) * 111.32 * Math.cos((a.lat * Math.PI) / 180), dy = (a.lat - b.lat) * 110.57;
      const u = Math.hypot(dx, dy) / HEAT_KM;
      if (u < 1) s += Math.exp((-u * u) / 0.05555);
    }
    return s;
  }).sort((x, y) => x - y);
  const p90 = ds.length ? ds[Math.floor((ds.length - 1) * 0.9)] : 1;
  const d = [KDE0 * 0.12, KDE0 * Math.min(25, Math.max(4, p90 * 0.15))];
  domainCache.set(pins, d);
  return d;
};
// deck.gl's HeatmapLayer re-fits its colour scale to the screen (or rescales a given one by zoom); this keeps it fixed
let HeatLayer = null;
const heatClass = (deck) => {
  if (HeatLayer) return HeatLayer;
  HeatLayer = class extends deck.HeatmapLayer {
    _updateWeightmap() {
      super._updateWeightmap();
      const d = this.props.fixedDomain;
      if (d) this.state.colorDomain = d.map((x) => x * (this.state.weightsScale || 1));
    }
  };
  HeatLayer.layerName = "TourHeatLayer";
  return HeatLayer;
};
const heatLayerFor = (deck, pins, zoom, lat) => {
  const Cls = heatClass(deck);
  return new Cls({
    id: "tour-heat",
    data: pins,
    getPosition: (p) => [p.lng, p.lat],
    getWeight: 1,
    radiusPixels: heatRadiusPx(zoom, lat),
    fixedDomain: heatDomain(pins),
    intensity: 1,
    opacity: zoom >= HEAT_MAX_ZOOM ? 0 : zoom > HEAT_FADE_ZOOM ? 0.75 * (HEAT_MAX_ZOOM - zoom) : 0.75,
    visible: zoom < HEAT_MAX_ZOOM,
    colorRange: HEAT_COLORS,
    aggregation: "SUM",
    updateTriggers: { getPosition: pins.length },
  });
};

// same look as the Showcase360 gallery filter buttons, with a dropdown list
function FilterButton({ icon, label, value, options, onChange, open, setOpen, mobile }) {
  const ref = useRef(null);
  if (!options.length) return null;
  const active = Boolean(value);
  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen(open ? null : label)}
        className={`flex items-center rounded-xl border transition-all ${active ? "border-[#86BA3A] text-[#86BA3A] bg-black/70" : "border-white/25 text-white bg-black/60 hover:border-white"} backdrop-blur-md shadow-lg ${mobile ? "px-2.5 py-1.5 text-xs gap-1.5" : "px-2.5 py-1.5 text-[13px] gap-1.5 whitespace-nowrap"}`}
        aria-expanded={open}
      >
        <span className={`text-base ${mobile ? "" : "hidden min-[1800px]:inline"}`}>{icon}</span>
        <span className="max-w-[120px] truncate">{value || label}</span>
        <IoMdArrowDropdown className={`transition-transform ${open ? "rotate-180" : ""} ${mobile ? "" : "hidden min-[1600px]:block"}`} />
      </button>
      {open && !mobile && (
        <div className="absolute z-[60] mt-2 max-h-[55vh] w-60 overflow-y-auto rounded-xl border border-gray-700 bg-[#0d0d0d] p-1.5 shadow-2xl right-0">
          {["", ...options].map((o) => (
            <button key={o || "__all"} type="button" onClick={() => { onChange(o); setOpen(null); }}
              className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm ${o === value ? "bg-[#86BA3A]/15 text-[#86BA3A]" : "text-white hover:bg-white/10"}`}>
              <span className="truncate">{o || `All ${label}`}</span>
              {o === value && <FiCheck className="shrink-0" />}
            </button>
          ))}
        </div>
      )}
      {open && mobile && typeof document !== "undefined" && createPortal(
        <>
          <div className="fixed inset-0 z-[1500]" onClick={() => setOpen(null)} />
          <div data-tm-bar className="fixed z-[1501] max-h-[50vh] w-64 overflow-y-auto rounded-xl border border-gray-700 bg-[#0d0d0d] p-1.5 shadow-2xl"
            style={(() => { const r = ref.current ? ref.current.getBoundingClientRect() : { left: 12, bottom: 200 }; return { top: r.bottom + 8, left: Math.max(12, Math.min(window.innerWidth - 268, r.left)) }; })()}>
            {["", ...options].map((o) => (
              <button key={o || "__all"} type="button" onClick={() => { onChange(o); setOpen(null); }}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left text-sm ${o === value ? "bg-[#86BA3A]/15 text-[#86BA3A]" : "text-white hover:bg-white/10"}`}>
                <span className="truncate">{o || `All ${label}`}</span>
                {o === value && <FiCheck className="shrink-0" />}
              </button>
            ))}
          </div>
        </>, document.body)}
    </div>
  );
}

export default function TourMap() {
  const [pins, setPins] = useState([]);
  const [key, setKey] = useState(null);
  const [error, setError] = useState("");
  const [f, setF] = useState({ q: "", type: "", status: "", area: "", unit: "", tags: {} });
  const [openDd, setOpenDd] = useState(null);
  const [sat, setSat] = useState(true);
  const [heat, setHeat] = useState(true); // heat map on by default, under the pins
  const heatRef = useRef(true);
  const heatO = useRef(null);
  const [ready, setReady] = useState(0);
  const [sheet, setSheet] = useState(null);
  const [closing, setClosing] = useState(false);
  const navigate = useNavigate();
  const lk = useRef(null);
  const lkbg = useRef(null);
  const countRef = useRef(0);
  const lkRun = useRef(0);
  // plays the lock-on forwards (open) or backwards (close); search + filters stay on top the whole time
  const [pinsOn, setPinsOn] = useState(false); // pins are added after the intro, so the intro never stutters
  const pinsOnRef = useRef(false);
  const showPins = () => { if (!pinsOnRef.current) { pinsOnRef.current = true; setPinsOn(true); } };
  // satellite lock-on (open): crosshair + coordinates on a grid, then the map opens as a circle at the centre.
  // Only transform / opacity / clip-path change per frame, so it stays smooth on phones too.
  const lockOn = (ms, done) => {
    const root = lk.current, el = mapEl.current;
    if (!root || !el) { if (done) done(); return; }
    const ch = root.querySelector(".ch"), tx = root.querySelector(".tx");
    const W = root.clientWidth, H = root.clientHeight, cx = W / 2, cy = H * 0.55, RMAX = Math.hypot(W, H);
    const label = () => {
      const c = map.current && map.current.getCenter();
      const n = countRef.current;
      return `${(c ? c.lat() : 21.17).toFixed(2)}° N  ${(c ? c.lng() : 72.83).toFixed(2)}° E${n ? `  ·  ${n} TOURS` : ""}`;
    };
    const id = ++lkRun.current, t0 = performance.now();
    let lastLen = -1;
    root.style.display = "block";
    el.style.willChange = "clip-path, transform";
    const step = (now) => {
      if (id !== lkRun.current) return;
      const k = Math.min(1, (now - t0) / ms);
      const hunt = Math.min(1, k / 0.5), he = easeIO(hunt);
      const x = W * 0.15 + (cx - W * 0.15) * he + Math.sin(hunt * 9) * 40 * (1 - hunt);
      const y = H * 0.85 + (cy - H * 0.85) * he + Math.cos(hunt * 7) * 30 * (1 - hunt);
      const lock = Math.max(0, Math.min(1, (k - 0.5) / 0.12)), fade = 1 - Math.max(0, (k - 0.75) / 0.2);
      ch.style.transform = `translate3d(${x}px,${y}px,0) scale(${1 - lock * 0.45})`; ch.style.opacity = fade;
      tx.style.transform = `translate3d(${x + 40}px,${y + 30}px,0)`; tx.style.opacity = fade;
      const full = label(), len = Math.floor(Math.min(1, k / 0.6) * full.length), cur = k < 0.6 && Math.floor(k * 20) % 2;
      if (len * 2 + cur !== lastLen) { tx.textContent = full.slice(0, len) + (cur ? "▍" : ""); lastLen = len * 2 + cur; }
      const op = easeIO(Math.max(0, (k - 0.62) / 0.38));
      el.style.clipPath = `circle(${(op * RMAX).toFixed(1)}px at ${cx}px ${cy}px)`;
      el.style.transformOrigin = `${cx}px ${cy}px`; el.style.transform = `scale(${(1.15 - 0.15 * op).toFixed(4)})`;
      if (k < 1) requestAnimationFrame(step);
      else {
        root.style.display = "none"; el.style.clipPath = ""; el.style.transform = ""; el.style.willChange = "";
        if (lkbg.current) lkbg.current.style.display = "none";
        if (done) done();
      }
    };
    el.style.clipPath = `circle(0px at ${cx}px ${cy}px)`;
    requestAnimationFrame(step);
  };
  // closing: the map folds into a circle with a thin lime rim (clip-path + transforms only)
  const irisClose = (ms, done) => {
    const root = lk.current, el = mapEl.current;
    if (!root || !el) { done(); return; }
    lkRun.current += 1;
    const ch = root.querySelector(".ch"), tx = root.querySelector(".tx"), rim = root.querySelector(".rim");
    ch.style.opacity = 0; tx.style.opacity = 0; root.style.display = "block";
    if (lkbg.current) lkbg.current.style.display = "block";
    const W = root.clientWidth, H = root.clientHeight, cx = W / 2, cy = H / 2, R0 = Math.hypot(W, H) * 0.6, t0 = performance.now();
    rim.style.width = rim.style.height = `${R0 * 2}px`; rim.style.opacity = 1;
    el.style.willChange = "clip-path, transform";
    const step = (now) => {
      const k = Math.min(1, (now - t0) / ms), e = easeIO(k), R = Math.max(0, R0 * (1 - e));
      el.style.clipPath = `circle(${R.toFixed(1)}px at ${cx}px ${cy}px)`;
      el.style.transformOrigin = `${cx}px ${cy}px`; el.style.transform = `scale(${(1 + 0.06 * e).toFixed(4)})`;
      rim.style.transform = `translate3d(${cx - R0}px,${cy - R0}px,0) scale(${(1 - e).toFixed(4)})`;
      rim.style.opacity = k < 1 ? 1 : 0;
      if (k < 1) requestAnimationFrame(step); else done();
    };
    requestAnimationFrame(step);
  };
  useEffect(() => { lockOn(1700, showPins); return () => { lkRun.current += 1; }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const toGrid = (e) => {
    if (e) e.preventDefault();
    if (closing) return;
    setClosing(true);
    irisClose(650, () => navigate("/gallery-showcase360"));
  };
  const mapEl = useRef(null);
  const map = useRef(null);
  const overlays = useRef([]);
  const helper = useRef(null);
  const shownRef = useRef([]);
  const firstDone = useRef(false);
  const touch = useRef(typeof window !== "undefined" && window.matchMedia && window.matchMedia("(hover: none)").matches);

  useEffect(() => {
    document.title = "Tour Map | 360EYE";
    const old = cache.get("tm-pins"), oldKey = cache.get("tm-key");
    if (Array.isArray(old) && old.length) setPins(old);
    if (oldKey) { setKey(oldKey); loadMaps(oldKey).catch(() => {}); }
    fetch(`${API_URL}/public/tour-map`).then((r) => r.json()).then((d) => {
      const list = d && d.success ? d.data || [] : [];
      cache.set("tm-pins", list);
      // only swap the pins when something changed, so a returning visitor's map doesn't redraw
      if (JSON.stringify(list) !== JSON.stringify(old)) setPins(list);
    }).catch(() => { if (!old) setPins([]); });
    getSiteSettings().then((s) => {
      const k = s?.googleMapsKey || "";
      if (k) { loadMaps(k).catch(() => {}); cache.set("tm-key", k); }
      if (k !== oldKey) setKey(k);
    });
  }, []);

  useEffect(() => {
    if (!openDd) return undefined;
    const close = (e) => { if (!e.target.closest || !e.target.closest("[data-tm-bar]")) setOpenDd(null); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [openDd]);

  const opts = useMemo(() => {
    const groups = {};
    pins.forEach((p) => Object.entries(p.tags || {}).forEach(([g, v]) => { if (Array.isArray(v)) groups[g] = uniq([...(groups[g] || []), ...v]); }));
    return { types: uniq(pins.map((p) => p.propertyType)), statuses: uniq(pins.map((p) => p.propertyStatus)), areas: uniq(pins.map((p) => p.area)), units: uniq(pins.flatMap((p) => p.bhk || [])), groups };
  }, [pins]);

  const shown = useMemo(() => {
    const t = f.q.trim().toLowerCase();
    return pins.filter((p) =>
      (!t || `${p.name} ${p.area} ${p.propertyType || ""}`.toLowerCase().includes(t)) && (!f.type || p.propertyType === f.type) && (!f.status || p.propertyStatus === f.status) &&
      (!f.area || p.area === f.area) && (!f.unit || (p.bhk || []).includes(f.unit)) &&
      Object.entries(f.tags).every(([g, v]) => !v || ((p.tags || {})[g] || []).includes(v)));
  }, [pins, f]);
  countRef.current = shown.length;
  const active = f.q || f.type || f.status || f.area || f.unit || Object.values(f.tags).some(Boolean);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));

  const fitTo = (list) => {
    const g = window.google && window.google.maps;
    if (!g || !map.current || !list.length) return;
    const core = list.filter(inIndia).length >= list.length * 0.7 ? list.filter(inIndia) : list;
    if (core.length === 1) { map.current.panTo({ lat: core[0].lat, lng: core[0].lng }); map.current.setZoom(15); return; }
    const b = new g.LatLngBounds();
    core.forEach((p) => b.extend({ lat: p.lat, lng: p.lng }));
    map.current.fitBounds(b, window.innerWidth < 640 ? { top: 190, bottom: 40, left: 30, right: 30 } : { top: 110, bottom: 50, left: 60, right: 60 });
  };

  // group pins that would sit on top of each other at the current zoom
  const sizePins = () => { if (map.current && mapEl.current) mapEl.current.style.setProperty("--pz", `${pinSize(map.current.getZoom() || 0)}px`); };
  // heat map sits UNDER the pins (both show together); the Heat button only switches the heat layer on/off
  const syncHeat = () => {
    if (!map.current) return;
    if (!heatRef.current) {
      if (heatO.current) { heatO.current.setMap(null); heatO.current.finalize && heatO.current.finalize(); heatO.current = null; }
      return;
    }
    const pins = shownRef.current;
    loadDeck().then((deck) => {
      if (!heatRef.current || !map.current) return;
      if (!heatO.current) { heatO.current = new deck.GoogleMapsOverlay({ layers: [] }); heatO.current.setMap(map.current); }
      const z = map.current.getZoom() || 5, c = map.current.getCenter();
      heatO.current.setProps({ layers: [heatLayerFor(deck, pins, z, c ? c.lat() : 22)] });
    }).catch(() => { heatRef.current = false; setHeat(false); });
  };
  const redraw = () => {
    const g = window.google && window.google.maps;
    const pr = helper.current && helper.current.getProjection();
    if (!g || !map.current || !pr) return;
    if (!pinsOnRef.current) return;
    overlays.current.forEach((o) => o.setMap(null));
    overlays.current = [];
    syncHeat();
    sizePins();
    const Layer = pinLayer(g);
    const o = new Layer(shownRef.current, touch.current, (p) => setSheet(p));
    o.setMap(map.current);
    overlays.current = [o];
  };

  useEffect(() => {
    if (!key || !pins.length || !mapEl.current) return undefined;
    let dead = false;
    loadMaps(key).then(() => {
      if (dead) return;
      const g = window.google.maps;
      if (!map.current) {
        map.current = new g.Map(mapEl.current, {
          center: { lat: 22.6, lng: 80.5 }, zoom: 5, isFractionalZoomEnabled: true, maxZoom: 20, mapTypeId: "hybrid", styles: STYLES,
          disableDefaultUI: true, gestureHandling: "greedy", clickableIcons: false, backgroundColor: "#111",
        });
        class Helper extends g.OverlayView { onAdd() {} draw() { if (!overlays.current.length && shownRef.current.length) redraw(); } onRemove() {} }
        helper.current = new Helper();
        helper.current.setMap(map.current);
        map.current.addListener("zoom_changed", sizePins);
        map.current.addListener("idle", () => { if (heatRef.current && heatO.current) syncHeat(); }); // heat radius follows the ground
        let heatRaf = 0, heatZ = -1;
        map.current.addListener("zoom_changed", () => { // during the zoom too, every frame
          if (heatRaf) return;
          heatRaf = requestAnimationFrame(() => { heatRaf = 0; const z = map.current && map.current.getZoom(); if (heatRef.current && heatO.current && z !== heatZ) { heatZ = z; syncHeat(); } });
        });
        map.current.addListener("click", () => { document.querySelectorAll(".tmp.open,.tmp.sel").forEach((x) => x.classList.remove("open", "sel")); setSheet(null); });
      }
      setError("");
      setReady((n) => n + 1);
    }).catch(() => setError("The map could not load. Check the Google Maps key in admin > Website Settings."));
    return () => { dead = true; };
  }, [key, pins]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setSheet(null);
    shownRef.current = shown;
    if (!map.current) return;
    // first view: the whole of India; filters / search then fit everything that matches
    if (!active && !firstDone.current) {
      firstDone.current = true;
      const g = window.google.maps;
      map.current.fitBounds(new g.LatLngBounds({ lat: 7.5, lng: 68.2 }, { lat: 35.5, lng: 97.4 }), window.innerWidth < 640 ? { top: 170, bottom: 10, left: 5, right: 5 } : { top: 90, bottom: 10, left: 20, right: 20 });
    } else fitTo(shown);
    redraw();
  }, [shown, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (pinsOn) redraw(); }, [pinsOn]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (map.current) map.current.setMapTypeId(sat ? "hybrid" : "roadmap"); }, [sat]);
  useEffect(() => { heatRef.current = heat; if (pinsOnRef.current) syncHeat(); }, [heat]); // eslint-disable-line react-hooks/exhaustive-deps

  const buttons = (mobile) => (
    <>
      <FilterButton mobile={mobile} icon={<FiLayers size={16} />} label="Type" value={f.type} options={opts.types} onChange={(v) => set("type", v)} open={openDd === "Type"} setOpen={setOpenDd} />
      <FilterButton mobile={mobile} icon={<FiHome size={16} />} label="3D/Photo" value={f.status} options={opts.statuses} onChange={(v) => set("status", v)} open={openDd === "3D/Photo"} setOpen={setOpenDd} />
      <FilterButton mobile={mobile} icon={<FiMapPin size={16} />} label="Area" value={f.area} options={opts.areas} onChange={(v) => set("area", v)} open={openDd === "Area"} setOpen={setOpenDd} />
      <FilterButton mobile={mobile} icon={<FiFilter size={16} />} label="Unit Type" value={f.unit} options={opts.units} onChange={(v) => set("unit", v)} open={openDd === "Unit Type"} setOpen={setOpenDd} />
      {Object.entries(opts.groups).map(([gName, vals]) => (
        <FilterButton key={gName} mobile={mobile} icon={<FiFilter size={16} />} label={gName} value={f.tags[gName] || ""} options={vals}
          onChange={(v) => setF((x) => ({ ...x, tags: { ...x.tags, [gName]: v } }))} open={openDd === gName} setOpen={setOpenDd} />
      ))}
    </>
  );

  return (
    <div className="relative h-[calc(100svh-9.2svh)] w-full overflow-hidden bg-black text-white">
      <style>{FX}</style>
      <div ref={lkbg} className="lkbg" aria-hidden="true" />
      <div ref={lk} className="lk" aria-hidden="true">
        <div className="rim" />
        <div className="ch"><svg viewBox="0 0 90 90" width="100%" height="100%" fill="none" stroke="#9fcf55" strokeWidth="2"><path d="M2 22V2h20M68 2h20v20M88 68v20H68M22 88H2V68" /><circle cx="45" cy="45" r="3" fill="#9fcf55" /><path d="M45 20v12M45 58v12M20 45h12M58 45h12" strokeWidth="1.2" /></svg></div>
        <div className="tx" />
      </div>

      {/* search, switch and filters float on the map */}
      <div data-tm-bar className="absolute inset-x-0 top-0 z-20 px-4 sm:px-8 lg:px-[5vw] xl:px-[10vw] pt-4 pb-8 bg-gradient-to-b from-black/80 via-black/40 to-transparent pointer-events-none">
        <div className="pointer-events-auto flex flex-col gap-2 sm:grid sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:gap-3 sm:items-center">
          <ViewToggle active="map" full className="sm:hidden" glass onGrid={toGrid} />
          <div className="relative w-full sm:max-w-96">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-white/70" />
            <input
              type="text"
              placeholder="Search properties..."
              value={f.q}
              onChange={(e) => set("q", e.target.value)}
              className="w-full pl-10 pr-10 py-2 rounded-full border border-white/25 bg-black/60 backdrop-blur-md text-white placeholder:text-white/60 shadow-lg focus:outline-none focus:ring-1 focus:ring-[#86BA3A] focus:border-[#86BA3A] transition-all"
            />
            {f.q && (
              <button type="button" onClick={() => set("q", "")} className="absolute right-3 top-1/2 -translate-y-1/2 text-white/70 hover:text-white" aria-label="Clear search"><FiX size={18} /></button>
            )}
          </div>
          <div className="hidden sm:block"><ViewToggle active="map" glass onGrid={toGrid} /></div>
          <div className="hidden sm:flex flex-nowrap justify-end gap-1.5 justify-self-end">{buttons(false)}</div>
          <div className="flex sm:hidden gap-2 overflow-x-auto pb-1 -mx-3 px-3">{buttons(true)}</div>
        </div>
        {active && (
          <div className="pointer-events-auto mt-2 inline-flex items-center gap-3 rounded-full bg-black/60 backdrop-blur-md px-3 py-1 text-xs text-white">
            <span>{shown.length} of {pins.length} tours</span>
            <button type="button" onClick={() => setF({ q: "", type: "", status: "", area: "", unit: "", tags: {} })} className="text-[#86BA3A] hover:underline">Reset filters</button>
          </div>
        )}
      </div>

      {/* map */}
      <div className="absolute inset-0">
        <div ref={mapEl} className="absolute inset-0" />
        {(key === "" || error) && (
          <div className="absolute inset-0 grid place-items-center bg-black p-6 text-center text-sm text-gray-400">{error || "Map coming soon."}</div>
        )}
        {key && !error && pins.length > 0 && shown.length === 0 && (
          <div className="absolute left-1/2 top-48 sm:top-28 z-10 -translate-x-1/2 rounded-full bg-black/85 px-4 py-2 text-sm">No tours match these filters</div>
        )}
        {sheet && (
          <div className="absolute inset-x-3 bottom-4 z-20 sm:hidden">
            <a href={tourHref(sheet.tourUrl)} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-2xl border border-[#86BA3A]/35 bg-black text-white buttonShadow">
              <span className="relative flex min-h-[110px] items-center justify-center bg-[#0b0b0b]">
                {sheet.thumbnail && <img src={sheet.thumbnail} alt="" className="block max-h-[34svh] w-full object-contain" />}
                <span className="absolute inset-x-0 bottom-0 h-[3px] bg-[#86BA3A]" />
              </span>
              <span className="block px-3.5 py-3">
                {sheet.propertyType && <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#86BA3A]">{sheet.propertyType}</span>}
                <span className="mt-0.5 block truncate text-[15px] font-extrabold leading-snug">{sheet.name}</span>
                <span className="mt-1.5 flex flex-wrap gap-1">
                  {[sheet.area ? `📍 ${sheet.area}` : "", statusShort(sheet.propertyStatus)].filter(Boolean).map((t) => (
                    <span key={t} className="rounded-full bg-[#86BA3A]/15 px-2 py-0.5 text-[10.5px] font-semibold text-[#b5dd7a]">{t}</span>
                  ))}
                </span>
                <span className="mt-2.5 flex items-center gap-2 text-[13px] font-extrabold">
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-[#86BA3A] text-[10px]">▶</span> Open 360° Tour
                </span>
              </span>
            </a>
            <button type="button" onClick={() => { setSheet(null); document.querySelectorAll(".tmp.sel").forEach((x) => x.classList.remove("sel")); }}
              className="absolute -top-3 right-2 grid h-8 w-8 place-items-center rounded-full bg-black text-white shadow-lg" aria-label="Close"><FiX size={16} /></button>
          </div>
        )}
        <div className={`absolute right-3 z-10 flex flex-col gap-2 transition-all ${sheet ? "max-sm:hidden sm:bottom-6" : "bottom-6"}`}>
          {[[<FiPlus key="p" />, () => map.current && map.current.setZoom((map.current.getZoom() || 0) + 1), "Zoom in"],
            [<FiMinus key="m" />, () => map.current && map.current.setZoom((map.current.getZoom() || 0) - 1), "Zoom out"],
            [<FiMaximize key="f" />, () => fitTo(shown), "Show all"]].map(([ic, fn, t]) => (
            <button key={t} type="button" onClick={fn} aria-label={t} title={t}
              className={`${t === "Show all" ? "grid" : "hidden sm:grid"} h-10 w-10 place-items-center rounded-xl border border-white/15 bg-black/80 text-white backdrop-blur hover:border-white`}>{ic}</button>
          ))}
          <button type="button" onClick={() => setHeat((v) => !v)} title={heat ? "Turn heat map off" : "Turn heat map on"} aria-pressed={heat}
            className={`h-10 rounded-xl border px-2 text-[11px] font-semibold leading-tight backdrop-blur hover:border-white ${heat ? "border-[#fd8d3c] bg-[#fd8d3c] text-black" : "border-white/15 bg-black/80 text-white"}`}>Heat<br />{heat ? "ON" : "OFF"}</button>
          <button type="button" onClick={() => setSat((v) => !v)} title={sat ? "Map view" : "Satellite view"}
            className="h-10 rounded-xl border border-white/15 bg-black/80 px-2 text-[11px] font-semibold text-white backdrop-blur hover:border-white">{sat ? "Map" : "Satellite"}</button>
        </div>
      </div>
    </div>
  );
}
