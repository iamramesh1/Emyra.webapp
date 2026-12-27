import { digitalApi } from "./apiInstances";

function unwrap(response) {
  let payload = response?.data ?? response;
  for (let depth = 0; depth < 4; depth += 1) {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) break;
    if (payload.success === false || payload.Success === false) {
      throw new Error(payload.message ?? payload.Message ?? "The FAQ/policy request failed.");
    }
    const nested = payload.data ?? payload.Data;
    if (nested === undefined || nested === payload) break;
    payload = nested;
  }
  return payload;
}

function rows(response) {
  const payload = unwrap(response);
  const items = payload?.items ?? payload?.Items ?? payload;
  if (!Array.isArray(items)) {
    throw new Error("The FAQ/policy API returned an invalid list response.");
  }
  return items;
}

const value = (item, ...keys) => {
  for (const key of keys) {
    if (item?.[key] !== undefined && item[key] !== null) return item[key];
  }
  return "";
};

function normalizeFaq(item) {
  return {
    id: value(item, "id", "Id", "faqId", "FaqId", "FAQId"),
    title: value(item, "title", "Title", "question", "Question"),
    content: value(item, "content", "Content", "answer", "Answer"),
  };
}

function normalizePolicy(item) {
  return {
    policyId: value(item, "policyId", "PolicyId", "id", "Id"),
    policyCode: value(item, "policyCode", "PolicyCode"),
    policyName: value(item, "policyName", "PolicyName", "name", "Name", "title", "Title"),
    policyType: value(item, "policyType", "PolicyType"),
    description: value(item, "description", "Description", "content", "Content"),
    effectiveFrom: value(item, "effectiveFrom", "EffectiveFrom"),
    effectiveTo: value(item, "effectiveTo", "EffectiveTo"),
    isActive: value(item, "isActive", "IsActive") !== false,
  };
}

function hasId(id) {
  return id !== undefined && id !== null && id !== "" && id !== 0 && id !== "0";
}

function createCrud({ base, idField, normalize, deactivate = false }) {
  return {
    async getAll() {
      return rows(await digitalApi.get(`${base}/GetAllAdmin`)).map(normalize);
    },
    async save(item) {
      const id = item[idField];
      const response = hasId(id)
        ? await digitalApi.put(`${base}/Update/${encodeURIComponent(id)}`, item)
        : await digitalApi.post(`${base}/Create`, item);
      return unwrap(response);
    },
    async remove(id) {
      const action = deactivate ? "Deactivate" : "Delete";
      return unwrap(await digitalApi.delete(`${base}/${action}/${encodeURIComponent(id)}`));
    },
  };
}

export const faqService = {
  ...createCrud({
    base: "/FAQ",
    idField: "id",
    normalize: normalizeFaq,
  }),
  async getPublic() {
    return rows(await digitalApi.get("/FAQ/GetAll")).map(normalizeFaq);
  },
};

export const policyService = {
  ...createCrud({
    base: "/Policy",
    idField: "policyId",
    normalize: normalizePolicy,
    deactivate: true,
  }),
  async getPublic() {
    return rows(await digitalApi.get("/Policy/GetAll")).map(normalizePolicy);
  },
};
