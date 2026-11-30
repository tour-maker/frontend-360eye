import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { getSiteSettings, siteFileUrl } from "../../services/siteSettingsPublic";

// YouTube / Vimeo / Google Drive links play in their own player; anything else plays as a video file.
export const toPlayer = (raw) => {
  const u = siteFileUrl(raw);
  let m = u.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/i);
  if (m) return { type: "iframe", src: `https://www.youtube.com/embed/${m[1]}?autoplay=1&rel=0&playsinline=1` };
  m = u.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (m) return { type: "iframe", src: `https://player.vimeo.com/video/${m[1]}?autoplay=1` };
  m = u.match(/drive\.google\.com\/file\/d\/([\w-]+)/i);
  if (m) return { type: "iframe", src: `https://drive.google.com/file/d/${m[1]}/preview` };
  return { type: "video", src: u };
};

const ProfileVideoButton = () => {
  const [url, setUrl] = useState("");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    getSiteSettings().then((s) => alive && setUrl(s?.aboutVideoUrl || ""));
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!url) return null;
  const player = toPlayer(url);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-2 inline-flex items-center gap-2 rounded-full border border-[#86BA3A] px-5 py-2 text-sm text-white hover:bg-[#86BA3A] hover:text-black transition-colors"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
        Watch Profile Video
      </button>
      {open &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="360EYE profile video"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/90 p-4"
          >
            <button
              type="button"
              aria-label="Close video"
              onClick={() => setOpen(false)}
              className="absolute right-4 top-4 h-10 w-10 rounded-full bg-white/10 text-2xl leading-none text-white hover:bg-white/20"
            >
              ×
            </button>
            <div onClick={(e) => e.stopPropagation()} className="w-full max-w-5xl">
              <div className="relative w-full overflow-hidden rounded-lg bg-black" style={{ paddingTop: "56.25%" }}>
                {player.type === "iframe" ? (
                  <iframe
                    src={player.src}
                    title="360EYE profile video"
                    allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
                    allowFullScreen
                    className="absolute inset-0 h-full w-full border-0"
                  />
                ) : (
                  <video src={player.src} controls autoPlay playsInline className="absolute inset-0 h-full w-full" />
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};

export default ProfileVideoButton;
