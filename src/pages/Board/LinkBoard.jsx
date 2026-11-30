import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FiLink, FiUpload, FiFolderPlus, FiFolder, FiFileText, FiMoreHorizontal, FiX, FiCheck, FiSearch, FiChevronRight, FiLogOut, FiImage } from "react-icons/fi";

// Team Board. One component, two places:
//  - website /board (readOnly, dark like the website): the team signs in with Google (only emails on
//    admin > Board Access) and VIEWS the board
//  - admin panel > Team Board (authToken given, light like the admin panel): the Super Admin adds links,
//    pictures / PDFs and folders
const API = String(import.meta.env.VITE_BACKEND_URL || "").replace(/\/+$/, "");
const KEY = "board-token";
const abs = (u) => (!u ? "" : /^https?:\/\//i.test(u) ? u : `${API}${u.startsWith("/") ? "" : "/"}${u}`);
const hue = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
const initials = (s) => String(s || "?").replace(/https?:\/\/(www\.)?/i, "").split(/[\s._/-]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
const isPdfFile = (f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name || "");
const okFile = (f) => /^image\//.test(f.type) || isPdfFile(f);
const linkCount = (t) => String(t || "").split(/[\s,]+/).filter((x) => /^(https?:\/\/)?[^\s/]+\.[a-z]{2,}/i.test(x)).length;
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

const store = {
  get: () => { try { return localStorage.getItem(KEY) || ""; } catch (_e) { return ""; } },
  set: (t) => { try { t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY); } catch (_e) { /* private mode */ } },
};

// two looks: "site" (black, green, Montserrat - same as the website) and "admin" (white cards - same as the admin panel)
const THEMES = {
  site: {
    page: "bg-black text-white font-montserrat",
    bar: "border-b border-white/10 bg-black",
    panel: "rounded-xl bg-[#0d0d0d] border border-white/10",
    input: "rounded-lg border border-white/15 bg-black text-white placeholder:text-gray-500 focus:border-[#87BA3A]",
    primary: "rounded-lg bg-[#87BA3A] text-black font-semibold hover:bg-[#9fcf55]",
    secondary: "rounded-lg border border-white/20 bg-black text-white hover:border-[#87BA3A] hover:text-[#87BA3A]",
    tabOn: "border-[#87BA3A] text-[#87BA3A]", tabOff: "border-transparent text-gray-400 hover:text-white",
    card: "rounded-lg bg-[#111] shadow-lg hover:-translate-y-1 hover:shadow-xl", cardOn: "ring-2 ring-[#87BA3A]",
    title: "text-white", muted: "text-gray-400", faint: "text-gray-500", accent: "text-[#87BA3A]",
    menu: "rounded-lg border border-white/15 bg-[#111] text-white", menuItem: "hover:bg-white/10",
    modal: "rounded-xl border border-white/10 bg-[#0d0d0d] text-white", drop: "border-white/20 bg-black hover:border-[#87BA3A]",
    toast: "bg-[#87BA3A] text-black", chip: "bg-black/75 text-white", folderIcon: "text-[#87BA3A]",
  },
  admin: {
    page: "bg-transparent text-gray-900",
    bar: "",
    panel: "rounded-lg bg-white shadow",
    input: "rounded-md border border-gray-300 bg-white text-gray-900 placeholder:text-gray-400 focus:border-gray-500",
    primary: "rounded-md bg-gray-900 text-white font-medium hover:bg-black",
    secondary: "rounded-md border border-gray-300 bg-white text-gray-800 hover:bg-gray-50",
    tabOn: "border-gray-900 text-gray-900", tabOff: "border-transparent text-gray-500 hover:text-gray-800",
    card: "rounded-lg bg-white shadow hover:shadow-md", cardOn: "ring-2 ring-gray-900",
    title: "text-gray-900", muted: "text-gray-600", faint: "text-gray-400", accent: "text-gray-900",
    menu: "rounded-md border border-gray-200 bg-white text-gray-800 shadow-lg", menuItem: "hover:bg-gray-100",
    modal: "rounded-lg bg-white text-gray-900", drop: "border-gray-300 bg-gray-50 hover:border-gray-500",
    toast: "bg-gray-900 text-white", chip: "bg-white/90 text-gray-800", folderIcon: "text-gray-500",
  },
};

// thumbnail, or a tile made from the name when the link has no picture
function Thumb({ item, src }) {
  const [bad, setBad] = useState(false);
  if (item.site === "pdf" && !item.thumb) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#f3e9e7] p-3 text-center">
        <FiFileText className="text-3xl text-[#b3261e]" />
        <span className="text-[10px] font-bold tracking-widest text-[#b3261e]">PDF</span>
      </div>
    );
  }
  if (item.thumb && !bad) return <img src={src(item.thumb)} alt="" loading="lazy" decoding="async" onError={() => setBad(true)} className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" />;
  const h = hue(item.name || item.url);
  return (
    <div className="flex h-full w-full items-center justify-center" style={{ background: `linear-gradient(135deg, hsl(${h} 30% 28%), hsl(${(h + 35) % 360} 35% 16%))` }}>
      <span className="text-3xl font-light tracking-[0.15em] text-white/90">{initials(item.name || item.site)}</span>
    </div>
  );
}

