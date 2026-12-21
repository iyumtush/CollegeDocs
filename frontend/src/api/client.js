export const API_BASE = (import.meta.env.VITE_API_BASE || "https://collegedocs.onrender.com").replace(/\/+$/, "");

export function apiUrl(path) {
  return `${API_BASE}${path.startsWith("/") ? path : `/${path}`}`;
}

export function getAuthHeaders(token, extra = {}) {
  const headers = { ...extra };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}
