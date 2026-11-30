import { useEffect, useState } from "react";

const API_URL = String(import.meta.env.VITE_BACKEND_URL || "").replace(/\/+$/, "");
const logoUrl = (u) => (!u ? "" : /^https?:\/\//i.test(u) ? u : `${API_URL}${u.startsWith("/") ? "" : "/"}${u}`);

// Our Partners: its own page (logos are managed in admin > Partners)
const OurPartners = () => {
  const [partners, setPartners] = useState(null);

  useEffect(() => {
    document.title = "Our Partners | 360EYE";
    fetch(`${API_URL}/public/partners`)
      .then((r) => r.json())
      .then((d) => setPartners(d?.success ? d.partners || [] : []))
      .catch(() => setPartners([]));
  }, []);

  return (
    <div className="min-h-full w-full bg-black text-white">
      <section className="px-5 sm:px-8 lg:px-[6vw] xl:px-[10vw] pt-6 sm:pt-10 pb-16">
        <div className="text-center">
          <p className="text-[11px] sm:text-xs uppercase tracking-[0.35em] text-[#87BA3A]">Together we build</p>
          <h1 className="mt-3 text-[clamp(26px,4vw,48px)] font-light">
            Our Business <span className="text-[#87BA3A]">Partners</span>
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm sm:text-base text-white/60">
            The companies we work with to deliver immersive 360° experiences.
          </p>
        </div>

        {partners === null && (
          <div className="mt-12 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-6">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="h-40 animate-pulse rounded-2xl bg-white/[0.06]" />
            ))}
          </div>
        )}

        {partners && partners.length === 0 && (
          <p className="mt-16 text-center text-white/50">Partners will appear here soon.</p>
        )}

        {partners && partners.length > 0 && (
          <div className="mt-12 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-6">
            {partners.map((p) => (
              <figure
                key={p._id}
                className="group flex flex-col items-center rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:p-5 transition-all duration-300 hover:-translate-y-1 hover:border-[#87BA3A]/60 hover:bg-white/[0.06]"
              >
                <div className="flex h-24 sm:h-28 w-full items-center justify-center rounded-xl bg-white p-3">
                  <img src={logoUrl(p.logo)} alt={p.name} loading="lazy" className="max-h-full max-w-full object-contain" />
                </div>
                <figcaption className="mt-3 text-center text-xs sm:text-sm leading-snug text-white/80 transition-colors group-hover:text-[#87BA3A]">
                  {p.name}
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default OurPartners;