function FolderCover({ item, src, t }) {
  const c = item.covers || [];
  if (!c.length) return <div className="grid h-full w-full place-items-center"><FiFolder className={`text-5xl ${t.folderIcon}`} /></div>;
  return (
    <div className={`grid h-full w-full gap-[2px] ${c.length > 1 ? "grid-cols-2" : ""} ${c.length > 2 ? "grid-rows-2" : ""}`}>
      {c.slice(0, 4).map((x, i) => <img key={i} src={src(x)} alt="" loading="lazy" className={`h-full w-full object-cover ${c.length === 3 && i === 0 ? "row-span-2" : ""}`} />)}
    </div>
  );
}

// paste box: one or many links (one per line); shows how many it found
function LinkBox({ value, onChange, t, rows = 4 }) {
  const n = linkCount(value);
  return (
    <div>
      <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={rows}
        placeholder={"Paste links here, one per line"}
        className={`w-full resize-y px-3 py-2 text-sm outline-none ${t.input}`} />
      <div className={`mt-1 text-xs ${t.faint}`}>{n ? `${plural(n, "link")} - names and thumbnails are fetched automatically` : "Names and thumbnails are fetched automatically"}</div>
    </div>
  );
}

// tiny preview made once per file (decoded straight to 112px, one at a time) - showing the full
// camera photos as previews is what made picking many pictures lag
const previews = new WeakMap();
let previewQueue = Promise.resolve();
const makePreview = (f) => {
  if (previews.has(f)) return previews.get(f);
  const p = (previewQueue = previewQueue.then(async () => {
    try {
      const bmp = await createImageBitmap(f, { resizeWidth: 112, resizeQuality: "low" });
      const c = document.createElement("canvas"); c.width = bmp.width; c.height = bmp.height;
      c.getContext("2d").drawImage(bmp, 0, 0); bmp.close && bmp.close();
      const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.7));
      return blob ? URL.createObjectURL(blob) : "";
    } catch (_e) { return ""; }
  }));
  previews.set(f, p);
  return p;
};
function FilePreview({ file }) {
  const [url, setUrl] = useState("");
  useEffect(() => { let on = true; if (!isPdfFile(file)) makePreview(file).then((u) => on && setUrl(u)); return () => { on = false; }; }, [file]);
  if (isPdfFile(file)) return <span className="grid h-full w-full place-items-center bg-[#f3e9e7]"><FiFileText className="text-[#b3261e]" /></span>;
  return url ? <img src={url} alt="" className="h-full w-full object-cover" /> : <span className="block h-full w-full animate-pulse bg-gray-300/40" />;
}

// file picker: pictures and PDFs, many at once, or dropped in; previews with remove
function PictureBox({ files, onChange, t }) {
  const [all, setAll] = useState(false);
  const shown = all ? files : files.slice(0, 24);
  const addFiles = (list) => onChange([...files, ...Array.from(list || []).filter(okFile)]);
  return (
    <div>
      <label onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }} onDrop={(e) => { e.preventDefault(); e.stopPropagation(); addFiles(e.dataTransfer.files); }}
        className={`flex cursor-pointer items-center justify-center gap-3 rounded-md border border-dashed px-4 py-6 text-sm ${t.drop}`}>
        <FiUpload className="text-lg" />
        <span><b className="font-semibold">Choose files</b> <span className={t.muted}>or drop them here - pictures or PDFs, select as many as you like</span></span>
        <input type="file" accept="image/*,application/pdf,.pdf" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
      </label>
      {files.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {shown.map((f, i) => (
            <span key={`${f.name}-${f.size}-${i}`} className="relative h-14 w-14 overflow-hidden rounded border border-black/10" title={f.name}>
              <FilePreview file={f} />
              <button type="button" onClick={() => onChange(files.filter((_x, j) => j !== i))} className="absolute right-0.5 top-0.5 grid h-5 w-5 place-items-center rounded-full bg-black/70 text-white" aria-label="Remove"><FiX size={11} /></button>
            </span>
          ))}
          {files.length > shown.length && <button type="button" onClick={() => setAll(true)} className={`text-xs underline ${t.muted}`}>+{files.length - shown.length} more</button>}
          <span className={`text-xs ${t.muted}`}>{plural(files.length, "file")} selected</span>
        </div>
      )}
    </div>
  );
}

