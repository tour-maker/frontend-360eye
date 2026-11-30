import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { PAGES, KEYWORDS, DEFAULT_IMAGE } from "./seoPages";

const API_URL = String(import.meta.env.VITE_BACKEND_URL || "").replace(/\/+$/, "");
const norm = (u) => {
  let v = String(u || "").trim().replace(/^https?:\/\/[^/]+/i, "").split(/[?#]/)[0];
  if (!v.startsWith("/")) v = `/${v}`;
  return v.replace(/\/+$/, "") || "/";
};

let adminSeo = null; // admin panel > SEO entries, loaded once
const loadAdminSeo = () => {
  if (!adminSeo) {
    adminSeo = fetch(`${API_URL}/public/seo`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        const m = new Map();
        for (const s of (j && j.seos) || []) m.set(norm(s.pageUrl), s);
        return m;
      })
      .catch(() => new Map());
  }
  return adminSeo;
};

const setMeta = (attr, key, value) => {
  if (!value) return;
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", value);
};
const setCanonical = (href) => {
  let el = document.head.querySelector('link[rel="canonical"]');
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", "canonical");
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
};
const abs = (u) => (!u ? "" : /^https?:\/\//i.test(u) ? u : u.startsWith("/uploads/") ? `${API_URL}${u}` : `${window.location.origin}${u}`);

// Keeps title / description / keywords / social preview tags right for every page.
export default function SeoManager() {
  const { pathname } = useLocation();
  const [admin, setAdmin] = useState(null);

  useEffect(() => {
    let alive = true;
    loadAdminSeo().then((m) => alive && setAdmin(m));
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    const path = norm(pathname);
    const base = PAGES[path];
    const custom = admin && admin.get(path);
    if (!base && !custom) return; // album / blog post / tour pages manage their own tags
    const title = (custom && custom.pageTitle) || base.title;
    const description = (custom && custom.pageDescription) || base.description;
    const keywords = custom && custom.keyword ? `${custom.keyword}, ${KEYWORDS}` : KEYWORDS;
    const image = abs((custom && custom.thumbnail) || DEFAULT_IMAGE);
    const url = `${window.location.origin}${path === "/" ? "/" : path}`;

    document.title = title;
    setMeta("name", "description", description);
    setMeta("name", "keywords", keywords);
    setMeta("property", "og:title", title);
    setMeta("property", "og:description", description);
    setMeta("property", "og:url", url);
    setMeta("property", "og:image", image);
    setMeta("property", "og:type", "website");
    setMeta("property", "og:site_name", "360EYE");
    setMeta("name", "twitter:card", "summary_large_image");
    setMeta("name", "twitter:title", title);
    setMeta("name", "twitter:description", description);
    setMeta("name", "twitter:image", image);
    setCanonical(url);
  }, [pathname, admin]);

  return null;
}
