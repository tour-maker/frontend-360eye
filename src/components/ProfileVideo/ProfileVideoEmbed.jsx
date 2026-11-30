import { useEffect, useState } from "react";
import { getSiteSettings, siteFileUrl } from "../../services/siteSettingsPublic";

// About Us: "Company Profile Video" opens the profile video (admin > Website Settings > Profile Video) in a new tab.
const DEFAULT_VIDEO = "https://youtu.be/uNsy7MjG9YM";

const ProfileVideoEmbed = () => {
  const [url, setUrl] = useState(DEFAULT_VIDEO);
  useEffect(() => {
    let alive = true;
    getSiteSettings().then((s) => alive && s?.aboutVideoUrl && setUrl(siteFileUrl(s.aboutVideoUrl)));
    return () => { alive = false; };
  }, []);
  return (
    // padding keeps the green glow from being clipped by the About section's scroll box
    <div className="shrink-0 px-4 pt-3 pb-5">
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      // same look as "View Detailed Presentation" on the Showcase360 page
      className="min-w-[min(290px,100%)] whitespace-nowrap inline-flex items-center justify-center h-10 px-6 bg-black rounded-lg text-gray-200 hover:text-white transition-colors duration-200 shadow-md buttonShadow [text-shadow:none]"
    >
      <svg className="mr-2 shrink-0" width="16" height="16" viewBox="0 0 24 24" fill="#86BA3A" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
      Company Profile Video
    </a>
    </div>
  );
};

export default ProfileVideoEmbed;
