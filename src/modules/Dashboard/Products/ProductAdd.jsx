import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import {
  FaPlus, FaTrash, FaTimes, FaMagic, FaSpinner, FaCheckCircle, FaExclamationCircle, FaStar,
} from "react-icons/fa";
import axios from "axios";
import env from "../../../config/env";
import categoryService from "../../../services/categoryService";

// ==========================================
// CONFIG
// ==========================================
const API_BASE = `${env.DIGITAL_API_URL}/Product`;
const api = axios.create({ baseURL: env.DIGITAL_API_URL });
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("accessToken");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

const BRAND_OPTIONS = ["EMYRA", "AMARUD"];
const STATUS_OPTIONS = ["Active", "Inactive", "Draft"];
const GST_OPTIONS = [5, 12, 18, 28];
const MAX_TITLE = 200;       // Amazon title limit
const MAX_BULLETS = 5;       // Amazon bullet limit
const MAX_IMAGES = 9;        // 1 main + 8 others
const MAX_IMAGE_MB = 5;
const MAX_VIDEO_MB = 50;
const MIN_IMAGE_PX = 1000;   // Amazon: longest side >= 1000px enables zoom. Lower to 500 if you must.
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/jpg", "image/webp", "image/gif"];
const HSN_REGEX = /^\d{4}(\d{2})?(\d{2})?$/;
const SKU_REGEX = /^[A-Za-z0-9._-]{1,40}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+\d][\d\s-]{7,19}$/;

const VARIANT_TYPES = [
  { value: "None", label: "No variations" },
  { value: "Colour", label: "Colour" },
  { value: "ColourSize", label: "Colour + Size" },
  { value: "NumberOfItems", label: "Number of items (pack of N)" },
  { value: "Style", label: "Style (e.g. Front load / Top load)" },
  { value: "Combo", label: "Combo (bundle of different products)" },
];

const newVariant = () => ({
  key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  sku: "", colour: "", size: "", style: "", itemCount: "", price: "", mrp: "", stock: "", barcode: "", images: [],
});

const EMPTY_FORM = {
  brand: "", productName: "", sku: "", productCode: "", trader: "", modelNumber: "",
  amazonProductType: "", status: "Active", isActive: true,
  category: "", parentSubCategory: "", subCategory: "",
  price: "", mrp: "", stock: "", hsnCode: "", gstRate: "", codCharge: "",
  barcode: "", gtinExempt: false,
  color: "", size: "", material: "", weight: "", dimensions: "",
  variantType: "None", variants: [], comboItems: [],
  bulletPoints: ["", "", "", "", ""], shortDescription: "", longDescription: "", tags: "",
  images: [], video: null,
  countryOfOrigin: "India",
  manufacturer: "", manufacturerContact: "", manufacturerEmail: "", manufacturerAddress: "",
  packerName: "", packerContact: "", packerEmail: "", packerAddress: "",
};
const MANUFACTURER_PACKER_FIELDS = [
  ["manufacturer", "packerName"],
  ["manufacturerContact", "packerContact"],
  ["manufacturerEmail", "packerEmail"],
  ["manufacturerAddress", "packerAddress"],
];

// ==========================================
// HELPERS
// ==========================================
const catName = (i) => i?.CategoryName ?? i?.categoryName ?? i?.Name ?? i?.name ?? "";
const subName = (i) => i?.SubCategoryName ?? i?.subCategoryName ?? i?.Name ?? i?.name ?? "";
const childrenOf = (n) =>
  n?.SubCategories ?? n?.subCategories ?? n?.Subcategories ?? n?.subcategories ?? n?.Children ?? n?.children ?? [];

// GS1 check digit for EAN-8 / UPC-A / EAN-13 / GTIN-14
function isValidGtin(s) {
  if (!/^(\d{8}|\d{12,14})$/.test(s)) return false;
  const d = s.split("").map(Number);
  const check = d.pop();
  const sum = d.reverse().reduce((a, n, i) => a + n * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

function getSavedProductId(response) {
  let payload = response?.data ?? response;
  for (let depth = 0; depth < 4; depth += 1) {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) break;
    const id = payload.Id ?? payload.id ?? payload.ProductId ?? payload.productId;
    if (id) return id;
    payload = payload.Data ?? payload.data;
  }
  return null;
}

const unwrap = (res) => res?.data?.Data ?? res?.data?.data ?? res?.data;

function apiFailed(response) {
  const body = response?.data ?? response;
  return body?.success === false || body?.Success === false;
}

function apiMessage(response, fallback) {
  const body = response?.data ?? response;
  return body?.message ?? body?.Message ?? fallback;
}

// Product files live on the media/API host. emyra.in returns the website HTML for these paths.
function toPublicMediaUrl(url) {
  if (typeof url !== "string" || !url.trim()) return url;
  try {
    const mediaOrigin = new URL(env.MEDIA_BASE_URL || env.DIGITAL_API_URL).origin;
    const parsed = new URL(url, `${mediaOrigin}/`);
    if (/^\/uploads\/(?:product-(?:images|videos)|landing-pages)\//i.test(parsed.pathname)) {
      return new URL(`${parsed.pathname}${parsed.search}${parsed.hash}`, `${mediaOrigin}/`).toString();
    }
  } catch { /* keep the original URL */ }
  return url;
}

// UploadTempImages must return { Data: { ImageUrls: ["https://..."] } }.
function readImageUrls(response) {
  if (apiFailed(response)) throw new Error(apiMessage(response, "Image upload failed."));
  const data = response?.data?.Data ?? response?.data?.data ?? response?.data ?? response;
  const urls = data?.ImageUrls ?? data?.imageUrls ?? data?.Urls ?? data?.urls;
  if (!Array.isArray(urls) || urls.some((url) =>
    typeof url !== "string" ||
    (!/^https?:\/\//i.test(url) && !/^\/(?:ProductImages|uploads\/product-images)\/[^?#]+/i.test(url))
  )) {
    throw new Error("Image upload API must return public HTTP/HTTPS URLs or public product-image paths.");
  }
  return urls.map(toPublicMediaUrl);
}

function readImageSize(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve({ w: img.naturalWidth, h: img.naturalHeight }); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("unreadable")); };
    img.src = url;
  });
}

// Type, size and pixel-size checks. Returns the accepted files and the last error message.
async function filterImages(files) {
  const ok = [];
  let msg = "";
  for (const f of files) {
    if (!IMAGE_TYPES.includes(f.type)) { msg = `${f.name}: use PNG, JPG, WebP or GIF.`; continue; }
    if (f.size > MAX_IMAGE_MB * 1048576) { msg = `${f.name}: must be ${MAX_IMAGE_MB} MB or smaller.`; continue; }
    try {
      const { w, h } = await readImageSize(f);
      if (Math.max(w, h) < MIN_IMAGE_PX) {
        msg = `${f.name}: ${w}×${h}px is too small. Amazon needs at least ${MIN_IMAGE_PX}px on the longest side.`;
        continue;
      }
      ok.push(f);
    } catch {
      msg = `${f.name}: could not be read as an image.`;
    }
  }
  return { ok, msg };
}

