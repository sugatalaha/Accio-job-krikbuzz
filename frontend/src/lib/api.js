export const API = process.env.NEXT_PUBLIC_API_URL || "https://accio-job-krikbuzz.onrender.com";
export const WS = process.env.NEXT_PUBLIC_WS_URL || "wss://accio-job-krikbuzz.onrender.com";

export async function request(path, options = {}) {
  const token = typeof window !== "undefined" ? localStorage.getItem("krikbuzz_token") : null;
  const headers = { ...(options.body ? { "Content-Type": "application/json" } : {}), ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${API}${path}`, { ...options, headers, credentials: "include" });
  let data = {};
  try { data = await response.json(); } catch {}
  if (!response.ok) { const error = new Error(data.error || `Request failed (${response.status})`); error.status = response.status; throw error; }
  return data;
}
