const API_BASE = (import.meta?.env?.VITE_SHOP_API_URL || "").replace(/\/+$/, "");

export function createShopApi(token) {
  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  async function request(path, { method = "GET", query, body } = {}) {
    if (!API_BASE) throw new Error("VITE_SHOP_API_URL set nahi hai");
    const url = new URL(`${API_BASE}${path}`);
    if (query) {
      Object.entries(query).forEach(([k, v]) => {
        if (v !== undefined && v !== null) {
          url.searchParams.set(k, typeof v === "string" ? v : JSON.stringify(v));
        }
      });
    }
    const res = await fetch(url.toString(), {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) throw new Error(`${method} ${path} failed: ${res.status}`);
    return res.status === 204 ? null : res.json();
  }

  const entity = (name) => ({
    list: (query) => request(`/entities/${name}`, { query }),
    get: (id) => request(`/entities/${name}/${id}`),
    create: (data) => request(`/entities/${name}`, { method: "POST", body: data }),
    update: (id, data) => request(`/entities/${name}/${id}`, { method: "PUT", body: data }),
    delete: (id) => request(`/entities/${name}/${id}`, { method: "DELETE" }),
    bulkCreate: (rows) => request(`/entities/${name}/bulk`, { method: "POST", body: rows }),
    bulkUpdate: (rows) => request(`/entities/${name}/bulk`, { method: "PUT", body: rows }),
    updateMany: (query, data) => request(`/entities/${name}/update-many`, { method: "PATCH", query, body: data }),
    restore: (id) => request(`/entities/${name}/${id}/restore`, { method: "PUT" }),
  });

  return {
    request,
    appSettings: entity("AppSettings"),
    darkhwast: entity("Darkhwast"),
    partnershipTx: entity("PartnershipTx"),
    orderLineItem: entity("OrderLineItem"),
    orders: entity("Order"),
    hisabAccount: entity("HisabAccount"),
  };
}
