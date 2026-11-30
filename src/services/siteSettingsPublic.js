const API_URL = String(import.meta.env.VITE_BACKEND_URL || "").replace(/\/+$/, "");
let pending = null;

// Website-wide settings set in the admin panel (Website Settings page). Fetched once per page load.
export const getSiteSettings = () => {
  if (!pending) {
    pending = fetch(`${API_URL}/public/site-settings`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => (j && j.success ? j.data : {}))
      .catch(() => ({}));
  }
  return pending;
};

export const siteFileUrl = (u) => (u && u.startsWith("/uploads/") ? `${API_URL}${u}` : u || "");
