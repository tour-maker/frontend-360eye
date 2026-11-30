import { useEffect, useState } from "react";
import "../Clients/clients.css";

const API_URL = import.meta.env.VITE_BACKEND_URL;

// one request shared by the section and the page that decides whether to show the section at all
let partnersReq = null;
const loadPartners = () => {
  if (!partnersReq) {
    partnersReq = fetch(`${API_URL}/public/partners`)
      .then((res) => res.json())
      .then((data) => (data && data.success ? data.partners || [] : []))
      .catch(() => { partnersReq = null; return []; });
  }
  return partnersReq;
};
// true once we know there is at least one partner (pages hide the whole Partners section otherwise)
export const usePartnersExist = () => {
  const [has, setHas] = useState(false);
  useEffect(() => { let on = true; loadPartners().then((l) => on && setHas(l.length > 0)); return () => { on = false; }; }, []);
  return has;
};

// Our Partners. full = its own full-height snap section (About Us / Home), laid out like Our Clients.
const Partners = ({ full = false }) => {
  const [partners, setPartners] = useState([]);

  useEffect(() => { let on = true; loadPartners().then((l) => on && setPartners(l)); return () => { on = false; }; }, []);

  if (partners.length === 0) return null;

  const grid = (
    <div className={full ? "client-grid-vertical" : "flex flex-wrap justify-center gap-4 py-3"}>
      {partners.map((p) => (
        <figure key={p._id} className="group flex w-[100px] flex-col items-center gap-2">
          <div className="client-logo-item">
            <img
              src={`${API_URL}${p.logo}`}
              alt={p.name}
              loading="lazy"
              onError={(e) => {
                e.target.style.opacity = 0.5;
                e.target.style.filter = "none";
              }}
            />
          </div>
          <figcaption className="w-full text-center text-xs leading-tight text-gray-300 transition-colors group-hover:text-[#86BA3A] break-words">
            {p.name}
          </figcaption>
        </figure>
      ))}
    </div>
  );

  if (!full) {
    return (
      <div className="w-full px-4 sm:px-8 lg:px-[5vw] xl:px-[10vw] pt-6 pb-4">
        <h1 data-mtitle="Our Partners" className="text-center text-xl sm:text-2xl font-bold text-white mb-4">Our Business Partners</h1>
        {grid}
      </div>
    );
  }
  return (
    <div className="w-full h-[calc(100svh-9.2svh)] bg-black overflow-y-auto pt-8">
      <div className="w-full text-white py-2 px-2 sm:px-8 lg:px-[5vw] xl:px-[10vw]">
        <h1 data-mtitle="Our Partners" className="text-center text-xl sm:text-2xl font-bold text-white">Our Partners</h1>
        <p className="mt-1 text-center text-sm text-gray-400">Brands and businesses we work with</p>
      </div>
      <div className="client-logos-container px-4 sm:px-8 lg:px-[5vw] xl:px-[10vw] pb-10">{grid}</div>
    </div>
  );
};

export default Partners;
