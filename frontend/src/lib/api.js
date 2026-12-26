export const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
export const WS = process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:4000";

export async function request(path, options = {}) {
  console.log(API)
  console.log(WS);
  const token = typeof window !== "undefined" ? localStorage.getItem("krikbuzz_token") : null;
  const headers = { ...(options.body ? { "Content-Type": "application/json" } : {}), ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${API}${path}`, { ...options, headers, credentials: "include" });
  let data = {};
  try { data = await response.json(); } catch {}
  if (!response.ok)
  { 
    const error = new Error(data.error || `Request failed (${response.status})`); 
    error.status = response.status; 
    throw error; 
  }
  return data;
}
