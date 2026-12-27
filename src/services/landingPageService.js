
import { digitalApi as api } from "./apiInstances";
import publicApiClient from "./publicapiClient";
import env from "../config/env";

const BASE = "/LandingPage";
const unwrap = (res) => res.data?.data ?? res.data;
const multipart = { headers: { "Content-Type": "multipart/form-data" } };

async function upload(path, file) {
  const form = new FormData();
  form.append("file", file);
  const data = unwrap(await api.post(path, form, multipart));
  return data?.url ?? data?.Url;
}

function absoluteReviewMediaUrl(value) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error("The review media upload did not return a URL.");
  }

  const origin = new URL(env.DIGITAL_API_URL).origin;
  const url = new URL(value.trim(), `${origin}/`);
  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("The review media upload returned an invalid URL.");
  }
  return url.href;
}

const landingPageService = {
  // ---------- admin ----------
  async getAll() {
    const data = unwrap(await api.get(`${BASE}/GetAll`));
    return Array.isArray(data) ? data : [];
  },
  async getById(id) {
    return unwrap(await api.get(`${BASE}/GetById/${id}`));
  },
  async create(payload) {
    return unwrap(await api.post(`${BASE}/Create`, payload));
  },
  async update(id, payload) {
    return unwrap(await api.put(`${BASE}/Update/${id}`, payload));
  },
  async delete(id) {
    return unwrap(await api.delete(`${BASE}/Delete/${id}`));
  },
  uploadMedia(file) {
    return upload(`${BASE}/UploadMedia/media/uploadfile`, file);
  },

  // ---------- public ----------
  async getPublished(slug) {
    return unwrap(await api.get(`${BASE}/GetBySlug/public/${encodeURIComponent(slug)}`));
  },

  // new: product with variations (price, colours, sizes, stock) for the landing page
  async getProduct(productId) {
    const response = await publicApiClient.get(`/product/GetbyProductid/${encodeURIComponent(productId)}`);
    return unwrap(response.data);
  },

  uploadReviewMedia(file) {
    return upload(`${BASE}/UploadReviewMedia/media/review-upload`, file)
      .then(absoluteReviewMediaUrl);
  },

  async addReview(slug, payload) {
    return unwrap(
      await api.post(`${BASE}/AddReview/public/${encodeURIComponent(slug)}/reviews`, payload)
    );
  },
};

export default landingPageService;