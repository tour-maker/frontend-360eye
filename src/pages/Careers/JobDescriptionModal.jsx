import { useEffect } from "react";

// Turns the plain-text description from the admin panel into headings, bullets and paragraphs.
const blocks = (text) => {
  const out = [];
  let list = null;
  for (const raw of String(text || "").replace(/\r/g, "").split("\n")) {
    const line = raw.trim();
    const b = line.match(/^([-*•●▪–]|\d+[.)])\s+(.*)$/);
    if (b) {
      if (!list) { list = []; out.push({ t: "ul", items: list }); }
      list.push(b[2]);
      continue;
    }
    list = null;
    if (!line) continue;
    if (line.length <= 60 && /:$/.test(line)) out.push({ t: "h", text: line.replace(/:$/, "") });
    else out.push({ t: "p", text: line });
  }
  return out;
};

const L = (v) => (Array.isArray(v) ? v.map((x) => String(x || "").trim().replace(/^([-*•●▪–]|\d+[.)])\s+/, "")).filter(Boolean) : []);
const S = (v) => String(v || "").trim();
export const hasJd = (role) => {
  const j = (role && role.jd) || {};
  return Boolean((role && role.description && role.description.trim()) ||
    ["experience", "employmentType", "salary", "timing"].some((k) => S(j[k]))  /* company address/contact alone is not a JD */ ||
    ["responsibilities", "requirements", "skills", "perks", "qualifications"].some((k) => L(j[k]).length));
};

