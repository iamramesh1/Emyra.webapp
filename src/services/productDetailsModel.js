// src/modules/Website/ProductDetails/productDetailsModel.js
// Pure functions for the product page (no React). Easy to test and to reuse.
import { getProductStock } from "./productStock";
import { cleanStorefrontCopy } from "../config/otp";

export const pick = (obj, ...keys) => {
  for (const key of keys) if (obj?.[key] !== undefined && obj?.[key] !== null) return obj[key];
  return undefined;
};
const text = (v) => (v === undefined || v === null ? "" : String(v).trim());
const list = (v) => {
  if (Array.isArray(v)) return v;
  if (typeof v !== "string" || !v.trim()) return [];
  try {
    const parsed = JSON.parse(v);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};
const num = (v) => {
  if (v === undefined || v === null || v === "") return null;
  const value = Number(v);
  return Number.isFinite(value) ? value : null;
};
const imageUrl = (image) => typeof image === "string"
  ? image
  : pick(image, "imageUrl", "ImageUrl", "imagesPath", "ImagesPath", "url", "Url");

// which variant fields make up the choices for each variation type
export const AXES = { Colour: ["colour"], ColourSize: ["colour", "size"], NumberOfItems: ["itemCount"], Style: ["style"] };
export const AXIS_LABEL = { colour: "Colour", size: "Size", itemCount: "Pack", style: "Style" };
export const optionLabel = (axis, value) => (axis === "itemCount" ? `Pack of ${value}` : value);

export const money = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

// Real MRP only. A discount is shown only when the MRP is really higher than the price.
export function pricing(price, mrp) {
  const p = Number(price) || 0;
  const m = Number(mrp) || 0;
  return { price: p, mrp: m > p ? m : 0, off: p > 0 && m > p ? Math.round((1 - p / m) * 100) : 0 };
}

// ---------------------------------------------------------------------
// Product detail response -> page model
// ---------------------------------------------------------------------
export function normalizePublic(raw) {
  const variants = list(pick(raw, "variants", "Variants")).map((v) => {
    const count = Number(pick(v, "itemCount", "ItemCount")) || 0;
    const images = list(pick(v, "imageUrls", "ImageUrls", "images", "Images", "variantImages", "VariantImages"))
      .map(imageUrl)
      .filter((url) => typeof url === "string" && url);
    return {
      id: text(pick(v, "id", "Id", "variantId", "VariantId", "productVariantId", "ProductVariantId")),
      sku: text(pick(v, "sku", "Sku", "SKU")),
      colour: text(pick(v, "colour", "Colour", "color", "Color")),
      size: text(pick(v, "size", "Size")),
      style: text(pick(v, "style", "Style")),
      itemCount: count ? String(count) : "",
      price: Number(pick(v, "price", "Price")) || 0,
      mrp: Number(pick(v, "mrp", "MRP", "Mrp")) || 0,
      stock: num(pick(v, "stock", "Stock")),
      images,
    };
  });
  const normalizeInfo = (item) => ({
    title: text(pick(item, "title", "Title", "question", "Question", "policyName", "PolicyName")),
    content: text(pick(item, "content", "Content", "answer", "Answer", "description", "Description")),
  });

  return {
    id: text(pick(raw, "id", "Id")),
    name: text(pick(raw, "name", "Name")) ||
      text(pick(raw, "productName", "ProductName", "ProductsName", "title", "Title")) ||
      "Product",
    sku: text(pick(raw, "sku", "Sku", "SKU")),
    productCode: text(pick(raw, "productCode", "ProductCode")),
    brand: text(pick(raw, "brand", "Brand")),
    trader: text(pick(raw, "trader", "Trader")),
    category: text(pick(raw, "category", "Category")),
    parentSubCategory: text(pick(raw, "parentSubCategory", "ParentSubCategory")),
    subCategory: text(pick(raw, "subCategory", "SubCategory")),
    tags: text(pick(raw, "tags", "Tags")),
    shortDescription: cleanStorefrontCopy(text(pick(raw, "shortDescription", "ShortDescription"))),
    longDescription: cleanStorefrontCopy(
      text(pick(raw, "longDescription", "LongDescription")),
      "This appliance cover is made for everyday protection at home and in the workplace."
    ),
    bullets: list(pick(raw, "bulletPoints", "BulletPoints")).map((item) => cleanStorefrontCopy(text(item))).filter(Boolean),
    price: Number(pick(raw, "price", "Price")) || 0,
    mrp: Number(pick(raw, "mrp", "MRP", "Mrp")) || 0,
    stock: getProductStock(raw),
    images: list(pick(raw, "imageUrls", "ImageUrls")).filter((u) => typeof u === "string" && u),
    videoUrl: text(pick(raw, "videoUrl", "VideoUrl")),
    variantType: text(pick(raw, "variantType", "VariantType")) || "None",
    variants,
    comboItems: list(pick(raw, "comboItems", "ComboItems"))
      .map((c) => ({
        id: text(pick(c, "childProductId", "ChildProductId")),
        name: text(pick(c, "productName", "ProductName")),
        quantity: Number(pick(c, "quantity", "Quantity")) || 1,
      }))
      .filter((c) => c.name),
    policies: list(pick(raw, "policies", "Policies", "policyMaster", "PolicyMaster")).map(normalizeInfo).filter((item) => item.title || item.content),
    faqs: list(pick(raw, "faqs", "Faqs", "FAQs", "productFaqs", "ProductFaqs")).map(normalizeInfo).filter((item) => item.title || item.content),
    related: list(pick(raw, "related", "Related")).map((item) => ({
      id: text(pick(item, "id", "Id")),
      name: text(pick(item, "name", "Name")) || "Product",
      brand: text(pick(item, "brand", "Brand")),
      category: text(pick(item, "category", "Category")),
      parentSubCategory: text(pick(item, "parentSubCategory", "ParentSubCategory")),
      subCategory: text(pick(item, "subCategory", "SubCategory")),
      image: text(pick(item, "imageUrl", "ImageUrl")),
      price: Number(pick(item, "price", "Price")) || 0,
      mrp: Number(pick(item, "mrp", "MRP", "Mrp")) || 0,
    })).filter((item) => item.id),
    specs: {
      material: text(pick(raw, "material", "Material")),
      color: text(pick(raw, "color", "Color")),
      size: text(pick(raw, "size", "Size")),
      dimensions: text(pick(raw, "dimensions", "Dimensions")),
      weight: Number(pick(raw, "weight", "Weight")) || 0,
      countryOfOrigin: text(pick(raw, "countryOfOrigin", "CountryOfOrigin")),
      manufacturer: text(pick(raw, "manufacturer", "Manufacturer")),
      manufacturerAddress: text(pick(raw, "manufacturerAddress", "ManufacturerAddress")),
      packerName: text(pick(raw, "packerName", "PackerName")),
      packerAddress: text(pick(raw, "packerAddress", "PackerAddress")),
    },
    ratingAverage: Number(pick(raw, "ratingAverage", "RatingAverage")) || 0,
    ratingCount: Number(pick(raw, "ratingCount", "RatingCount")) || 0,
  };
}

// ---------------------------------------------------------------------
// Fallback: the product the site already loads (productService.getProduct)
// ---------------------------------------------------------------------
export function legacyImages(product) {
  const isImagePath = (value) =>
    typeof value === "string" &&
    value.trim() !== "" &&
    !/\/(?:product)?images\/?$/i.test(value.trim().replace(/[?#].*$/, "").replace(/\\/g, "/"));
  const stored = pick(product, "imageUrls", "ImageUrls", "Images", "images", "ProductImages", "productImages") ?? [];
  const images = Array.isArray(stored)
    ? stored
        .map((image) => (typeof image === "string" ? image : pick(image, "ImageUrl", "imageUrl", "ImagesPath", "imagesPath", "Url", "url")))
        .filter(isImagePath)
    : [];
  const primary = pick(product, "Imageurl", "ImageUrl", "imageUrl", "imageurl", "image");
  if (isImagePath(primary) && !images.includes(primary)) images.unshift(primary);
  return [...new Set(images)];
}

export function fromLegacy(p) {
  return {
    id: text(pick(p, "id", "Id", "productId", "ProductId")),
    name: text(pick(p, "title", "productName", "Title", "ProductsName", "ProductName")) || "Product",
    sku: text(pick(p, "sku", "SKU")),
    productCode: text(pick(p, "productCode", "ProductCode")),
    brand: text(pick(p, "brand", "Brand")),
    trader: text(pick(p, "trader", "Trader")),
    category: text(pick(p, "category", "Category")),
    parentSubCategory: "",
    subCategory: text(pick(p, "subCategory", "SubCategory")),
    tags: text(pick(p, "tags", "Tags")),
    shortDescription: cleanStorefrontCopy(text(pick(p, "shortDescription", "ShortDescription"))),
    longDescription: cleanStorefrontCopy(
      text(pick(p, "longDescription", "LongDescription", "description")),
      "This appliance cover is made for everyday protection at home and in the workplace."
    ),
    bullets: [],
    price: Number(pick(p, "price", "Price")) || 0,
    mrp: Number(pick(p, "mrp", "MRP")) || 0,
    stock: null,
    images: legacyImages(p),
    videoUrl: "",
    variantType: "None",
    variants: [],
    comboItems: [],
    policies: [],
    faqs: [],
    related: [],
    specs: { material: text(pick(p, "material", "Material")), color: text(pick(p, "color", "Color")), size: text(pick(p, "size", "Size")),
      dimensions: text(pick(p, "dimensions", "Dimensions")), weight: Number(pick(p, "weight", "Weight")) || 0,
      countryOfOrigin: text(pick(p, "countryOfOrigin", "CountryOfOrigin")), manufacturer: text(pick(p, "manufacturer", "Manufacturer")),
      manufacturerAddress: "", packerName: "", packerAddress: "" },
    ratingAverage: Number(p?.rating?.rate) || 0,
    ratingCount: Number(p?.rating?.count) || 0,
  };
}

// ---------------------------------------------------------------------
// Tables on the page
// ---------------------------------------------------------------------
export function buildInfoRows(product, current) {
  const rows = [];
  const add = (label, value) => { const v = text(value); if (v && v !== "0") rows.push([label, v]); };
  const s = product.specs;
  add("Brand", product.brand);
  add("Sold by", product.trader);
  add("Colour", current?.colour || s.color);
  add("Size", current?.size || s.size);
  add("Style", current?.style);
  add("Pack of", current?.itemCount);
  add("Material", s.material);
  add("Dimensions", s.dimensions);
  add("Weight", s.weight > 0 ? `${s.weight} kg` : "");
  add("Country of origin", s.countryOfOrigin);
  add("SKU", current?.sku || product.sku);
  add("Product code", product.productCode);
  return rows;
}

export function buildLegalRows(product) {
  const rows = [];
  const s = product.specs;
  if (s.manufacturer) rows.push(["Manufacturer", [s.manufacturer, s.manufacturerAddress].filter(Boolean).join(", ")]);
  if (s.packerName) rows.push(["Packed by", [s.packerName, s.packerAddress].filter(Boolean).join(", ")]);
  if (s.countryOfOrigin) rows.push(["Country of origin", s.countryOfOrigin]);
  return rows;
}