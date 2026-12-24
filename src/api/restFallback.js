const BASE_URL = "https://jawad-hamad-lace-center-copy-d16bdfcc.base44.app/api";

export async function restEntityRequest(entityName, method, token, { path = "", query, body } = {}) {
  const url = new URL(`${BASE_URL}/entities/${entityName}${path}`);
  if (query) {
    Object.entries(query).forEach(([k, v]) => {
      if (v !== undefined && v !== null) {
        url.searchParams.set(k, typeof v === "string" ? v : JSON.stringify(v));
      }
    });
  }

  const res = await fetch(url.toString(), {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) throw new Error(`${entityName} ${method} failed: ${res.status}`);
  return res.status === 204 ? null : res.json();
}