// Uploads only files that have not been uploaded yet (cache: WeakMap<File, url>),
// so a retry never uploads the same image twice.
async function uploadImageFiles(files, cache) {
  if (!files?.length) return [];
  const pending = files.filter((f) => !cache.has(f));
  if (pending.length) {
    const fd = new FormData();
    pending.forEach((file) => fd.append("images", file));
    const urls = readImageUrls(await api.post(`${API_BASE}/UploadTempImages`, fd));
    if (urls.length !== pending.length) {
      throw new Error(`Image upload returned ${urls.length} URLs for ${pending.length} files.`);
    }
    pending.forEach((f, i) => cache.set(f, urls[i]));
  }
  return files.map((f) => cache.get(f));
}

function mapToApi(f, companyId, productImageUrls = [], variantImageUrls = {}) {
  const rows = f.variantType !== "None" && f.variantType !== "Combo";
  return {
    CompanyId: companyId,
    SKU: f.sku.trim(),
    ProductCode: f.productCode.trim(),
    ProductsName: f.productName.trim(),
    Brand: f.brand,
    Trader: f.trader,
    ModelNumber: f.modelNumber,
    AmazonProductType: f.amazonProductType.trim().toUpperCase(),
    Category: f.category,
    ParentSubCategory: f.parentSubCategory,
    SubCategory: f.subCategory,
    ShortDescription: f.shortDescription,
    LongDescription: f.longDescription,
    BulletPoints: f.bulletPoints.map((b) => b.trim()).filter(Boolean),
    Price: rows ? 0 : Number(f.price) || 0,
    MRP: Number(f.mrp) || 0,
    Stock: rows ? 0 : parseInt(f.stock, 10) || 0,
    HSNCode: f.hsnCode.trim(),
    GSTPercentage: Number(f.gstRate) || 0,
    CODCharge: Number(f.codCharge) || 0,
    Barcode: rows || f.gtinExempt ? "" : f.barcode.trim(),
    GtinExempt: !!f.gtinExempt,
    Weight: Number(f.weight) || 0,
    Dimensions: f.dimensions,
    Material: f.material,
    Color: f.variantType === "None" ? f.color : "",
    Size: f.variantType === "None" ? f.size : "",
    CountryOfOrigin: f.countryOfOrigin,
    Manufacturer: f.manufacturer,
    ManufacturerAddress: f.manufacturerAddress,
    ManufacturerContact: f.manufacturerContact,
    ManufacturerEmail: f.manufacturerEmail,
    PackerName: f.packerName,
    PackerAddress: f.packerAddress,
    PackerContact: f.packerContact,
    PackerEmail: f.packerEmail,
    Tags: f.tags,
    ImageUrls: productImageUrls,
    VariantType: f.variantType,
    Variants: rows
      ? f.variants.map((v) => ({
          SKU: v.sku.trim(), Colour: v.colour, Size: v.size, Style: v.style,
          ItemCount: parseInt(v.itemCount, 10) || 0,
          Price: Number(v.price) || 0, MRP: Number(v.mrp) || 0, Stock: parseInt(v.stock, 10) || 0,
          Barcode: f.gtinExempt ? "" : v.barcode.trim(),
          ImageUrls: variantImageUrls[v.key] || [],
        }))
      : [],
    ComboItems:
      f.variantType === "Combo"
        ? f.comboItems.map((c) => ({ ChildProductId: c.productId, Quantity: parseInt(c.quantity, 10) || 1 }))
        : [],
    IsActive: f.isActive,
    Status: f.status,
  };
}

// Returns { fieldKey: message }. Mirrors ProductValidator.cs.
function validate(f, { needsParent, needsLeaf }) {
  const e = {};
  const rows = f.variantType !== "None" && f.variantType !== "Combo";

  if (!f.brand) e.brand = "Select a brand.";
  if (!f.productName.trim()) e.productName = "Enter a product title.";
  else if (f.productName.length > MAX_TITLE) e.productName = `Keep the title under ${MAX_TITLE} characters.`;
  if (!f.sku.trim()) e.sku = "Enter a SKU.";
  else if (!SKU_REGEX.test(f.sku.trim())) e.sku = "Use letters, numbers, . _ - only (max 40).";
  if (!f.amazonProductType.trim()) e.amazonProductType = "Enter the Amazon product type.";

  if (!f.category) e.category = "Select a category.";
  if (needsParent && !f.parentSubCategory) e.parentSubCategory = "Select a parent sub category.";
  if (needsLeaf && !f.subCategory) e.subCategory = "Select a sub category.";

  if (!rows) {
    if (!(Number(f.price) > 0)) e.price = "Enter a selling price.";
    if (!(parseInt(f.stock, 10) >= 0)) e.stock = "Enter stock quantity (0 or more).";
  }
  if (Number(f.mrp) > 0 && Number(f.price) > Number(f.mrp)) e.price = "Price cannot be higher than MRP.";
  if (!f.hsnCode.trim()) e.hsnCode = "Enter an HSN code.";
  else if (!HSN_REGEX.test(f.hsnCode.trim())) e.hsnCode = "HSN must be 4, 6 or 8 digits.";
  if (!f.gstRate) e.gstRate = "Select a GST rate.";

  if (!f.gtinExempt) {
    if (!rows) {
      if (!isValidGtin(f.barcode.trim())) e.barcode = "Enter a valid EAN/UPC (8, 12, 13 or 14 digits), or tick 'No barcode'.";
    } else {
      const bad = f.variants.findIndex((v) => !isValidGtin(v.barcode.trim()));
      if (bad >= 0) e.variants = `Variation ${bad + 1}: enter a valid EAN/UPC.`;
      const codes = f.variants.map((v) => v.barcode.trim());
      if (!e.variants && new Set(codes).size !== codes.length) e.variants = "Variation barcodes must be unique.";
    }
  }

  if (f.variantType === "Combo") {
    if (!f.comboItems.length) e.combo = "Add at least one product to the combo.";
  } else if (rows) {
    if (!f.variants.length) e.variants = "Add at least one variation.";
    else if (!e.variants) {
      for (const [i, v] of f.variants.entries()) {
        const n = `Variation ${i + 1}: `;
        if (!SKU_REGEX.test(v.sku.trim())) { e.variants = `${n}enter a valid SKU.`; break; }
        if (["Colour", "ColourSize"].includes(f.variantType) && !v.colour.trim()) { e.variants = `${n}colour is required.`; break; }
        if (f.variantType === "ColourSize" && !v.size.trim()) { e.variants = `${n}size is required.`; break; }
        if (f.variantType === "NumberOfItems" && !(parseInt(v.itemCount, 10) > 0)) { e.variants = `${n}number of items is required.`; break; }
        if (f.variantType === "Style" && !v.style.trim()) { e.variants = `${n}style is required.`; break; }
        if (!v.images || v.images.length === 0) { e.variants = `${n}upload at least one variation image.`; break; }
        if (v.images.length > MAX_IMAGES) { e.variants = `${n}maximum ${MAX_IMAGES} images are allowed.`; break; }
        if (v.images.some((file) => !IMAGE_TYPES.includes(file.type) || file.size > MAX_IMAGE_MB * 1048576)) {
          e.variants = `${n}use PNG, JPG, WebP or GIF images up to ${MAX_IMAGE_MB} MB each.`; break;
        }
        if (!(Number(v.price) > 0)) { e.variants = `${n}price is required.`; break; }
        if (Number(v.mrp) > 0 && Number(v.price) > Number(v.mrp)) { e.variants = `${n}price cannot be higher than MRP.`; break; }
      }
      const skus = f.variants.map((v) => v.sku.trim().toLowerCase());
      if (!e.variants && (new Set(skus).size !== skus.length || skus.includes(f.sku.trim().toLowerCase())))
        e.variants = "Variation SKUs must be unique and different from the parent SKU.";
    }
  }

  if (!f.bulletPoints.some((b) => b.trim())) e.bulletPoints = "Add at least one bullet point.";
  if (f.longDescription.trim().length < 30) e.longDescription = "Write a product description (at least 30 characters).";

  if (!f.images.length) e.images = "Add at least one image. The first image is the Amazon main image.";
  if (f.video && f.video.size > MAX_VIDEO_MB * 1048576) e.video = `Video must be under ${MAX_VIDEO_MB} MB.`;

  if (!f.countryOfOrigin.trim()) e.countryOfOrigin = "Enter the country of origin.";
  if (!f.manufacturer.trim()) e.manufacturer = "Enter the manufacturer name.";
  if (!f.manufacturerContact.trim() || !PHONE_REGEX.test(f.manufacturerContact.trim())) e.manufacturerContact = "Enter a valid contact number.";
  if (f.manufacturerEmail && !EMAIL_REGEX.test(f.manufacturerEmail)) e.manufacturerEmail = "Enter a valid email.";
  if (!f.packerName.trim()) e.packerName = "Enter the packer name.";
  if (!f.packerContact.trim() || !PHONE_REGEX.test(f.packerContact.trim())) e.packerContact = "Enter a valid contact number.";
  if (f.packerEmail && !EMAIL_REGEX.test(f.packerEmail)) e.packerEmail = "Enter a valid email.";
  return e;
}