const Ico = {
  req: <path d="M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />,
  role: <><rect x="2" y="7" width="20" height="14" rx="2" /><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" /></>,
  edu: <><path d="M22 10 12 5 2 10l10 5 10-5z" /><path d="M6 12v5c3 2 9 2 12 0v-5" /></>,
  gift: <><rect x="3" y="8" width="18" height="4" rx="1" /><path d="M12 8v13M19 12v9H5v-9M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5" /></>,
  pin: <><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></>,
  phone: <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" />,
  tool: <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z" />,
};
const Head = ({ icon, children }) => (
  <h3 className="flex items-center gap-2.5 text-[13px] font-semibold uppercase tracking-[0.14em] text-white">
    <span className="grid h-7 w-7 place-items-center rounded-md bg-[#86BA3A]/12 text-[#86BA3A]">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{Ico[icon]}</svg>
    </span>
    {children}
  </h3>
);
// lines starting with "↳ " are sub-points of the line above
const Bullets = ({ items }) => {
  const groups = [];
  items.forEach((it) => {
    if (it.startsWith("↳ ") && groups.length) groups[groups.length - 1].subs.push(it.slice(2));
    else groups.push({ text: it.replace(/^↳ /, ""), subs: [] });
  });
  return (
    <ul className="mt-3 space-y-2">
      {groups.map((g, i) => (
        <li key={i}>
          <div className="flex gap-2.5"><span className="mt-[8px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#86BA3A]" /><span>{g.text}</span></div>
          {g.subs.length > 0 && (
            <div className="ml-4 mt-2 flex flex-wrap gap-1.5">
              {g.subs.map((x, j) => <span key={j} className="rounded-md border border-[#2c2c28] bg-[#151513] px-2.5 py-1 text-xs text-white">{x}</span>)}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
};
const Section = ({ icon, title, items }) => (items.length ? (
  <section className="rounded-xl border border-[#232320] bg-[#121211] p-4 sm:p-5">
    <Head icon={icon}>{title}</Head>
    <Bullets items={items} />
  </section>
) : null);

// company details shown when a role has none filled in
const JD_DEFAULTS = {
  address: "503-Union Height, Behind Lalbhai Contractor Stadium, Piplod, Surat - 395007",
  phone: "+91 7096 360 360",
  email: "hr@360eye.in",
};
const JobDescriptionModal = ({ role, onApply, onClose }) => {
  const raw = role.jd || {};
  const jd = { ...raw, address: S(raw.address) || JD_DEFAULTS.address };
  const facts = [
    ["Experience", jd.experience], ["Job Type", jd.employmentType], ["Salary", jd.salary], ["Job Timing", jd.timing], ["City", jd.location],
  ].filter(([, v]) => S(v));
  // separate phone + email fields; older roles had one "contact" line; blanks fall back to the HR contact
  const old = S(jd.contact);
  const phone = S(jd.phone) || (old.match(/\+?\d[\d\s-]{8,}\d/) || [])[0] || JD_DEFAULTS.phone;
  const email = S(jd.email) || (old.match(/[\w.+-]+@[\w-]+\.[\w.]+/) || [])[0] || JD_DEFAULTS.email;
  const contact = true;
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="jd-title"
      onClick={onClose}
      className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center bg-black/80 p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full sm:max-w-3xl max-h-[92svh] flex flex-col bg-[#0f0f0e] border border-[#232320] sm:rounded-lg text-white"
      >
        <div className="flex items-start justify-between gap-4 px-5 sm:px-7 pt-5 pb-4 border-b border-[#232320]">
          <div>
            <p className="uppercase tracking-[0.25em] text-[10px] text-[#86BA3A] font-mono mb-1">Job description</p>
            <h2 id="jd-title" className="text-lg sm:text-xl font-bold leading-snug">{role.title}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="text-2xl leading-none text-white hover:text-[#86BA3A] px-1">×</button>
        </div>

        {/* visible green scrollbar (the site hides scrollbars elsewhere) */}
        <style>{`.jd-scroll{scrollbar-width:thin;scrollbar-color:#86BA3A #1a1a18}
.jd-scroll::-webkit-scrollbar{display:block;width:8px}
.jd-scroll::-webkit-scrollbar-track{background:#1a1a18;border-radius:8px}
.jd-scroll::-webkit-scrollbar-thumb{background:#86BA3A;border-radius:8px}
.jd-scroll::-webkit-scrollbar-thumb:hover{background:#9fcf55}`}</style>
        <div className="jd-scroll overflow-y-scroll px-5 sm:px-7 py-5 space-y-4 text-sm leading-relaxed text-white">
          {facts.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {facts.map(([k, v]) => (
                <div key={k} className="rounded-lg border border-[#2c2c28] bg-[#151513] px-3 py-2.5">
                  <p className="text-[10px] uppercase tracking-[0.18em] text-white font-semibold">{k}</p>
                  <p className="mt-1 text-[13px] font-medium text-white">{v}</p>
                </div>
              ))}
            </div>
          )}
          {blocks(role.description).map((b, i) =>
            b.t === "h" ? (
              <h3 key={i} className="pt-2 text-white font-semibold">{b.text}</h3>
            ) : b.t === "ul" ? (
              <Bullets key={i} items={b.items} />
            ) : (
              <p key={i}>{b.text}</p>
            )
          )}
          {(L(jd.requirements).length > 0 || L(jd.skills).length > 0) && (
            <section className="rounded-xl border border-[#232320] bg-[#121211] p-4 sm:p-5">
              <Head icon="req">Requirements</Head>
              {L(jd.skills).length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-xs font-semibold text-white">Software:</span>
                  {L(jd.skills).map((sk) => <span key={sk} className="rounded-full bg-[#86BA3A]/15 px-2.5 py-0.5 text-xs font-medium text-[#b5dc7a]">{sk}</span>)}
                </div>
              )}
              {L(jd.requirements).length > 0 && <Bullets items={L(jd.requirements)} />}
            </section>
          )}
          <Section icon="edu" title="Qualifications" items={L(jd.qualifications)} />
          <Section icon="role" title="Job Role" items={L(jd.responsibilities)} />
          <Section icon="gift" title="Facilities & Benefits" items={L(jd.perks)} />
          {(S(jd.address) || contact) && (
            <section className="grid gap-3 sm:grid-cols-2">
              {S(jd.address) && (
                <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(jd.address)}`} target="_blank" rel="noopener noreferrer"
                  className="block rounded-xl border border-[#232320] bg-[#121211] p-4 hover:border-[#86BA3A]/60 transition-colors">
                  <Head icon="pin">Location</Head>
                  <p className="mt-3 text-[13px] text-white">{jd.address}</p>
                  <p className="mt-2 text-xs text-[#86BA3A]">Open in Google Maps ›</p>
                </a>
              )}
              {contact && (
                <div className="rounded-xl border border-[#232320] bg-[#121211] p-4">
                  <Head icon="phone">Contact</Head>
                  <div className="mt-3 space-y-1.5 text-[13px]">
                    {phone && <a href={`tel:${phone.replace(/[\s-]/g, "")}`} className="block text-white hover:text-[#86BA3A]">{phone}</a>}
                    {email && <a href={`mailto:${email}`} className="block text-white hover:text-[#86BA3A]">{email}</a>}
                  </div>
                </div>
              )}
            </section>
          )}
        </div>

        <div className="flex flex-col-reverse sm:flex-row gap-2 sm:justify-end px-5 sm:px-7 py-4 border-t border-[#232320]">
          <button type="button" onClick={onClose} className="px-5 py-2.5 text-xs font-mono uppercase tracking-widest text-white border border-white/40 rounded-sm hover:border-white">Close</button>
          <button type="button" onClick={onApply} className="bg-[#86BA3A] text-black px-6 py-2.5 font-mono uppercase text-xs tracking-widest rounded-sm font-semibold hover:bg-[#75a52f]">Apply for this role</button>
        </div>
      </div>
    </div>
  );
};

export default JobDescriptionModal;
