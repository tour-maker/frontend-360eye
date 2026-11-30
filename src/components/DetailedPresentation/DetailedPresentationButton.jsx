import { useEffect, useState } from "react";
import { getSiteSettings, siteFileUrl } from "../../services/siteSettingsPublic";

// "View Detailed Presentation" - link set in admin panel > Website Settings. Hidden when empty.
const DetailedPresentationButton = ({ className = "" }) => {
  const [s, setS] = useState(null);
  useEffect(() => {
    let alive = true;
    getSiteSettings().then((d) => alive && setS(d || {}));
    return () => { alive = false; };
  }, []);
  if (!s?.presentationUrl) return null;
  return (
    <a
      href={siteFileUrl(s.presentationUrl)}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
    >
      <svg className="mr-2 shrink-0" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#86BA3A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M2 3h20" /><path d="M3 3v11a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V3" /><path d="M12 16v5M8 21h8" /><path d="M7 12l3-3 3 2 4-4" />
      </svg>
      {s.presentationLabel || "View Detailed Presentation"}
    </a>
  );
};

export default DetailedPresentationButton;