// ==========================================
// STYLES
// ==========================================
const inputStyle = {
  background: "var(--surface2)", border: "1px solid var(--border)", borderRadius: 8, padding: "10px 12px",
  color: "var(--text)", fontSize: 14, outline: "none", width: "100%", boxSizing: "border-box", fontFamily: "inherit",
};
const labelStyle = { fontSize: 13, color: "var(--text2)", fontWeight: 600 };
const hintStyle = { fontSize: 12, color: "var(--text2)" };
const errStyle = { fontSize: 12, color: "#f87171" };
const primaryButtonStyle = {
  display: "flex", alignItems: "center", gap: 8, padding: "11px 22px", background: "var(--accent)", color: "#fff",
  border: "none", borderRadius: 10, fontWeight: 600, fontSize: 14, cursor: "pointer",
};
const secondaryButtonStyle = {
  display: "flex", alignItems: "center", gap: 8, padding: "10px 16px", background: "var(--surface2)", color: "var(--text)",
  border: "1px solid var(--border)", borderRadius: 10, fontWeight: 600, fontSize: 14, cursor: "pointer",
};
const iconButtonStyle = {
  width: 34, height: 34, borderRadius: 8, border: "1px solid var(--border)", background: "var(--surface2)",
  color: "var(--text2)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0,
};
const cardStyle = {
  background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius)", padding: 24, marginBottom: 20,
};
const grid3 = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 16 };

// ==========================================
// SMALL COMPONENTS
// ==========================================
function Field({ id, label, required, error, hint, children }) {
  return (
    <div data-field={id} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <label style={labelStyle}>
        {label}
        {required && <span style={{ color: "#f87171" }}> *</span>}
      </label>
      {children}
      {error ? <span role="alert" style={errStyle}>{error}</span> : hint ? <span style={hintStyle}>{hint}</span> : null}
    </div>
  );
}

function Section({ id, title, description, children }) {
  return (
    <section id={id} style={cardStyle}>
      <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 20, margin: 0 }}>{title}</h2>
      {description && <p style={{ ...hintStyle, margin: "4px 0 18px" }}>{description}</p>}
      {!description && <div style={{ height: 16 }} />}
      {children}
    </section>
  );
}

function Thumb({ file, isMain, onRemove, onMakeMain }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return (
    <div style={{ width: 104 }}>
      <div style={{ position: "relative", width: 104, height: 104 }}>
        <img src={url} alt={file.name} style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 8, border: `2px solid ${isMain ? "var(--accent)" : "var(--border)"}` }} />
        <button type="button" aria-label={`Remove ${file.name}`} onClick={onRemove}
          style={{ position: "absolute", top: 4, right: 4, width: 22, height: 22, border: 0, borderRadius: "50%", color: "#fff", background: "#dc2626", cursor: "pointer" }}>×</button>
      </div>
      {isMain ? (
        <div style={{ fontSize: 12, color: "var(--accent)", marginTop: 4, display: "flex", alignItems: "center", gap: 4 }}><FaStar /> Main image</div>
      ) : (
        <button type="button" onClick={onMakeMain} style={{ border: 0, background: "transparent", color: "var(--text2)", fontSize: 12, cursor: "pointer", marginTop: 4, padding: 0 }}>Make main image</button>
      )}
    </div>
  );
}

// Variation image preview. Each object URL is released when the file changes or unmounts.
function VariantThumb({ file, onRemove }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);
  return (
    <div style={{ width: 92 }}>
      <div style={{ position: "relative", width: 92, height: 92 }}>
        <img src={url} alt={file.name} style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 8, border: "1px solid var(--border)" }} />
        <button type="button" aria-label={`Remove ${file.name}`} onClick={onRemove}
          style={{ position: "absolute", top: 4, right: 4, width: 22, height: 22, border: 0, borderRadius: "50%", color: "#fff", background: "#dc2626", cursor: "pointer" }}>×</button>
      </div>
      <div style={{ ...hintStyle, marginTop: 4, overflowWrap: "anywhere" }}>{file.name}</div>
    </div>
  );
}