function SignIn({ base, onToken }) {
  const box = useRef(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let dead = false;
    (async () => {
      const cfg = await fetch(`${base}/config`).then((r) => r.json()).catch(() => null);
      if (!cfg || !cfg.clientId) { setMsg("Google sign-in is not set up on the server yet."); return; }
      if (!window.google?.accounts?.id) {
        await new Promise((res, rej) => { const s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.async = true; s.onload = res; s.onerror = rej; document.head.appendChild(s); }).catch(() => setMsg("Could not load Google sign-in."));
      }
      if (dead || !window.google?.accounts?.id || !box.current) return;
      window.google.accounts.id.initialize({
        client_id: cfg.clientId,
        callback: async ({ credential }) => {
          setBusy(true); setMsg("");
          const r = await fetch(`${base}/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ credential }) }).then((x) => x.json()).catch(() => null);
          setBusy(false);
          if (r && r.success) onToken(r.token, r.user); else setMsg((r && r.message) || "Sign-in failed. Try again.");
        },
      });
      window.google.accounts.id.renderButton(box.current, { theme: "filled_black", size: "large", shape: "rectangular", text: "signin_with" });
    })();
    return () => { dead = true; };
  }, [onToken, base]);
  return (
    <div className="flex min-h-[calc(100svh-9.2svh)] flex-col items-center justify-center bg-black px-4 text-center font-montserrat text-white">
      <h1 className="text-[clamp(20px,1.5vw,1.5vw)] font-extralight">Team Login</h1>
      <p className="mt-2 text-sm text-[#868686]">Sign in with your Google account to see the team board.</p>
      <div className="mt-6 flex min-h-[44px] justify-center" ref={box} />
      {busy && <p className="mt-3 text-xs text-gray-400">Signing in…</p>}
      {msg && <p className="mt-3 max-w-sm text-xs text-red-400">{msg}</p>}
      <p className="mt-6 text-xs text-gray-500">Only accounts added by 360EYE can sign in.</p>
    </div>
  );
}

export default function LinkBoard({ readOnly = true, authToken = "", apiBase = "", fileBase = "" }) {
  const t = authToken ? THEMES.admin : THEMES.site;
  const BASE = apiBase || `${API}/board`; // website: /board (Google sign-in) · admin: /admin/board (admin login)
  const FILES = fileBase || API;
  const fileUrl = (u) => (!u ? "" : /^https?:\/\//i.test(u) ? u : `${FILES}${u.startsWith("/") ? "" : "/"}${u}`);
  const [token, setToken] = useState(authToken || store.get());
  const [user, setUser] = useState(null);
  const [parent, setParent] = useState(null);
  const [items, setItems] = useState([]);
  const [trail, setTrail] = useState([]);
  const [folders, setFolders] = useState([]);
  const [q, setQ] = useState("");
  const [paste, setPaste] = useState("");
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const [menu, setMenu] = useState(null); // item id with its menu open
  const [moving, setMoving] = useState(null);
  const [tab, setTab] = useState("links"); // add panel: links | pictures
  const [pics, setPics] = useState([]);
  const [addTo, setAddTo] = useState("");   // folder the add panel puts things in ("" = the folder you are in)
  const [nf, setNf] = useState(null);       // new folder dialog: { name, inside, links, files }
  const [picking, setPicking] = useState(false); // multi-select mode
  const [sel, setSel] = useState([]);
  const [dragId, setDragId] = useState(null);
  const [overId, setOverId] = useState(null);
  const [dropping, setDropping] = useState(false);
  const fileIn = useRef(null);
  const thumbIn = useRef(null);
  const thumbFor = useRef(null);

  useEffect(() => {
    if (authToken) return undefined;
    let m = document.querySelector('meta[name="robots"]');
    const old = m && m.getAttribute("content");
    if (!m) { m = document.createElement("meta"); m.name = "robots"; document.head.appendChild(m); }
    m.setAttribute("content", "noindex, nofollow");
    document.title = "Board | 360EYE";
    return () => { if (old) m.setAttribute("content", old); };
  }, []);

  const signOut = useCallback(() => { if (authToken) return; store.set(""); setToken(""); setUser(null); try { window.google?.accounts?.id?.disableAutoSelect(); } catch (_e) { /* */ } }, []);
  const call = useCallback(async (path, opt = {}) => {
    const r = await fetch(`${BASE}${path}`, { ...opt, headers: { ...(opt.body && !(opt.body instanceof FormData) ? { "Content-Type": "application/json" } : {}), Authorization: `Bearer ${token}`, ...(opt.headers || {}) } });
    const d = await r.json().catch(() => ({}));
    if ((r.status === 401 || r.status === 403) && !authToken) { signOut(); throw new Error(d.message || "Please sign in"); }
    if (!r.ok || d.success === false) throw new Error(d.message || "Something went wrong");
    return d;
  }, [token, signOut]);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const d = await call(`/items?${q.trim() ? `q=${encodeURIComponent(q.trim())}` : `parent=${parent || ""}`}`);
      setItems(d.items || []); setTrail(d.path || []);
    } catch (e) { setNote(e.message); }
  }, [token, parent, q, call]);
  const loadFolders = useCallback(() => token && call("/folders").then((d) => setFolders(d.folders || [])).catch(() => {}), [token, call]);
  useEffect(() => { if (token && !authToken) call("/me").then((d) => setUser(d.user)).catch(() => {}); }, [token, call, authToken]);
  useEffect(() => { const t = setTimeout(load, q ? 250 : 0); return () => clearTimeout(t); }, [load, q]);
  useEffect(() => { loadFolders(); }, [loadFolders]);
  useEffect(() => { if (!note) return undefined; const t = setTimeout(() => setNote(""), 4000); return () => clearTimeout(t); }, [note]);
  useEffect(() => { const c = () => setMenu(null); window.addEventListener("click", c); return () => window.removeEventListener("click", c); }, []);

  const target = (t) => (t === undefined ? parent : t || null);
  const addLinks = async (text, to) => {
    const t = String(text || "").trim();
    if (!t) return 0;
    setBusy("Fetching names and thumbnails…");
    try {
      const d = await call("/links", { method: "POST", body: JSON.stringify({ urls: t, parent: target(to) }) });
      setNote(`Added ${d.items.length} link${d.items.length === 1 ? "" : "s"}${d.failed?.length ? ` · ${d.failed.length} could not be read` : ""}`);
      return d.items.length;
    } catch (e) { setNote(e.message); return 0; } finally { setBusy(""); }
  };
  const uploadImages = async (files, to) => {
    const list = Array.from(files || []).filter(okFile);
    if (!list.length) return 0;
    let done = 0;
    try {
      // small batches (up to 10 files / ~20 MB each) so big uploads don't hit size limits or time out
      const groups = []; let g = [], size = 0;
      for (const f of list) { if (g.length && (g.length >= 10 || size + f.size > 20 * 1024 * 1024)) { groups.push(g); g = []; size = 0; } g.push(f); size += f.size; }
      if (g.length) groups.push(g);
      let sent = 0;
      for (const grp of groups) {
        setBusy(`Uploading files ${sent + 1}-${sent + grp.length} of ${list.length}…`);
        const fd = new FormData(); grp.forEach((f) => fd.append("images", f)); const tg = target(to); if (tg) fd.append("parent", tg);
        const d = await call("/images", { method: "POST", body: fd });
        done += d.items.length; sent += grp.length;
      }
      setNote(`Added ${done} file${done === 1 ? "" : "s"}`);
    } catch (e) { setNote(e.message); } finally { setBusy(""); }
    return done;
  };
  const submitAdd = async () => {
    const to = addTo || parent || "";
    if (tab === "links") { if (await addLinks(paste, to)) setPaste(""); }
    else if (await uploadImages(pics, to)) setPics([]);
    load(); loadFolders();
  };
  // new folder dialog: name, where it goes, and (optional) links + pictures to put straight in it; then it opens
  const createFolder = async () => {
    if (!nf || !nf.name.trim()) return;
    try {
      const d = await call("/folders", { method: "POST", body: JSON.stringify({ name: nf.name.trim(), parent: nf.inside || null }) });
      const id = d.item.id, { links, files } = nf;
      setNf(null);
      if (linkCount(links)) await addLinks(links, id);
      if (files.length) await uploadImages(files, id);
      await loadFolders();
      go(id);
    } catch (e) { setNote(e.message); }
  };
  const toggleSel = (id) => setSel((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]));
  const moveMany = async (to) => {
    for (const id of sel) await call(`/items/${id}`, { method: "PATCH", body: JSON.stringify({ parent: to || null }) }).catch((e) => setNote(e.message));
    setNote(`Moved ${sel.length}`); setSel([]); setPicking(false); load(); loadFolders();
  };
  const deleteMany = async () => {
    if (!window.confirm(`Delete ${sel.length} selected item${sel.length === 1 ? "" : "s"}? Folders are deleted with everything inside.`)) return;
    for (const id of sel) await call(`/items/${id}`, { method: "DELETE" }).catch(() => {});
    setNote(`Deleted ${sel.length}`); setSel([]); setPicking(false); load(); loadFolders();
  };
  const rename = async (it) => {
    const name = window.prompt("Name", it.name);
    if (!name || !name.trim() || name === it.name) return;
    try { await call(`/items/${it.id}`, { method: "PATCH", body: JSON.stringify({ name }) }); load(); if (it.kind === "folder") loadFolders(); } catch (e) { setNote(e.message); }
  };
  const move = async (id, to) => {
    try { await call(`/items/${id}`, { method: "PATCH", body: JSON.stringify({ parent: to || null }) }); setNote("Moved"); load(); loadFolders(); } catch (e) { setNote(e.message); }
  };
  const remove = async (it) => {
    if (!window.confirm(it.kind === "folder" ? `Delete the folder "${it.name}" and everything inside it?` : `Delete "${it.name}"?`)) return;
    try { await call(`/items/${it.id}`, { method: "DELETE" }); load(); loadFolders(); } catch (e) { setNote(e.message); }
  };
  const refresh = async (it) => {
    setBusy("Fetching again…");
    try { await call(`/items/${it.id}/refresh`, { method: "POST" }); load(); } catch (e) { setNote(e.message); } finally { setBusy(""); }
  };
  const clearThumb = async (it) => { try { await call(`/items/${it.id}`, { method: "PATCH", body: JSON.stringify({ clearThumb: true }) }); load(); } catch (e) { setNote(e.message); } };
  const pickThumb = (it) => { thumbFor.current = it; thumbIn.current && thumbIn.current.click(); };
  const sendThumb = async (file) => {
    const it = thumbFor.current; if (!it || !file) return;
    setBusy("Saving picture…");
    try { const fd = new FormData(); fd.append("image", file); await call(`/items/${it.id}/thumb`, { method: "POST", body: fd }); load(); } catch (e) { setNote(e.message); } finally { setBusy(""); }
  };

  // drop links (text) or pictures (files) anywhere on the board
  const onDrop = (e) => {
    e.preventDefault(); setDropping(false);
    if (dragId || readOnly) return;
    const done = () => { load(); loadFolders(); };
    if (e.dataTransfer.files && e.dataTransfer.files.length) uploadImages(e.dataTransfer.files).then(done);
    else addLinks(e.dataTransfer.getData("text/uri-list") || e.dataTransfer.getData("text/plain")).then(done);
  };

  const folderOptions = useMemo(() => {
    const kids = (p) => folders.filter((f) => f.parent === p);
    const out = []; const walk = (p, depth) => kids(p).forEach((f) => { out.push({ ...f, depth }); if (depth < 8) walk(f.id, depth + 1); });
    walk(null, 0); return out;
  }, [folders]);

  if (!token) return <SignIn base={BASE} onToken={(tk, u) => { store.set(tk); setToken(tk); setUser(u); }} />;

  const go = (id) => { setQ(""); setParent(id); setMenu(null); setAddTo(""); setSel([]); };
  const here = trail.length ? trail[trail.length - 1].name : "All";
  const btn = "inline-flex items-center gap-2 px-4 py-2 text-sm transition disabled:opacity-40";
  const FolderSelect = ({ value, onChange, label }) => (
    <label className={`flex items-center gap-2 text-sm ${t.muted}`}>{label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className={`max-w-[240px] px-2 py-1.5 text-sm outline-none ${t.input}`}>
        <option value="">Main board (not in a folder)</option>
        {folderOptions.map((f) => <option key={f.id} value={f.id}>{"   ".repeat(f.depth)}{f.name}</option>)}
      </select>
    </label>
  );
  const subline = (it) => (it.kind === "folder" ? plural(it.count || 0, "item") : it.site === "pdf" ? "PDF" : it.site === "uploaded" ? "Picture" : it.site);

  return (
    <div className={`${authToken ? "" : "min-h-[calc(100svh-9.2svh)]"} ${t.page}`}
      onDragOver={(e) => { e.preventDefault(); if (!dragId && !readOnly) setDropping(true); }} onDragLeave={(e) => { if (e.currentTarget === e.target) setDropping(false); }} onDrop={onDrop}>

      {/* top: title (website) + search + sign out */}
      <div className={t.bar}>
        <div className={`mx-auto flex max-w-7xl flex-wrap items-center gap-3 ${authToken ? "pb-4" : "px-4 py-4 sm:px-8"}`}>
          {!authToken && <h1 className="text-[clamp(18px,1.5vw,1.5vw)] font-extralight max-md:hidden">Team Board</h1>}
          <div className="relative ml-auto w-full max-w-xs">
            <FiSearch className={`absolute left-3 top-1/2 -translate-y-1/2 ${t.faint}`} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className={`w-full py-2 pl-9 pr-3 text-sm outline-none ${t.input}`} />
          </div>
          {!authToken && (
            <button type="button" onClick={signOut} title={user?.email || ""} className={`${btn} ${t.secondary} py-1.5 text-xs`}>
              {user?.picture ? <img src={user.picture} alt="" className="h-5 w-5 rounded-full" referrerPolicy="no-referrer" /> : null}<FiLogOut /> Sign out
            </button>
          )}
        </div>
      </div>

      <main className={`mx-auto max-w-7xl ${authToken ? "" : "px-4 pb-20 pt-4 sm:px-8"}`}>
        {/* add (admin only): links or files, many at once, into the folder you choose */}
        {!readOnly && (
          <section className={`${t.panel} p-5`}>
            <div className="flex flex-wrap items-end gap-6 border-b border-black/10">
              {[["links", FiLink, "Add links"], ["pictures", FiImage, "Upload pictures / PDFs"]].map(([k, Icon, label]) => (
                <button key={k} type="button" onClick={() => setTab(k)} className={`-mb-px inline-flex items-center gap-2 border-b-2 pb-2 text-sm font-medium ${tab === k ? t.tabOn : t.tabOff}`}><Icon /> {label}</button>
              ))}
              <button type="button" onClick={() => setNf({ name: "", inside: parent || "", links: "", files: [] })} className={`${btn} ${t.secondary} mb-2 ml-auto`}><FiFolderPlus /> New folder</button>
            </div>
            <div className="mt-4">{tab === "links" ? <LinkBox value={paste} onChange={setPaste} t={t} /> : <PictureBox files={pics} onChange={setPics} t={t} />}</div>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <FolderSelect label="Save into" value={addTo || parent || ""} onChange={setAddTo} />
              <button type="button" disabled={!!busy || (tab === "links" ? !linkCount(paste) : !pics.length)} onClick={submitAdd} className={`${btn} ${t.primary}`}>
                {tab === "links" ? (linkCount(paste) ? `Add ${plural(linkCount(paste), "link")}` : "Add links") : (pics.length ? `Upload ${plural(pics.length, "file")}` : "Upload")}
              </button>
              {busy && <span className={`flex items-center gap-2 text-xs ${t.muted}`}><span className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />{busy}</span>}
            </div>
            <input ref={thumbIn} type="file" accept="image/*" hidden onChange={(e) => { sendThumb(e.target.files && e.target.files[0]); e.target.value = ""; }} />
          </section>
        )}

        {/* where you are */}
        <nav className={`flex flex-wrap items-center gap-1 text-sm ${readOnly ? "" : "mt-6"}`}>
          {q.trim() ? <span className={t.muted}>Results for “{q.trim()}”</span> : (
            <>
              <button type="button" onClick={() => go(null)}
                onDragOver={(e) => { if (dragId) { e.preventDefault(); setOverId("root"); } }} onDragLeave={() => setOverId(null)}
                onDrop={(e) => { e.preventDefault(); e.stopPropagation(); if (dragId) move(dragId, null); setDragId(null); setOverId(null); }}
                className={`rounded px-1 py-0.5 ${parent ? `${t.muted} hover:underline` : `font-semibold ${t.title}`} ${overId === "root" ? "bg-[#87BA3A]/30" : ""}`}>All</button>
              {trail.map((x, i) => (
                <span key={x.id} className="flex items-center gap-1">
                  <FiChevronRight className={t.faint} />
                  <button type="button" onClick={() => go(x.id)} className={`rounded px-1 py-0.5 ${i === trail.length - 1 ? `font-semibold ${t.title}` : `${t.muted} hover:underline`}`}>{x.name}</button>
                </span>
              ))}
            </>
          )}
          <span className={`ml-auto text-xs ${t.faint}`}>{plural(items.length, "item")}</span>
          {!readOnly && items.length > 0 && (
            <button type="button" onClick={() => { setPicking((v) => !v); setSel([]); }} className={`${btn} ${t.secondary} ml-2 py-1 text-xs`}>{picking ? "Cancel" : "Select"}</button>
          )}
        </nav>
        {picking && (
          <div className={`sticky top-2 z-20 mt-3 flex flex-wrap items-center gap-3 px-4 py-2 text-sm ${t.panel}`}>
            <span className="font-semibold">{sel.length} selected</span>
            <button type="button" onClick={() => setSel(sel.length === items.length ? [] : items.map((x) => x.id))} className={`text-xs underline ${t.muted}`}>{sel.length === items.length ? "Clear" : "Select all"}</button>
            <span className="ml-auto flex flex-wrap items-center gap-2">
              <select disabled={!sel.length} value="" onChange={(e) => { if (e.target.value) moveMany(e.target.value === "__top" ? "" : e.target.value); }} className={`px-2 py-1.5 text-sm ${t.input} disabled:opacity-40`}>
                <option value="" disabled>Move to…</option>
                <option value="__top">Main board (not in a folder)</option>
                {folderOptions.filter((f) => !sel.includes(f.id)).map((f) => <option key={f.id} value={f.id}>{"   ".repeat(f.depth)}{f.name}</option>)}
              </select>
              <button type="button" disabled={!sel.length} onClick={deleteMany} className={`${btn} rounded-md border border-red-300 py-1.5 text-red-600 hover:bg-red-50`}>Delete</button>
            </span>
          </div>
        )}

        {/* cards */}
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {items.map((it) => {
            const isF = it.kind === "folder";
            const on = sel.includes(it.id);
            const open = (e) => { if (picking) { e.preventDefault(); toggleSel(it.id); return; } if (isF) { e.preventDefault(); go(it.id); } };
            return (
              <div key={it.id} draggable={!readOnly} onDragStart={(e) => { setDragId(it.id); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/board-id", it.id); }} onDragEnd={() => { setDragId(null); setOverId(null); }}
                onDragOver={(e) => { if (isF && dragId && dragId !== it.id) { e.preventDefault(); setOverId(it.id); } }} onDragLeave={() => overId === it.id && setOverId(null)}
                onDrop={(e) => { if (isF && dragId && dragId !== it.id) { e.preventDefault(); e.stopPropagation(); move(dragId, it.id); setDragId(null); setOverId(null); } }}
                className={`group relative overflow-hidden transition-all duration-300 ${t.card} ${overId === it.id || on ? t.cardOn : ""} ${dragId === it.id ? "opacity-40" : ""}`}>
                <a href={isF ? "#" : fileUrl(it.url)} target={isF ? undefined : "_blank"} rel="noopener noreferrer" onClick={open} className="block">
                  <div className={`relative aspect-[16/10] overflow-hidden ${authToken ? "bg-gray-100" : "bg-[#1a1a1a]"}`}>
                    {isF ? <FolderCover item={it} src={fileUrl} t={t} /> : <Thumb item={it} src={fileUrl} />}
                    {isF && <span className={`absolute bottom-2 left-2 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium ${t.chip}`}><FiFolder /> Folder</span>}
                  </div>
                  <div className="px-3 pb-3 pt-2">
                    <div className={`line-clamp-2 min-h-[2.5em] text-sm font-medium leading-tight ${t.title}`}>{it.name}</div>
                    <div className={`mt-1 truncate text-xs ${t.faint}`}>{subline(it)}</div>
                  </div>
                </a>
                {picking && <span className={`pointer-events-none absolute left-2 top-2 grid h-6 w-6 place-items-center rounded border-2 ${on ? "border-[#87BA3A] bg-[#87BA3A] text-black" : "border-white bg-black/40 text-transparent"}`}><FiCheck size={14} /></span>}
                {!readOnly && !picking && (
                  <button type="button" aria-label="More" onClick={(e) => { e.stopPropagation(); setMenu(menu === it.id ? null : it.id); }}
                    className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-black/60 text-white opacity-100 sm:opacity-0 sm:group-hover:opacity-100"><FiMoreHorizontal /></button>
                )}
                {!readOnly && menu === it.id && (
                  <div onClick={(e) => e.stopPropagation()} className={`absolute right-2 top-11 z-20 w-48 overflow-hidden py-1 text-sm ${t.menu}`}>
                    {[["Rename", () => rename(it), true], ["Move to…", () => setMoving(it), true], ["Change picture", () => pickThumb(it), !isF],
                      ["Fetch name and picture again", () => refresh(it), !isF && it.site !== "uploaded" && it.site !== "pdf"], ["Use name tile", () => clearThumb(it), !isF && !!it.thumb],
                      ["Copy link", () => { navigator.clipboard && navigator.clipboard.writeText(fileUrl(it.url)); setNote("Link copied"); }, !isF]]
                      .filter((x) => x[2]).map(([label, fn]) => <button key={label} type="button" className={`block w-full px-3 py-2 text-left ${t.menuItem}`} onClick={() => { setMenu(null); fn(); }}>{label}</button>)}
                    <button type="button" className={`block w-full px-3 py-2 text-left text-red-500 ${t.menuItem}`} onClick={() => { setMenu(null); remove(it); }}>Delete</button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {!items.length && !busy && (
          <div className={`py-16 text-center text-sm ${t.faint}`}>{q.trim() ? "Nothing matches your search." : readOnly ? "Nothing has been shared here yet." : `${here} is empty. Add links or files above.`}</div>
        )}
      </main>

      {moving && (
        <div className="fixed inset-0 z-[2100] grid place-items-center bg-black/60 p-4" onClick={() => setMoving(null)}>
          <div className={`max-h-[70vh] w-full max-w-sm overflow-y-auto p-4 shadow-xl ${t.modal}`} onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 text-sm font-semibold">Move “{moving.name}” to</div>
            <button type="button" onClick={() => { move(moving.id, null); setMoving(null); }} className={`block w-full rounded px-3 py-2 text-left text-sm ${t.menuItem}`}>Main board (not in a folder)</button>
            {folderOptions.filter((f) => f.id !== moving.id).map((f) => (
              <button key={f.id} type="button" onClick={() => { move(moving.id, f.id); setMoving(null); }} className={`flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm ${t.menuItem}`} style={{ paddingLeft: 12 + f.depth * 16 }}><FiFolder /> {f.name}</button>
            ))}
          </div>
        </div>
      )}
      {nf && (
        <div className="fixed inset-0 z-[2100] grid place-items-center bg-black/60 p-4" onClick={() => setNf(null)}>
          <div className={`max-h-[90vh] w-full max-w-lg overflow-y-auto p-6 shadow-xl ${t.modal}`} onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-semibold">New folder</h3>
            <label className={`mt-4 block text-sm ${t.muted}`}>Name
              <input autoFocus value={nf.name} onChange={(e) => setNf({ ...nf, name: e.target.value })} placeholder="e.g. Kanchan Industrial Park" className={`mt-1 w-full px-3 py-2 text-sm outline-none ${t.input}`} />
            </label>
            <div className="mt-3"><FolderSelect label="Inside" value={nf.inside} onChange={(v) => setNf({ ...nf, inside: v })} /></div>
            <div className={`mt-5 text-sm font-medium ${t.title}`}>Add to it now <span className={`font-normal ${t.faint}`}>(optional)</span></div>
            <div className="mt-2"><LinkBox value={nf.links} onChange={(v) => setNf({ ...nf, links: v })} t={t} rows={3} /></div>
            <div className="mt-3"><PictureBox files={nf.files} onChange={(v) => setNf({ ...nf, files: v })} t={t} /></div>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" onClick={() => setNf(null)} className={`${btn} ${t.secondary}`}>Cancel</button>
              <button type="button" disabled={!nf.name.trim() || !!busy} onClick={createFolder} className={`${btn} ${t.primary}`}>Create and open</button>
            </div>
          </div>
        </div>
      )}
      {dropping && <div className="pointer-events-none fixed inset-3 z-[2050] grid place-items-center rounded-xl border-2 border-dashed border-gray-400 bg-black/50 text-lg font-medium text-white">Drop to add here</div>}
      {note && <div className={`fixed bottom-5 left-1/2 z-[2200] -translate-x-1/2 rounded-md px-4 py-2 text-sm shadow-xl ${t.toast}`}>{note}</div>}
    </div>
  );
}
