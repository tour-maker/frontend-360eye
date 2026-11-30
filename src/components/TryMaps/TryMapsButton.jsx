import { Link, useLocation } from "react-router-dom";

// Menu-bar button to the Tour Map: spinning neon border, pulsing pin with radar ring, shimmering label.
const CSS = `
@keyframes tm-spin { to { transform: rotate(360deg); } }
@keyframes tm-ping { 0% { transform: scale(.6); opacity: .9 } 80%,100% { transform: scale(2.2); opacity: 0 } }
@keyframes tm-bob { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-2px) } }
@keyframes tm-shine { 0% { background-position: -120% 0 } 60%,100% { background-position: 220% 0 } }
.tm-btn { position: relative; display: inline-flex; border-radius: 9999px; padding: 1.5px; overflow: hidden; isolation: isolate;
  box-shadow: 0 0 18px rgba(134,186,58,.35); transition: transform .2s ease, box-shadow .2s ease; }
.tm-btn:hover { transform: translateY(-1px) scale(1.04); box-shadow: 0 0 28px rgba(134,186,58,.6), 0 0 44px rgba(56,189,248,.25); }
.tm-btn::before { content: ""; position: absolute; inset: -150%; z-index: -1;
  background: conic-gradient(from 0deg, #86BA3A, #38bdf8, #a3e635, #22d3ee, #86BA3A); animation: tm-spin 3s linear infinite; }
.tm-in { display: inline-flex; align-items: center; gap: 7px; border-radius: 9999px; background: #050505; padding: 6px 14px 6px 10px; }
.tm-pin { position: relative; width: 16px; height: 16px; display: inline-flex; align-items: center; justify-content: center; animation: tm-bob 1.6s ease-in-out infinite; }
.tm-pin::after { content: ""; position: absolute; left: 50%; bottom: -3px; width: 14px; height: 14px; margin-left: -7px; border-radius: 9999px;
  border: 1.5px solid #86BA3A; animation: tm-ping 1.8s cubic-bezier(0,0,.2,1) infinite; }
.tm-txt { font-size: 13px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; white-space: nowrap;
  background: linear-gradient(100deg, #e7ffd0 0%, #ffffff 40%, #86BA3A 50%, #ffffff 60%, #e7ffd0 100%); background-size: 220% 100%;
  -webkit-background-clip: text; background-clip: text; color: transparent; animation: tm-shine 3.2s ease-in-out infinite; }
.tm-btn.tm-on { box-shadow: 0 0 26px rgba(134,186,58,.7); }
@media (prefers-reduced-motion: reduce) { .tm-btn::before, .tm-pin, .tm-pin::after, .tm-txt { animation: none !important; } }
`;

// Removed from the menu bar (CTO): the map is opened from the Gallery | 360 Map switch on the Showcase360 gallery.
export default function TryMapsButton() {
  return null;
}

export function TryMapsButtonOld({ onClick, className = "" }) {
  const { pathname } = useLocation();
  const on = pathname.startsWith("/tour-map");
  return (
    <>
      <style>{CSS}</style>
      <Link to="/tour-map" onClick={onClick} className={`tm-btn ${on ? "tm-on" : ""} ${className}`} aria-label="360 Map - see all our tours on the map">
        <span className="tm-in">
          <span className="tm-pin" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="#86BA3A"><path d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" /></svg>
          </span>
          <span className="tm-txt">360 Map</span>
        </span>
      </Link>
    </>
  );
}
