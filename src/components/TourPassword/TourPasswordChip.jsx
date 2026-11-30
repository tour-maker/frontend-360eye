import React, { useEffect, useState } from "react";
import { FiKey, FiCopy, FiCheck } from "react-icons/fi";

// Tour password on a tour card - only for people signed in through Login (Board Access list).
// Nobody else gets the passwords: the server only sends them with a valid team sign-in.
const API = String(import.meta.env.VITE_BACKEND_URL || "").replace(/\/+$/, "");
const KEY = "board-token";
const token = () => { try { return localStorage.getItem(KEY) || ""; } catch (_e) { return ""; } };
let cache = { t: null, p: null };

export const loadTourPasswords = () => {
  const t = token();
  if (!t) return Promise.resolve({});
  if (cache.t === t && cache.p) return cache.p;
  const p = fetch(`${API}/board/tour-passwords`, { headers: { Authorization: `Bearer ${t}` }, cache: "no-store" })
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => (d && d.success && d.passwords) || {})
    .catch(() => ({}));
  cache = { t, p };
  return p;
};

export function useTourPasswords() {
  const [map, setMap] = useState({});
  useEffect(() => { let on = true; loadTourPasswords().then((m) => on && setMap(m)); return () => { on = false; }; }, []);
  return map;
}

export default function TourPasswordChip({ id, className = "" }) {
  const map = useTourPasswords();
  const [done, setDone] = useState(false);
  const pw = id ? map[String(id)] : undefined;
  if (pw === undefined || pw === null) return null;
  if (pw === "") return (
    <span title="Protected, but the password was set before it could be shown. Set it again in admin (key button)."
      className={`inline-flex items-center gap-1 rounded bg-white/10 px-2 py-0.5 text-xs text-white/70 ${className}`}>
      <FiKey size={12} /> Protected
    </span>
  );
  const copy = (e) => {
    e.stopPropagation(); e.preventDefault();
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(pw).then(() => { setDone(true); setTimeout(() => setDone(false), 1200); }).catch(() => {});
  };
  return (
    <button type="button" onClick={copy} title="Tour password - click to copy"
      className={`inline-flex items-center gap-1 rounded bg-white/10 px-2 py-0.5 text-xs text-white hover:bg-white/20 transition-colors ${className}`}>
      <FiKey size={12} className="text-white/70" />
      <span className="font-mono tracking-wide">{pw}</span>
      {done ? <FiCheck size={11} /> : <FiCopy size={11} className="text-white/50" />}
    </button>
  );
}
