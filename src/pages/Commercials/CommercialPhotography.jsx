import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';

const API_URL = String(import.meta.env.VITE_BACKEND_URL || '').replace(/\/+$/, '');

// 3D ArchViz: three head cards. Each album is placed under a head in admin (3D ArcViz > Category);
// albums left on "Automatic" go by their type (Gallery = Still, Link = Video, Page = Showcase 360).
export const HEADS = [
  { key: 'still', name: 'Still Photo Renders', desc: 'Photorealistic exterior and interior 3D renders' },
  { key: 'video', name: 'Video Renders', desc: '3D walkthroughs and animated property films' },
  { key: 'showcase', name: '360° Photo Renders', desc: 'Interactive 360° 3D virtual tours', go: '/gallery-showcase360' },
];
const AUTO = { Gallery: 'still', Link: 'video', Page: 'showcase' };
export const headOf = (a) => (HEADS.some((h) => h.key === a.head) ? a.head : AUTO[a.albumType] || 'still');
const squash = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
const showDesc = (a) => Boolean(a.albumDesc && a.albumDesc.trim() && squash(a.albumDesc) !== squash(a.albumName));

const Arrow = () => <svg viewBox="0 0 24 24" fill="#87BA3A" className="w-4 h-4"><path d="M8 5v14l11-7z" /></svg>;

const Card = ({ image, title, desc, badge, action, onOpen }) => (
  <div
    role="button"
    tabIndex={0}
    onClick={onOpen}
    onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onOpen()}
    className="cursor-pointer bg-gray-900 flex flex-col w-full max-w-sm sm:max-w-md lg:max-w-lg mx-auto border border-gray-800 hover:border-[#87BA3A]/50 transition-all rounded-xl overflow-hidden"
  >
    <div className="relative h-40 sm:h-44 md:h-48 lg:h-52 bg-gradient-to-br from-gray-800 to-gray-900">
      {image && <img src={image} alt={title} loading="lazy" className="w-full h-full object-cover" />}
      {badge && <span className="absolute top-2 right-2 rounded-full bg-black/70 px-2.5 py-1 text-xs text-white">{badge}</span>}
    </div>
    <div className="flex flex-col p-4 pb-3 text-center">
      <h2 className="text-sm font-medium text-white">{title}</h2>
      {desc && <p className="text-gray-400 text-sm mb-1 line-clamp-2">{desc}</p>}
      <div className="mt-2 flex justify-center">
        <span className="inline-flex items-center justify-center rounded-lg px-4 py-2 gap-2 text-sm sm:text-base text-white border border-[#87BA3A] hover:bg-[#87BA3A]/10 transition-all">
          {action}<Arrow />
        </span>
      </div>
    </div>
  </div>
);

export const CommercialPhotography = () => {
  const { parentId: headKey } = useParams();
  const [albums, setAlbums] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    let alive = true;
    setLoading(true);
    fetch(`${API_URL}/admin/albums?limit=1000`)
      .then((r) => r.json())
      .then((d) => { if (alive) { if (d.success) setAlbums(d.albums || []); else setError('Could not load albums'); } })
      .catch(() => alive && setError('Could not load albums'))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, []);

  const byHead = useMemo(() => {
    const m = { still: [], video: [], showcase: [] };
    [...albums].sort((a, b) => (a.orderNo || 0) - (b.orderNo || 0)).forEach((a) => m[headOf(a)].push(a));
    return m;
  }, [albums]);

  const head = HEADS.find((h) => h.key === headKey);
  // phone header shows this sub-page's name (e.g. "Still Photo Renders") instead of "3D ArchViz"
  useEffect(() => {
    if (head) window.dispatchEvent(new CustomEvent("mobile-title", { detail: { path: window.location.pathname, title: head.name } }));
  }, [head]);

  const openAlbum = (album) => {
    if (album.albumType === 'Gallery') return navigate(`/3darchvizrendering/${album._id}`);
    if (album.albumType === 'Page') return album.albumExtraField ? navigate(`/${album.albumExtraField}`) : undefined;
    if (album.albumType === 'Link' && album.albumExtraField) window.open(album.albumExtraField, '_blank', 'noopener');
  };
  const albumAction = (a) => (a.albumType === 'Gallery' ? 'Show Gallery' : a.albumType === 'Page' ? 'Show Portfolio' : 'Watch Video');

  return (
    <div className="w-full h-[calc(100svh-9.2svh)] bg-black overflow-y-auto pb-10">
      <div className="w-full text-white pt-8 pb-8 px-4 sm:px-8 lg:px-[5vw] xl:px-[10vw]">
        {head && (
          <div className="max-w-7xl mx-auto mb-3">
            <Link to="/3darchvizrendering" className="inline-flex items-center gap-2 rounded-full border border-white/70 bg-white/10 px-4 py-2 text-sm font-medium text-white hover:bg-white hover:text-black transition-colors"><span aria-hidden="true">←</span> All 3D ArchViz</Link>
          </div>
        )}
        <h1 data-mtitle={head ? head.name : '3D ArchViz Rendering'} className="text-center text-[clamp(20px,1.5vw,1.5vw)] text-white font-montserrat font-extralight">
          {head ? head.name : '3D ArchViz Rendering'}
        </h1>
        {head && <p className="mt-2 text-center text-sm text-gray-400">{head.desc}</p>}
      </div>

      {loading && <p className="text-center text-gray-500 text-sm">Loading…</p>}
      {!loading && error && <p className="text-center text-gray-500 text-sm">{error}</p>}
      {!loading && !error && headKey && !head && <p className="text-center text-gray-500 text-sm">This category doesn't exist.</p>}
      {!loading && !error && head && byHead[head.key].length === 0 && <p className="text-center text-gray-500 text-sm">No albums here yet.</p>}

      {!loading && !error && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 lg:gap-10 max-w-7xl mx-auto px-4 sm:px-8">
          {!headKey &&
            HEADS.map((h) => {
              const list = byHead[h.key];
              const cover = list.find((a) => a.albumPhoto);
              return (
                <Card
                  key={h.key}
                  image={cover ? `${API_URL}${cover.albumPhoto}` : ''}
                  title={h.name}
                  desc={h.desc}
                  badge={!h.go && list.length ? `${list.length} album${list.length > 1 ? 's' : ''}` : ''}
                  action="Explore"
                  onOpen={() => navigate(h.go || `/3darchvizrendering/category/${h.key}`)}
                />
              );
            })}
          {head &&
            byHead[head.key].map((a) => (
              <Card
                key={a._id}
                image={a.albumPhoto ? `${API_URL}${a.albumPhoto}` : ''}
                title={a.albumName}
                desc={showDesc(a) ? a.albumDesc : ''}
                action={albumAction(a)}
                onOpen={() => openAlbum(a)}
              />
            ))}
        </div>
      )}
    </div>
  );
};
