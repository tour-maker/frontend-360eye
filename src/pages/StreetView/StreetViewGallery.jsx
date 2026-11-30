import { useEffect, useMemo, useRef, useState } from "react";

const API_URL = String(import.meta.env.VITE_BACKEND_URL || "").replace(/\/+$/, "");
const img = (u) => (!u ? "" : /^https?:\/\//i.test(u) ? u : `${API_URL}${u}`);
const uniq = (a) => [...new Set(a.filter(Boolean))].sort((x, y) => x.localeCompare(y));

const Ico = {
  search: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>,
  type: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m12 2 10 5-10 5L2 7z" /><path d="m2 17 10 5 10-5M2 12l10 5 10-5" /></svg>,
  area: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>,
  down: <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M7 10l5 5 5-5z" /></svg>,
  x: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M6 6l12 12M18 6 6 18" /></svg>,
};

// same look as the Showcase360 gallery filter buttons
function Filter({ icon, label, value, options, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  if (!options.length) return null;
  return (
    <div ref={ref} className="relative shrink-0">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open}
        className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[13px] whitespace-nowrap transition-all ${value ? "border-[#86BA3A] text-[#86BA3A] bg-[#86BA3A]/10" : "border-gray-600 text-gray-300 hover:text-white hover:border-white"}`}>
        {icon}<span className="max-w-[140px] truncate">{value || label}</span>{Ico.down}
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-2 max-h-[55vh] w-56 overflow-y-auto rounded-xl border border-gray-700 bg-[#0d0d0d] p-1.5 shadow-2xl">
          {["", ...options].map((o) => (
            <button key={o || "__all"} type="button" onClick={() => { onChange(o); setOpen(false); }}
              className={`block w-full truncate rounded-lg px-3 py-2 text-left text-sm ${o === value ? "bg-[#86BA3A]/15 text-[#86BA3A]" : "text-white hover:bg-white/10"}`}>
              {o || `All ${label === "Type" ? "types" : "areas"}`}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// Gallery > Google Street View: our tours published on Google Maps (managed in admin > Google Street View).
export default function StreetViewGallery() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const [area, setArea] = useState("");

  useEffect(() => {
    let alive = true;
    fetch(`${API_URL}/public/street-views`)
      .then((r) => r.json())
      .then((d) => alive && setRows(d && d.success ? d.data || [] : []))
      .catch(() => alive && setRows([]))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, []);

  const types = useMemo(() => uniq(rows.map((r) => r.type)), [rows]);
  const areas = useMemo(() => uniq(rows.filter((r) => !type || r.type === type).map((r) => r.area)), [rows, type]);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return rows.filter((r) => (!type || r.type === type) && (!area || r.area === area) && (!t || `${r.name} ${r.area} ${r.type || ""}`.toLowerCase().includes(t)));
  }, [rows, q, type, area]);
  const active = q || type || area;

  return (
    <div className="w-full h-[calc(100svh-9.2svh)] bg-black overflow-y-auto pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 pt-6 pb-5 text-white">
        <h1 data-mtitle="Google Street View" className="text-center text-[clamp(20px,1.5vw,1.5vw)] font-extralight">Google Street View</h1>
        <p className="mt-1 text-center text-sm text-gray-400">Walk through our projects right inside Google Maps.</p>

        <div className="mt-5 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-96">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">{Ico.search}</span>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search project or area"
              className="w-full rounded-full border border-gray-600 bg-gray-900 py-2 pl-10 pr-9 text-white focus:outline-none focus:ring-1 focus:ring-[#86BA3A] focus:border-[#86BA3A]" />
            {q && <button type="button" onClick={() => setQ("")} aria-label="Clear search" className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white">{Ico.x}</button>}
          </div>
          <div className="flex gap-2 overflow-x-auto sm:overflow-visible -mx-4 px-4 sm:mx-0 sm:px-0">
            <Filter icon={Ico.type} label="Type" value={type} options={types} onChange={(v) => { setType(v); setArea(""); }} />
            <Filter icon={Ico.area} label="Area" value={area} options={areas} onChange={setArea} />
          </div>
        </div>
        {active && (
          <div className="mt-3 flex items-center gap-3 text-xs text-white">
            <span>{list.length} of {rows.length} projects</span>
            <button type="button" onClick={() => { setQ(""); setType(""); setArea(""); }} className="text-[#86BA3A] hover:underline">Reset filters</button>
          </div>
        )}
      </div>

      {loading && <p className="text-center text-sm text-gray-500">Loading…</p>}
      {!loading && list.length === 0 && <p className="text-center text-sm text-gray-500">{rows.length ? "No project matches these filters." : "Street View tours coming soon."}</p>}

      <div className="max-w-7xl mx-auto px-4 sm:px-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {list.map((r) => (
          <a key={r.id} href={r.link} target="_blank" rel="noopener noreferrer"
            className="group relative block overflow-hidden rounded-lg shadow-lg bg-gray-900 transition-all duration-300 hover:shadow-xl hover:-translate-y-1">
            <div className="relative bg-gray-800 overflow-hidden" style={{ aspectRatio: "16 / 9" }}>
              {r.thumbnail && (
                <img src={img(r.thumbnail)} alt={r.name} loading="lazy"
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
              )}
              {r.type && <span className="absolute top-2 left-2 rounded-full bg-black/70 px-2 py-0.5 text-[11px] text-white">{r.type}</span>}
            </div>
            <div className="px-3 py-2.5 bg-[#1a1a1a]">
              <h3 className="text-white text-sm font-medium truncate">{r.name}</h3>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="text-xs text-gray-400 truncate">{r.area}</span>
                <span className="shrink-0 text-xs text-[#86BA3A] group-hover:underline">Open in Google Maps →</span>
              </div>
            </div>
          </a>
        ))}
      </div>
    </div>
  );
}
