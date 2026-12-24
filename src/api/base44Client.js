import { createClient } from "@base44/sdk";

const BASE_URL = "https://jawad-hamad-lace-center-copy-d16bdfcc.base44.app/api";
const APP_ID = "6b26ca52fe9f5cead16bdfcc";

export function createAppClient(token) {
  return createClient({
    appId: APP_ID,
    baseUrl: BASE_URL,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

function makeEntityApi(client, entityName) {
  const entity = client.entities[entityName];
  return {
    list: ({ q, limit = 500, skip = 0, sortBy = "-created_date" } = {}) =>
      entity.list({ q, limit, skip, sort_by: sortBy }),
    get: (id) => entity.get(id),
    create: (data) => entity.create(data),
    update: (id, data) => entity.update(id, data),
    delete: (id) => entity.delete(id),
    deleteMany: (filter) => entity.deleteMany(filter),
    bulkCreate: (rows) => entity.bulkCreate(rows),
    restore: (id) => entity.restore(id),
  };
}

export function createApi(token) {
  const client = createAppClient(token);
  return {
    client,
    appSettings: makeEntityApi(client, "AppSettings"),
    darkhwast: makeEntityApi(client, "Darkhwast"),
    partnershipTx: makeEntityApi(client, "PartnershipTx"),
    orderLineItem: makeEntityApi(client, "OrderLineItem"),
    orders: makeEntityApi(client, "Order"),
    hisabAccount: makeEntityApi(client, "HisabAccount"),
  };
}