// ==========================================
// PAGE
// ==========================================
function ProductAdd({ companyId, onCreated, onCancel }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [sameManufacturerAndPacker, setSameManufacturerAndPacker] = useState(false);
  const [errors, setErrors] = useState({});
  const [categories, setCategories] = useState([]);
  const [comboOptions, setComboOptions] = useState([]);
  const [comboPick, setComboPick] = useState("");
  const [saving, setSaving] = useState(false);
  const [phase, setPhase] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [done, setDone] = useState(null);

  // Survives retries: once the product exists we never create it twice.
  const progress = useRef({ id: null, code: null, video: false });
  // File -> uploaded URL, so a retry never uploads the same image twice.
  const uploaded = useRef(new WeakMap());

  useEffect(() => {
    let active = true;
    categoryService.getCategories()
      .then((rows) => active && setCategories(rows))
      .catch(() => active && setSubmitError("Categories could not be loaded; check the category API."));
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (form.variantType !== "Combo" || comboOptions.length) return;
    api.get(`${API_BASE}/GetAllAdmin`, { params: { page: 1, pageSize: 200 } }).then((res) => {
      const p = unwrap(res);
      const rows = p?.items ?? p?.Items ?? [];
      setComboOptions(rows.map((r) => ({
        id: r.Id ?? r.id,
        name: r.ProductsName ?? r.productsName ?? r.ProductName ?? r.productName ?? "",
        sku: r.SKU ?? r.sku ?? "",
      })));
    }).catch(() => {});
  }, [form.variantType, comboOptions.length]);

  const set = (key) => (e) => {
    const val = e?.target ? (e.target.type === "checkbox" ? e.target.checked : e.target.value) : e;
    const sharedPair = sameManufacturerAndPacker
      ? MANUFACTURER_PACKER_FIELDS.find(([manufacturerField, packerField]) =>
        key === manufacturerField || key === packerField)
      : null;
    const sharedFieldKey = sharedPair
      ? (key === sharedPair[0] ? sharedPair[1] : sharedPair[0])
      : null;
    setForm((f) => ({ ...f, [key]: val, ...(sharedFieldKey ? { [sharedFieldKey]: val } : {}) }));
    setErrors((er) => ({
      ...er,
      [key]: undefined,
      ...(sharedFieldKey ? { [sharedFieldKey]: undefined } : {}),
    }));
  };
  const input = (key, props = {}) => (
    <input value={form[key]} onChange={set(key)} {...props}
      style={{ ...inputStyle, ...(errors[key] ? { borderColor: "#f87171" } : null) }} />
  );
  const errFor = (k) => errors[k];

  // category tree
  const currentCategory = categories.find((c) => catName(c) === form.category);
  const parentSubs = childrenOf(currentCategory);
  const currentParent = parentSubs.find((s) => subName(s) === form.parentSubCategory);
  const leafSubs = childrenOf(currentParent);
  const needsParent = parentSubs.length > 0;
  const needsLeaf = leafSubs.length > 0;

  const vt = form.variantType;
  const rows = vt !== "None" && vt !== "Combo";
  const showColour = vt === "Colour" || vt === "ColourSize";
  const showSize = vt === "ColourSize";
  const showStyle = vt === "Style";
  const showItems = vt === "NumberOfItems";

  // ---- bullets ----
  const setBullet = (i, v) => setForm((f) => ({ ...f, bulletPoints: f.bulletPoints.map((b, x) => (x === i ? v : b)) }));

  // ---- variants ----
  const setVariantType = (value) =>
    setForm((f) => ({
      ...f,
      variantType: value,
      variants: value !== "None" && value !== "Combo" && !f.variants.length ? [newVariant()] : f.variants,
    }));
  const setVariant = (key, field, value) =>
    setForm((f) => ({ ...f, variants: f.variants.map((v) => (v.key === key ? { ...v, [field]: value } : v)) }));
  const addVariant = () =>
    setForm((f) => {
      const v = newVariant();
      v.sku = `${f.sku || "SKU"}-${f.variants.length + 1}`;
      v.price = f.price; v.mrp = f.mrp;
      return { ...f, variants: [...f.variants, v] };
    });

  const addVariantImages = async (key, fileList) => {
    const selected = Array.from(fileList || []);   // read synchronously, before the input is reset
    const { ok, msg: checkMsg } = await filterImages(selected);
    let message = checkMsg;
    const current = form.variants.find((v) => v.key === key);
    if (current && (current.images?.length || 0) + ok.length > MAX_IMAGES)
      message = `A variation can have up to ${MAX_IMAGES} images.`;
    setForm((f) => ({
      ...f,
      variants: f.variants.map((v) =>
        v.key === key ? { ...v, images: [...(v.images || []), ...ok].slice(0, MAX_IMAGES) } : v),
    }));
    setErrors((er) => ({ ...er, variants: message || undefined }));
  };

  const removeVariantImage = (key, index) => {
    setForm((current) => ({
      ...current,
      variants: current.variants.map((variant) => variant.key === key
        ? { ...variant, images: variant.images.filter((_, imageIndex) => imageIndex !== index) }
        : variant),
    }));
  };

  // ---- combo ----
  const addCombo = () => {
    const o = comboOptions.find((x) => String(x.id) === String(comboPick));
    if (!o || form.comboItems.some((c) => String(c.productId) === String(o.id))) return;
    setForm((f) => ({ ...f, comboItems: [...f.comboItems, { productId: o.id, productName: o.name, quantity: 1 }] }));
    setComboPick("");
  };

  // ---- media ----
  const addImages = async (fileList) => {
    const files = Array.from(fileList || []);
    const { ok, msg: checkMsg } = await filterImages(files);
    let msg = checkMsg;
    if (form.images.length + ok.length > MAX_IMAGES) msg = `You can add up to ${MAX_IMAGES} images.`;
    setForm((f) => ({ ...f, images: [...f.images, ...ok].slice(0, MAX_IMAGES) }));
    setErrors((er) => ({ ...er, images: msg || undefined }));
  };
  const makeMain = (i) => setForm((f) => { const a = [...f.images]; const [x] = a.splice(i, 1); return { ...f, images: [x, ...a] }; });

  const onVideoPicked = (e) => {
    const file = e.target.files?.[0] || null;   // read BEFORE clearing the input
    e.target.value = "";
    setForm((f) => ({ ...f, video: file }));
    setErrors((er) => ({ ...er, video: undefined }));
  };

  const generateCode = async () => {
    try {
      const res = await api.get(`${API_BASE}/GenerateProductCode`, { params: { brand: form.brand } });
      const p = unwrap(res);
      const code = typeof p === "string" ? p : p?.productCode ?? p?.ProductCode;
      if (code) { setForm((f) => ({ ...f, productCode: code })); return; }
    } catch { /* fall through */ }
    const prefix = (form.brand || "PRD").slice(0, 3).toUpperCase();
    setForm((f) => ({ ...f, productCode: `${prefix}-${Date.now().toString(36).toUpperCase()}` }));
  };

  // ---- completeness (side list) ----
  const filledBullets = form.bulletPoints.filter((b) => b.trim()).length;
  const sections = useMemo(() => {
    const e = validate(form, { needsParent, needsLeaf });
    const bad = (...keys) => keys.some((k) => e[k]);
    return [
      { id: "identity", label: "Product identity", ok: !bad("brand", "productName", "sku", "amazonProductType") },
      { id: "category", label: "Category", ok: !bad("category", "parentSubCategory", "subCategory") },
      { id: "offer", label: "Offer, tax and barcode", ok: !bad("price", "stock", "mrp", "hsnCode", "gstRate", "barcode") },
      { id: "variations", label: "Variations", ok: !bad("variants", "combo") },
      { id: "content", label: "Listing content", ok: !bad("bulletPoints", "longDescription") },
      { id: "media", label: "Images and video", ok: !bad("images", "video") },
      { id: "compliance", label: "Manufacturer and packer", ok: !bad("countryOfOrigin", "manufacturer", "manufacturerContact", "manufacturerEmail", "packerName", "packerContact", "packerEmail") },
    ];
  }, [form, needsParent, needsLeaf]);

  // ---- submit ----
  const handleSubmit = async (ev) => {
    ev.preventDefault();
    const errs = validate(form, { needsParent, needsLeaf });
    setErrors(errs);
    const first = Object.keys(errs)[0];
    if (first) {
      const map = { variants: "variations", combo: "variations", bulletPoints: "bullets" };
      const el = document.querySelector(`[data-field="${map[first] ?? first}"]`) || document.getElementById("variations");
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    const p = progress.current;
    setSaving(true);
    setSubmitError("");
    try {
      if (!p.id) {
        // 1) upload images (cached per file, so a retry never re-uploads)
        setPhase("Uploading product images…");
        const productImageUrls = await uploadImageFiles(form.images, uploaded.current);

        const variantImageUrls = {};
        if (rows) {
          for (const variant of form.variants) {
            setPhase(`Uploading images for ${variant.sku}…`);
            variantImageUrls[variant.key] = await uploadImageFiles(variant.images || [], uploaded.current);
          }
        }

        // 2) create the product with the returned URLs
        setPhase("Creating product…");
        const payload = mapToApi(form, companyId, productImageUrls, variantImageUrls);
        const res = await api.post(`${API_BASE}/Create`, payload);
        const createdOk = res?.data?.Success === true || res?.data?.success === true;
        if (!createdOk || apiFailed(res)) throw new Error(apiMessage(res, "The product could not be saved."));
        p.id = getSavedProductId(res);
        const data = unwrap(res);
        p.code = data?.productCode ?? data?.ProductCode ?? null;
        if (!p.id || !p.code) throw new Error("The product was not saved. Please try again.");
      }

      // 3) video needs the product id
      if (form.video && !p.video) {
        setPhase("Uploading video…");
        const fd = new FormData();
        fd.append("productId", String(p.id));
        fd.append("video", form.video);
        const videoRes = await api.post(`${API_BASE}/UploadVideo`, fd);
        if (apiFailed(videoRes) || !(videoRes?.data?.Success === true || videoRes?.data?.success === true))
          throw new Error(apiMessage(videoRes, "The product video could not be saved."));
        p.video = true;
      }
      setDone({ id: p.id, code: p.code });
      onCreated?.(p.id);
    } catch (err) {
      const body = err.response?.data;
      const msg =
        body?.Message ??
        body?.message ??
        (apiFailed(err.response) ? apiMessage(err.response, "The product could not be saved.") : null) ??
        err.message ??
        "Couldn't save the product.";
      setSubmitError(p.id ? `${msg} The product is saved; press "Retry upload" to finish uploading the video.` : msg);
    } finally {
      setSaving(false);
      setPhase("");
    }
  };

  const reset = () => {
    progress.current = { id: null, code: null, video: false };
    uploaded.current = new WeakMap();
    setForm(EMPTY_FORM); setErrors({}); setDone(null); setSubmitError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (done) {
    return (
      <div style={{ padding: 32, maxWidth: 560 }}>
        <div style={cardStyle}>
          <FaCheckCircle size={28} color="var(--success)" />
          <h2 style={{ fontFamily: "'Playfair Display', serif", margin: "12px 0 6px" }}>Product created</h2>
          <p style={{ color: "var(--text2)", fontSize: 14 }}>
            {done.code ? <>Product code <strong>{done.code}</strong>. </> : null}
            It is now pending approval. Once approved you can push it to Amazon.
          </p>
          <div style={{ display: "flex", gap: 12, marginTop: 18 }}>
            <button type="button" onClick={reset} style={primaryButtonStyle}>Add another product</button>
            {onCancel && <button type="button" onClick={onCancel} style={secondaryButtonStyle}>Back to products</button>}
          </div>
        </div>
      </div>
    );
  }

  const retrying = !!progress.current.id;

  return (
    <div style={{ padding: 32 }}>
      <style>{`
        .pa-layout { display: grid; grid-template-columns: 230px minmax(0, 1fr); gap: 28px; align-items: start; }
        .pa-nav { position: sticky; top: 24px; }
        .pa-nav a { display: flex; align-items: center; gap: 8px; padding: 8px 10px; border-radius: 8px; color: var(--text2); font-size: 14px; text-decoration: none; }
        .pa-nav a:hover { background: var(--surface2); color: var(--text); }
        .pa-bar { position: sticky; bottom: 0; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); padding: 14px 20px; display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
        .spin { animation: pa-spin 0.9s linear infinite; }
        @keyframes pa-spin { to { transform: rotate(360deg); } }
        @media (max-width: 900px) { .pa-layout { grid-template-columns: 1fr; } .pa-nav { display: none; } }
        @media (prefers-reduced-motion: reduce) { .spin { animation: none; } }
      `}</style>

      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: 32, fontWeight: 700, margin: "0 0 6px" }}>Add product</h1>
        <p style={{ color: "var(--text2)", fontSize: 15, margin: 0 }}>
          Fill in the listing the way Amazon expects it. The product is saved as pending approval.
        </p>
      </div>

      <div className="pa-layout">
        <nav className="pa-nav" aria-label="Form sections">
          {sections.map((s) => (
            <a key={s.id} href={`#${s.id}`}>
              {s.ok ? <FaCheckCircle color="var(--success)" /> : <span style={{ width: 14, height: 14, borderRadius: "50%", border: "2px solid var(--border)", display: "inline-block" }} />}
              {s.label}
            </a>
          ))}
          <div style={{ ...hintStyle, padding: "12px 10px 0" }}>Bullet points: {filledBullets} of {MAX_BULLETS}. Amazon ranks listings with all five higher.</div>
        </nav>

        <form onSubmit={handleSubmit} noValidate>
          {/* IDENTITY */}
          <Section id="identity" title="Product identity" description="What the product is called and how you track it.">
            <div style={grid3}>
              <Field id="brand" label="Brand" required error={errFor("brand")}>
                <select value={form.brand} onChange={set("brand")} style={inputStyle}>
                  <option value="">Select brand</option>
                  {BRAND_OPTIONS.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </Field>
              <Field id="sku" label="SKU" required error={errFor("sku")} hint="Becomes the Amazon seller SKU.">{input("sku", { placeholder: "EMY-WM-001", maxLength: 40 })}</Field>
              <Field id="productCode" label="Product code" hint="Leave empty to auto-generate.">
                <div style={{ display: "flex", gap: 8 }}>
                  <input value={form.productCode} onChange={set("productCode")} placeholder="Auto-generate or type" style={inputStyle} />
                  <button type="button" onClick={generateCode} style={iconButtonStyle} title="Generate product code" aria-label="Generate product code"><FaMagic /></button>
                </div>
              </Field>
              <Field id="amazonProductType" label="Amazon product type" required error={errFor("amazonProductType")} hint="The SP-API product type for this item, e.g. SHIRT.">{input("amazonProductType", { placeholder: "PRODUCT_TYPE" })}</Field>
              <Field id="trader" label="Trader">{input("trader", { placeholder: "Trader / seller name" })}</Field>
              <Field id="modelNumber" label="Model number">{input("modelNumber")}</Field>
            </div>
            <div style={{ marginTop: 16 }}>
              <Field id="productName" label="Product title" required error={errFor("productName")} hint={`${form.productName.length} / ${MAX_TITLE}. Brand, product type, key feature, size or colour.`}>
                {input("productName", { maxLength: MAX_TITLE + 20 })}
              </Field>
            </div>
            <div style={{ ...grid3, marginTop: 16 }}>
              <Field id="status" label="Status">
                <select value={form.status} onChange={set("status")} style={inputStyle}>{STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}</select>
              </Field>
              <div style={{ display: "flex", alignItems: "end", gap: 8, paddingBottom: 10 }}>
                <input id="isActive" type="checkbox" checked={form.isActive} onChange={set("isActive")} />
                <label htmlFor="isActive" style={{ fontSize: 14, color: "var(--text2)" }}>Visible on storefront once approved</label>
              </div>
            </div>
          </Section>

          {/* CATEGORY */}
          <Section id="category" title="Category" description="Category, then parent sub category, then sub category.">
            <div style={grid3}>
              <Field id="category" label="Category" required error={errFor("category")}>
                <select value={form.category} onChange={(e) => { setForm((f) => ({ ...f, category: e.target.value, parentSubCategory: "", subCategory: "" })); setErrors((er) => ({ ...er, category: undefined })); }} style={inputStyle}>
                  <option value="">Select category</option>
                  {categories.map((c) => <option key={c.Id ?? c.id ?? catName(c)} value={catName(c)}>{catName(c)}</option>)}
                </select>
              </Field>
              <Field id="parentSubCategory" label="Parent sub category" required={needsParent} error={errFor("parentSubCategory")}>
                <select value={form.parentSubCategory} disabled={!form.category} onChange={(e) => { setForm((f) => ({ ...f, parentSubCategory: e.target.value, subCategory: "" })); setErrors((er) => ({ ...er, parentSubCategory: undefined })); }} style={inputStyle}>
                  <option value="">Select parent sub category</option>
                  {parentSubs.map((s) => <option key={s.Id ?? s.id ?? subName(s)} value={subName(s)}>{subName(s)}</option>)}
                </select>
              </Field>
              <Field id="subCategory" label="Sub category" required={needsLeaf} error={errFor("subCategory")}>
                <select value={form.subCategory} disabled={!form.parentSubCategory || !leafSubs.length} onChange={set("subCategory")} style={inputStyle}>
                  <option value="">Select sub category</option>
                  {leafSubs.map((s) => <option key={s.Id ?? s.id ?? subName(s)} value={subName(s)}>{subName(s)}</option>)}
                </select>
              </Field>
            </div>
          </Section>

          {/* OFFER */}
          <Section id="offer" title="Offer, tax and barcode" description={rows ? "Price and stock are set per variation below." : "Selling price, stock, tax and the product barcode."}>
            <div style={grid3}>
              {!rows && <Field id="price" label="Selling price (₹)" required error={errFor("price")}>{input("price", { type: "number", min: "0", step: "0.01" })}</Field>}
              <Field id="mrp" label="MRP (₹)" error={errFor("mrp")} hint="Shown as the list price on Amazon.">{input("mrp", { type: "number", min: "0", step: "0.01" })}</Field>
              {!rows && <Field id="stock" label="Stock" required error={errFor("stock")}>{input("stock", { type: "number", min: "0" })}</Field>}
              <Field id="hsnCode" label="HSN code" required error={errFor("hsnCode")} hint="4, 6 or 8 digits.">{input("hsnCode", { maxLength: 8, inputMode: "numeric" })}</Field>
              <Field id="gstRate" label="GST rate" required error={errFor("gstRate")}>
                <select value={form.gstRate} onChange={set("gstRate")} style={inputStyle}>
                  <option value="">Select GST rate</option>
                  {GST_OPTIONS.map((g) => <option key={g} value={g}>{g}%</option>)}
                </select>
              </Field>
              <Field id="codCharge" label="COD charge (₹)">{input("codCharge", { type: "number", min: "0", step: "0.01" })}</Field>
              {!rows && !form.gtinExempt && (
                <Field id="barcode" label="EAN / UPC barcode" required error={errFor("barcode")} hint="Amazon checks the check digit.">{input("barcode", { maxLength: 14, inputMode: "numeric", placeholder: "13-digit EAN" })}</Field>
              )}
              <div style={{ display: "flex", alignItems: "end", gap: 8, paddingBottom: 10 }}>
                <input id="gtinExempt" type="checkbox" checked={form.gtinExempt} onChange={set("gtinExempt")} />
                <label htmlFor="gtinExempt" style={{ fontSize: 14, color: "var(--text2)" }}>No barcode (GTIN exemption)</label>
              </div>
            </div>
            <div style={{ ...grid3, marginTop: 16 }}>
              {vt === "None" && <Field id="color" label="Colour">{input("color")}</Field>}
              {vt === "None" && <Field id="size" label="Size">{input("size")}</Field>}
              <Field id="material" label="Material">{input("material")}</Field>
              <Field id="weight" label="Weight (kg)">{input("weight", { type: "number", min: "0", step: "0.001" })}</Field>
              <Field id="dimensions" label="Dimensions" hint="Length x width x height, in cm.">{input("dimensions", { placeholder: "30 x 20 x 10" })}</Field>
            </div>
          </Section>

          {/* VARIATIONS */}
          <Section id="variations" title="Variations" description="Each variation has its own SKU, price, stock, barcode and separate image gallery. Upload images for each variation below its row.">
            <div style={{ maxWidth: 380 }}>
              <Field id="variantType" label="Variation type">
                <select value={vt} onChange={(e) => setVariantType(e.target.value)} style={inputStyle}>
                  {VARIANT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </Field>
            </div>

            {rows && (
              <div style={{ marginTop: 16, overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                  <thead>
                    <tr>
                      {["SKU", showColour && "Colour", showSize && "Size", showStyle && "Style", showItems && "No. of items", "Price", "MRP", "Stock", !form.gtinExempt && "Barcode", ""]
                        .filter((h) => h !== false)
                        .map((h, i) => <th key={`${h}-${i}`} style={{ ...labelStyle, textAlign: "left", padding: 6 }}>{h}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {form.variants.map((v) => {
                      const cell = (field, props = {}) => (
                        <td style={{ padding: 4 }}>
                          <input value={v[field]} onChange={(e) => setVariant(v.key, field, e.target.value)} {...props} style={{ ...inputStyle, padding: "8px 10px" }} />
                        </td>
                      );
                      const columnCount = 1 + Number(showColour) + Number(showSize) + Number(showStyle) + Number(showItems) + 3 + Number(!form.gtinExempt) + 1;
                      return (
                        <Fragment key={v.key}>
                          <tr>
                            {cell("sku")}
                            {showColour && cell("colour", { placeholder: "Red" })}
                            {showSize && cell("size", { placeholder: "M" })}
                            {showStyle && cell("style", { placeholder: "Front load" })}
                            {showItems && cell("itemCount", { type: "number", min: "1" })}
                            {cell("price", { type: "number", min: "0" })}
                            {cell("mrp", { type: "number", min: "0" })}
                            {cell("stock", { type: "number", min: "0" })}
                            {!form.gtinExempt && cell("barcode", { maxLength: 14, inputMode: "numeric", placeholder: "EAN" })}
                            <td style={{ padding: 4 }}>
                              <button type="button" aria-label="Remove variation" onClick={() => setForm((f) => ({ ...f, variants: f.variants.filter((x) => x.key !== v.key) }))} style={{ ...iconButtonStyle, color: "#f87171" }}><FaTrash /></button>
                            </td>
                          </tr>
                          <tr>
                            <td colSpan={columnCount} style={{ padding: "10px 8px 18px", borderBottom: "1px solid var(--border)" }}>
                              <div style={{ padding: 14, border: "1px dashed var(--border)", borderRadius: 10, background: "var(--surface2)" }}>
                                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
                                  <div>
                                    <strong style={{ fontSize: 13 }}>Variation images — {v.colour || v.style || v.size || v.sku || "New variation"} <span style={{ color: "#f87171" }}>*</span></strong>
                                    <div style={hintStyle}>Required. Up to {MAX_IMAGES} images, {MAX_IMAGE_MB} MB each, at least {MIN_IMAGE_PX}px on the longest side. These images belong only to this variation.</div>
                                  </div>
                                  <label style={{ ...secondaryButtonStyle, cursor: "pointer" }}>
                                    <FaPlus /> Add images
                                    <input type="file" accept={IMAGE_TYPES.join(",")} multiple hidden
                                      onChange={(e) => { addVariantImages(v.key, e.target.files); e.target.value = ""; }} />
                                  </label>
                                </div>
                                <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 12 }}>
                                  {(v.images || []).map((file, index) => (
                                    <VariantThumb key={`${file.name}-${file.lastModified}-${index}`} file={file}
                                      onRemove={() => removeVariantImage(v.key, index)} />
                                  ))}
                                  {!v.images?.length && <span style={hintStyle}>No images selected for this variation.</span>}
                                </div>
                              </div>
                            </td>
                          </tr>
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
                <button type="button" onClick={addVariant} style={{ ...secondaryButtonStyle, marginTop: 10 }}><FaPlus /> Add variation</button>
              </div>
            )}

            {vt === "Combo" && (
              <div style={{ marginTop: 16 }}>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <select value={comboPick} onChange={(e) => setComboPick(e.target.value)} style={{ ...inputStyle, flex: "1 1 300px", width: "auto" }}>
                    <option value="">Select a product to add to the combo</option>
                    {comboOptions.map((o) => <option key={o.id} value={o.id}>{o.name} ({o.sku})</option>)}
                  </select>
                  <button type="button" onClick={addCombo} disabled={!comboPick} style={secondaryButtonStyle}><FaPlus /> Add to combo</button>
                </div>
                <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
                  {form.comboItems.map((c) => (
                    <div key={c.productId} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", border: "1px solid var(--border)", borderRadius: 8 }}>
                      <span style={{ flex: 1, fontSize: 14 }}>{c.productName}</span>
                      <label style={hintStyle} htmlFor={`q-${c.productId}`}>Qty</label>
                      <input id={`q-${c.productId}`} type="number" min="1" value={c.quantity}
                        onChange={(e) => setForm((f) => ({ ...f, comboItems: f.comboItems.map((x) => (x.productId === c.productId ? { ...x, quantity: e.target.value } : x)) }))}
                        style={{ ...inputStyle, width: 70, padding: "8px 10px" }} />
                      <button type="button" aria-label={`Remove ${c.productName}`} onClick={() => setForm((f) => ({ ...f, comboItems: f.comboItems.filter((x) => x.productId !== c.productId) }))} style={{ ...iconButtonStyle, color: "#f87171" }}><FaTimes /></button>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {(errors.variants || errors.combo) && <div role="alert" style={{ ...errStyle, marginTop: 10 }}>{errors.variants || errors.combo}</div>}
          </Section>

          {/* CONTENT */}
          <Section id="content" title="Listing content" description="This is what shoppers read on the product page.">
            <div data-field="bullets" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <label style={labelStyle}>Bullet points <span style={{ color: "#f87171" }}>*</span></label>
              {form.bulletPoints.map((b, i) => (
                <input key={i} value={b} maxLength={255} placeholder={`Bullet point ${i + 1}`} onChange={(e) => { setBullet(i, e.target.value); setErrors((er) => ({ ...er, bulletPoints: undefined })); }} style={inputStyle} />
              ))}
              {errors.bulletPoints ? <span role="alert" style={errStyle}>{errors.bulletPoints}</span> : <span style={hintStyle}>Start each with the benefit. Up to {MAX_BULLETS} points, 255 characters each.</span>}
            </div>
            <div style={{ marginTop: 16 }}>
              <Field id="shortDescription" label="Short description">
                <textarea value={form.shortDescription} onChange={set("shortDescription")} rows={2} style={inputStyle} />
              </Field>
            </div>
            <div style={{ marginTop: 16 }}>
              <Field id="longDescription" label="Product description" required error={errFor("longDescription")}>
                <textarea value={form.longDescription} onChange={set("longDescription")} rows={5} style={{ ...inputStyle, ...(errors.longDescription ? { borderColor: "#f87171" } : null) }} />
              </Field>
            </div>
            <div style={{ marginTop: 16 }}>
              <Field id="tags" label="Search keywords" hint="Comma separated. Don't repeat the brand or words from the title.">{input("tags")}</Field>
            </div>
          </Section>

          {/* MEDIA */}
          <Section id="media" title="Images and video" description={`Up to ${MAX_IMAGES} images (${MAX_IMAGE_MB} MB each, at least ${MIN_IMAGE_PX}px) and one video. Amazon needs a clear main image on a white background.`}>
            <div data-field="images">
              <input type="file" accept={IMAGE_TYPES.join(",")} multiple aria-label="Product images"
                onChange={(e) => { addImages(e.target.files); e.target.value = ""; }} style={{ ...inputStyle, padding: 8 }} />
              {errors.images && <div role="alert" style={{ ...errStyle, marginTop: 6 }}>{errors.images}</div>}
              <div style={{ display: "flex", flexWrap: "wrap", gap: 14, marginTop: 14 }}>
                {form.images.map((file, i) => (
                  <Thumb key={`${file.name}-${file.lastModified}-${i}`} file={file} isMain={i === 0}
                    onRemove={() => setForm((f) => ({ ...f, images: f.images.filter((_, x) => x !== i) }))}
                    onMakeMain={() => makeMain(i)} />
                ))}
              </div>
            </div>
            <div data-field="video" style={{ marginTop: 20 }}>
              <label htmlFor="pa-video" style={labelStyle}>Product video (MP4 or WebM, max {MAX_VIDEO_MB} MB)</label>
              <input id="pa-video" type="file" accept="video/mp4,video/webm" style={{ ...inputStyle, padding: 8, marginTop: 6 }}
                onChange={onVideoPicked} />
              {form.video && (
                <div style={{ display: "inline-flex", alignItems: "center", gap: 8, marginTop: 10, padding: "6px 10px", border: "1px solid var(--border)", borderRadius: 8, fontSize: 13 }}>
                  {form.video.name} ({(form.video.size / 1048576).toFixed(1)} MB)
                  <button type="button" aria-label="Remove video" onClick={() => setForm((f) => ({ ...f, video: null }))} style={{ border: 0, background: "transparent", color: "#dc2626", cursor: "pointer" }}>×</button>
                </div>
              )}
              {errors.video && <div role="alert" style={{ ...errStyle, marginTop: 6 }}>{errors.video}</div>}
            </div>
          </Section>

          {/* COMPLIANCE */}
          <Section id="compliance" title="Manufacturer and packer" description="Required for the legal metrology details on the listing.">
            <div style={grid3}>
              <Field id="countryOfOrigin" label="Country of origin" required error={errFor("countryOfOrigin")}>{input("countryOfOrigin")}</Field>
            </div>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 8, marginTop: 16, fontSize: 14, color: "var(--text)" }}>
              <input
                type="checkbox"
                checked={sameManufacturerAndPacker}
                onChange={(event) => {
                  const checked = event.target.checked;
                  setSameManufacturerAndPacker(checked);
                  if (checked) {
                    setForm((f) => ({
                      ...f,
                      ...Object.fromEntries(MANUFACTURER_PACKER_FIELDS.map(([manufacturerField, packerField]) =>
                        [packerField, f[manufacturerField]])),
                    }));
                    setErrors((er) => MANUFACTURER_PACKER_FIELDS.reduce(
                      (nextErrors, [manufacturerField, packerField]) => ({
                        ...nextErrors,
                        [manufacturerField]: undefined,
                        [packerField]: undefined,
                      }),
                      er,
                    ));
                  }
                }}
              />
              Manufacturer and packer are the same (share contact number)
            </label>
            <h3 style={{ fontSize: 15, margin: "20px 0 12px" }}>Manufacturer</h3>
            <div style={grid3}>
              <Field id="manufacturer" label="Name" required error={errFor("manufacturer")}>{input("manufacturer")}</Field>
              <Field id="manufacturerContact" label="Contact number" required error={errFor("manufacturerContact")}>{input("manufacturerContact", { placeholder: "+91 98xxxxxxxx" })}</Field>
              <Field id="manufacturerEmail" label="Email" error={errFor("manufacturerEmail")}>{input("manufacturerEmail", { type: "email" })}</Field>
            </div>
            <div style={{ marginTop: 16 }}>
              <Field id="manufacturerAddress" label="Address"><textarea value={form.manufacturerAddress} onChange={set("manufacturerAddress")} rows={2} style={inputStyle} /></Field>
            </div>
            <h3 style={{ fontSize: 15, margin: "20px 0 12px" }}>Packer</h3>
            <div style={grid3}>
              <Field id="packerName" label="Name" required error={errFor("packerName")}>{input("packerName")}</Field>
              <Field id="packerContact" label="Contact number" required error={errFor("packerContact")}>{input("packerContact", { placeholder: "+91 98xxxxxxxx" })}</Field>
              <Field id="packerEmail" label="Email" error={errFor("packerEmail")}>{input("packerEmail", { type: "email" })}</Field>
            </div>
            <div style={{ marginTop: 16 }}>
              <Field id="packerAddress" label="Address"><textarea value={form.packerAddress} onChange={set("packerAddress")} rows={2} style={inputStyle} /></Field>
            </div>
          </Section>

          <div className="pa-bar">
            <div style={{ fontSize: 14, minHeight: 20 }}>
              {submitError ? (
                <span role="alert" style={{ color: "#f87171", display: "inline-flex", gap: 8, alignItems: "center" }}><FaExclamationCircle /> {submitError}</span>
              ) : saving ? (
                <span style={{ color: "var(--text2)" }}>{phase}</span>
              ) : (
                <span style={{ color: "var(--text2)" }}>{sections.filter((s) => s.ok).length} of {sections.length} sections complete</span>
              )}
            </div>
            <div style={{ display: "flex", gap: 12 }}>
              {onCancel && <button type="button" onClick={onCancel} style={secondaryButtonStyle} disabled={saving}>Cancel</button>}
              <button type="submit" style={primaryButtonStyle} disabled={saving}>
                {saving ? <><FaSpinner className="spin" /> Saving…</> : retrying ? "Retry upload" : "Create product"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

export default ProductAdd;