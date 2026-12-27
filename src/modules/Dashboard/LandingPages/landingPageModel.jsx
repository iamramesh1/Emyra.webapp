// Shared by LandingPageAdmin (builder), LandingPageView (public) and LandingPageRenderer (design).
// One place for: API <-> form mapping, default policy/FAQ/badge text, theme presets.
//
// Everything new (features, specs, badges, policies, FAQ) is stored inside the product content's
// existing `Sections` list, one entry per item: { Type, Title, Content, ImageUrl }.
// Entries without a Type are read as "feature", so pages saved before this change still open.
import { getProductStock } from "../../../services/productStock";
import { resolveProductImageUrl } from "../../../services/productService";

export const getValue = (item, ...keys) => {
  for (const key of keys) {
    if (item?.[key] !== undefined && item?.[key] !== null) return item[key];
  }
  return "";
};

export const slugify = (value) =>
  String(value || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function listValue(value) {
  if (Array.isArray(value)) return value;
  if (typeof value !== "string" || !value.trim()) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    return value.split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
  }
}

// Titles must stay under 100 characters.
export const TITLE_MAX = 99;
export const clip = (text, max = TITLE_MAX) => {
  const t = String(text ?? "").trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
};

// ---------------------------------------------------------------------
// Defaults. These are TEMPLATES: edit them to match your real policies before publishing.
// ---------------------------------------------------------------------
export const defaultBadges = () => [
  { title: "Genuine product", content: "Sold by the brand, with a GST invoice" },
  { title: "Easy replacement", content: "Damaged or defective items are replaced" },
  { title: "Secure payment", content: "UPI, cards, net banking and cash on delivery" },
  { title: "Reliable delivery", content: "Tracked shipping across India" },
];

export const defaultPolicies = () => [
  {
    title: "Returns and replacement",
    content:
      "If your item arrives damaged, defective or different from what you ordered, tell us within 7 days of delivery and we will arrange a replacement or refund.\nKeep the original packaging, the invoice and photos of the issue.",
  },
  {
    title: "Warranty",
    content:
      "This product is covered by the manufacturer's warranty against manufacturing defects. Keep your invoice as proof of purchase. Damage caused by misuse is not covered.",
  },
  {
    title: "Shipping and delivery",
    content:
      "Orders are packed and dispatched within 1 to 2 working days. You get tracking details by SMS and email once the order ships. Delivery time depends on your pincode.",
  },
  {
    title: "Payment and cash on delivery",
    content:
      "Pay online with UPI, cards or net banking, or choose cash on delivery where available. A small cash on delivery charge may apply and is shown at checkout.",
  },
  {
    title: "Cancellation",
    content: "You can cancel an order before it is shipped from your orders page. Paid orders are refunded to the original payment method.",
  },
];

export const defaultFaqs = () => [
  { title: "Do I get a GST invoice?", content: "Yes. A GST invoice is included with every order and is also available from your orders page." },
  { title: "Is cash on delivery available?", content: "Cash on delivery is available on most pincodes. You will see the option at checkout if your pincode is eligible." },
  { title: "How long does delivery take?", content: "Most orders are delivered within a few working days after dispatch. The estimate at checkout is based on your pincode." },
  { title: "What if the product arrives damaged?", content: "Contact us within 7 days of delivery with photos of the product and packaging, and we will arrange a replacement or refund." },
  { title: "Is the product covered by a warranty?", content: "Yes. The manufacturer's warranty applies. Keep your invoice as proof of purchase." },
];

export const THEME_PRESETS = [
  { name: "Light", backgroundColor: "#f5f5f7", textColor: "#1d1d1f", buttonColor: "#0071e3" },
  { name: "Midnight", backgroundColor: "#000000", textColor: "#f5f5f7", buttonColor: "#2997ff" },
  { name: "Warm", backgroundColor: "#fbf7f2", textColor: "#2b2118", buttonColor: "#c2410c" },
  { name: "Emerald", backgroundColor: "#f3faf6", textColor: "#0f2a1d", buttonColor: "#047857" },
];

// ---------------------------------------------------------------------
// Form model
// ---------------------------------------------------------------------
export const blankSlide = () => ({
  eyebrow: "",
  title: "",
  description: "",
  imageUrl: "",
  imageAlt: "",
  imageHeight: 620,
  imageFit: "cover",
  buttonLabel: "Buy now",
});

export const emptyForm = () => ({
  id: "",
  title: "",
  slug: "",
  description: "",
  backgroundColor: "#f5f5f7",
  textColor: "#1d1d1f",
  buttonColor: "#0071e3",
  isPublished: false,
  productId: "",
  slides: [blankSlide()],
  detailDescription: "",
  highlights: [],
  gallery: [],
  videoUrl: "",
  features: [],   // { title, content, imageUrl }
  specs: [],      // { title, content }
  badges: [],     // { title, content }
  policies: [],   // { title, content }
  faqs: [],       // { title, content }
  // saved copy of the product's options and price. Refreshed from the product on every save.
  variantType: "None",
  variants: [],   // { id, sku, colour, size, style, itemCount, price, mrp, stock, images }
  offerPrice: 0,
  offerMrp: 0,
});

// copy the product's options and price into the form (kept in sync, never typed by hand)
export const syncFromProduct = (form, p) => ({
  ...form,
  variantType: p.variantType || "None",
  variants: p.variants || [],
  offerPrice: p.price || 0,
  offerMrp: p.mrp || 0,
});

// ---------------------------------------------------------------------
// Product (GetAllAdmin row) -> what the builder needs
// ---------------------------------------------------------------------
export function mapProductForLanding(raw) {
  const variants = listValue(getValue(raw, "Variants", "variants"));
  const gallery = listValue(getValue(raw, "ImageUrls", "imageUrls")).filter((u) => typeof u === "string");
  const cover = getValue(raw, "Imageurl", "imageurl", "ImageUrl", "imageUrl");
  const imageUrls = [...new Set([cover, ...gallery].filter(Boolean))];

  const variantImages = [
    ...new Set(
      variants
        .flatMap((v) => [getValue(v, "ImageUrl", "imageUrl"), ...listValue(getValue(v, "ImageUrls", "imageUrls"))])
        .filter((u) => typeof u === "string" && u)
    ),
  ].filter((u) => !imageUrls.includes(u));

  const prices = variants.map((v) => Number(getValue(v, "Price", "price")) || 0).filter((n) => n > 0);
  const price = Number(getValue(raw, "Price", "price")) || (prices.length ? Math.min(...prices) : 0);

  const specs = [];
  const add = (title, value) => {
    const text = value === undefined || value === null ? "" : String(value).trim();
    if (text && text !== "0") specs.push({ title, content: text });
  };
  const weight = Number(getValue(raw, "Weight", "weight")) || 0;
  add("Brand", getValue(raw, "Brand", "brand"));
  add("Model", getValue(raw, "ModelNumber", "modelNumber"));
  add("Material", getValue(raw, "Material", "material"));
  add("Colour", getValue(raw, "Color", "color"));
  add("Size", getValue(raw, "Size", "size"));
  add("Dimensions", getValue(raw, "Dimensions", "dimensions"));
  add("Weight", weight > 0 ? `${weight} kg` : "");
  add("Country of origin", getValue(raw, "CountryOfOrigin", "countryOfOrigin"));
  add("Manufacturer", [getValue(raw, "Manufacturer", "manufacturer"), getValue(raw, "ManufacturerAddress", "manufacturerAddress")].filter(Boolean).join(", "));
  add("Packed by", [getValue(raw, "PackerName", "packerName"), getValue(raw, "PackerAddress", "packerAddress")].filter(Boolean).join(", "));

  const num = (x) => (x === "" || x === null || x === undefined ? null : Number(x));
  const mappedVariants = variants.map((v) => {
    const itemCount = Number(getValue(v, "ItemCount", "itemCount")) || 0;
    return {
      id: String(getValue(v, "Id", "id")),
      sku: String(getValue(v, "SKU", "sku")),
      colour: String(getValue(v, "Colour", "colour")),
      size: String(getValue(v, "Size", "size")),
      style: String(getValue(v, "Style", "style")),
      itemCount: itemCount ? String(itemCount) : "",
      price: Number(getValue(v, "Price", "price")) || 0,
      mrp: Number(getValue(v, "MRP", "mrp")) || 0,
      stock: num(getValue(v, "Stock", "stock")),
      images: [...new Set([getValue(v, "ImageUrl", "imageUrl"), ...listValue(getValue(v, "ImageUrls", "imageUrls"))]
        .filter((u) => typeof u === "string" && u))],
    };
  });
  const comboItems = listValue(getValue(raw, "ComboItems", "comboItems"))
    .map((c) => ({ name: String(getValue(c, "ProductName", "productName")), quantity: Number(getValue(c, "Quantity", "quantity")) || 1 }))
    .filter((c) => c.name);

  return {
    id: String(getValue(raw, "Id", "id")),
    variantType: String(getValue(raw, "VariantType", "variantType") || "None"),
    variants: mappedVariants,
    comboItems,
    stock: getProductStock(raw),
    name: getValue(raw, "ProductsName", "productsName", "ProductName", "productName"),
    sku: getValue(raw, "SKU", "sku"),
    brand: getValue(raw, "Brand", "brand"),
    shortDescription: getValue(raw, "ShortDescription", "shortDescription"),
    longDescription: getValue(raw, "LongDescription", "longDescription"),
    price,
    mrp: Number(getValue(raw, "MRP", "mrp")) || 0,
    imageUrls,
    variantImages,
    videoUrl: getValue(raw, "VideoUrl", "videoUrl"),
    bullets: listValue(getValue(raw, "BulletPoints", "bulletPoints")).filter((b) => typeof b === "string" && b.trim()),
    approvalStatus: getValue(raw, "ApprovalStatus", "approvalStatus") || "Pending",
    specs,
  };
}

// Fill the form from a product. overwrite=false only fills what is still empty.
export function applyProduct(form, p, overwrite) {
  const isEmpty = (v) => (Array.isArray(v) ? v.length === 0 : !v);
  const fill = (current, next) => (overwrite || isEmpty(current) ? next : current);

  const first = form.slides[0] ?? blankSlide();
  const hero = {
    ...first,
    eyebrow: fill(first.eyebrow, p.brand),
    title: fill(first.title, clip(`Buy ${p.name}`)),
    description: fill(first.description, p.shortDescription),
    imageUrl: fill(first.imageUrl, p.imageUrls[0] || ""),
    imageAlt: fill(first.imageAlt, p.name),
  };

  return syncFromProduct({
    ...form,
    productId: String(p.id),
    title: fill(form.title, clip(p.name)),
    slug: fill(form.slug, slugify(p.name)),
    description: fill(form.description, p.shortDescription),
    detailDescription: fill(form.detailDescription, p.longDescription),
    slides: [hero, ...form.slides.slice(1)],
    highlights: fill(form.highlights, p.bullets),
    gallery: fill(form.gallery, p.imageUrls),
    videoUrl: fill(form.videoUrl, p.videoUrl),
    specs: fill(form.specs, p.specs),
    badges: form.badges.length ? form.badges : defaultBadges(),
    policies: form.policies.length ? form.policies : defaultPolicies(),
    faqs: form.faqs.length ? form.faqs : defaultFaqs(),
  }, p);
}

// ---------------------------------------------------------------------
// API page (Pascal or camel case) -> form model
// ---------------------------------------------------------------------
export function mapPageFromApi(page) {
  const rawSlides = getValue(page, "Slides", "slides");
  const contents = getValue(page, "ProductContents", "productContents");
  const slideRows = Array.isArray(rawSlides)
    ? [...rawSlides].sort((a, b) => (Number(getValue(a, "SortOrder", "sortOrder")) || 0) - (Number(getValue(b, "SortOrder", "sortOrder")) || 0))
    : [];
  const contentRows = Array.isArray(contents) ? contents : [];

  const productId = String(
    slideRows.map((s) => getValue(s, "ProductId", "productId")).find(Boolean) ||
      getValue(contentRows[0], "ProductId", "productId") ||
      ""
  );
  const content = contentRows.find((c) => String(getValue(c, "ProductId", "productId")) === productId) ?? null;

  const sections = listValue(getValue(content, "Sections", "sections")).map((s) =>
    typeof s === "string"
      ? { type: "feature", title: s, content: "", imageUrl: "" }
      : {
          type: String(getValue(s, "Type", "type") || "feature").toLowerCase(),
          title: String(getValue(s, "Title", "title")),
          content: String(getValue(s, "Content", "content")),
          imageUrl: String(getValue(s, "ImageUrl", "imageUrl")),
        }
  );
  const ofType = (type) => sections.filter((s) => s.type === type);
  const pair = (s) => ({ title: s.title, content: s.content });
  const directPairs = (source, ...keys) => {
    const rawItems = listValue(getValue(source, ...keys));
    return rawItems
      .map((item) => {
        if (typeof item === "string") return { title: "", content: item };
        return {
          title: String(getValue(item, "Title", "title", "Name", "name", "PolicyName", "policyName", "Question", "question")),
          content: String(getValue(item, "Content", "content", "Text", "text", "Answer", "answer", "Description", "description")),
        };
      })
      .filter((item) => item.title || item.content);
  };

  const variantRows = ofType("variant").map((s) => {
    try { return { variantType: s.title, ...JSON.parse(s.content) }; } catch { return null; }
  }).filter(Boolean);
  const offer = (() => { try { return JSON.parse(ofType("offer")[0]?.content || "{}"); } catch { return {}; } })();

  return {
    id: getValue(page, "Id", "id", "LandingPageId", "landingPageId"),
    title: getValue(page, "Title", "title"),
    slug: getValue(page, "Slug", "slug"),
    description: getValue(page, "Description", "description"),
    backgroundColor: getValue(page, "BackgroundColor", "backgroundColor") || "#f5f5f7",
    textColor: getValue(page, "TextColor", "textColor") || "#1d1d1f",
    buttonColor: getValue(page, "ButtonColor", "buttonColor") || "#0071e3",
    isPublished: Boolean(getValue(page, "IsPublished", "isPublished")),
    productId,
    slides: slideRows.length
      ? slideRows.map((s) => ({
          eyebrow: String(getValue(s, "Eyebrow", "eyebrow")),
          title: String(getValue(s, "Title", "title")),
          description: String(getValue(s, "Description", "description")),
          imageUrl: String(getValue(s, "ImageUrl", "imageUrl")),
          imageAlt: String(getValue(s, "ImageAlt", "imageAlt")),
          imageHeight: Number(getValue(s, "ImageHeight", "imageHeight")) || 620,
          imageFit: getValue(s, "ImageFit", "imageFit") || "cover",
          buttonLabel: getValue(s, "ButtonLabel", "buttonLabel") || "Buy now",
        }))
      : [blankSlide()],
    detailDescription: String(getValue(content, "Description", "description")),
    highlights: listValue(getValue(content, "Highlights", "highlights")).filter((h) => typeof h === "string"),
    gallery: listValue(getValue(content, "GalleryImages", "galleryImages")).filter((u) => typeof u === "string"),
    videoUrl: String(getValue(content, "VideoUrl", "videoUrl")),
    features: ofType("feature").map((s) => ({ title: s.title, content: s.content, imageUrl: s.imageUrl })),
    specs: ofType("spec").map(pair),
    badges: ofType("badge").map(pair),
    policies: [
      ...ofType("policy").map(pair),
      ...directPairs(content, "Policies", "policies"),
      ...directPairs(page, "Policies", "policies"),
    ].filter((item, index, items) => items.findIndex((other) =>
      other.title === item.title && other.content === item.content
    ) === index),
    faqs: [
      ...ofType("faq").map(pair),
      ...directPairs(content, "Faqs", "faqs", "FAQs"),
      ...directPairs(page, "Faqs", "faqs", "FAQs"),
    ].filter((item, index, items) => items.findIndex((other) =>
      other.title === item.title && other.content === item.content
    ) === index),
    variantType: variantRows[0]?.variantType || "None",
    variants: variantRows.map((v) => ({
      id: String(v.id ?? ""), sku: String(v.sku ?? ""), colour: String(v.colour ?? ""), size: String(v.size ?? ""),
      style: String(v.style ?? ""), itemCount: String(v.itemCount ?? ""), price: Number(v.price) || 0, mrp: Number(v.mrp) || 0,
      stock: v.stock === null || v.stock === undefined ? null : Number(v.stock),
      images: Array.isArray(v.images) ? v.images : [],
    })),
    offerPrice: Number(offer.price) || 0,
    offerMrp: Number(offer.mrp) || 0,
  };
}

// The product as the public page can rebuild it from the saved copy (used if the live product can't be read).
export function productFromPage(page) {
  const prices = page.variants.map((v) => v.price).filter((n) => n > 0);
  return {
    id: page.productId, name: "", sku: "", brand: "",
    price: prices.length ? Math.min(...prices) : page.offerPrice,
    mrp: page.offerMrp, stock: null, imageUrls: [], variantImages: [], videoUrl: "", bullets: [], specs: [], comboItems: [],
    variantType: page.variantType, variants: page.variants,
  };
}

// Live product wins. Its options replace the saved copy only when it actually returns some.
export function mergeProduct(live, saved) {
  if (!live) return saved;
  const liveHas = live.variants.length > 0;
  return {
    ...saved, ...live,
    price: live.price > 0 ? live.price : saved.price,
    mrp: live.mrp > 0 ? live.mrp : saved.mrp,
    variantType: liveHas ? live.variantType : saved.variantType,
    variants: liveHas ? live.variants : saved.variants,
  };
}

// ---------------------------------------------------------------------
// form model -> API payload (same shape the existing endpoints already accept)
// ---------------------------------------------------------------------
export function buildPayload(form) {
  const keep = (s) => s.title.trim() || s.content.trim();
  const section = (type) => (s) => ({
    Type: type,
    Title: s.title.trim(),
    Content: s.content.trim(),
    ...(s.imageUrl ? { ImageUrl: s.imageUrl } : {}),
  });

  const hasOptions = !["None", "Combo", ""].includes(form.variantType) && form.variants.length > 0;
  const snapshot = [
    ...(hasOptions
      ? form.variants.map((v) => ({
          Type: "variant",
          Title: form.variantType,
          Content: JSON.stringify({
            id: v.id, sku: v.sku, colour: v.colour, size: v.size, style: v.style, itemCount: v.itemCount,
            price: v.price, mrp: v.mrp, stock: v.stock, images: v.images.slice(0, 4),
          }),
        }))
      : []),
    ...(form.offerPrice > 0 ? [{ Type: "offer", Title: "offer", Content: JSON.stringify({ price: form.offerPrice, mrp: form.offerMrp }) }] : []),
  ];

  const sections = [
    ...snapshot,
    ...form.features.filter(keep).map(section("feature")),
    ...form.specs.filter(keep).map(section("spec")),
    ...form.badges.filter(keep).map(section("badge")),
    ...form.policies.filter(keep).map(section("policy")),
    ...form.faqs.filter(keep).map(section("faq")),
  ];

  return {
    Title: form.title.trim(),
    Slug: slugify(form.slug),
    Description: form.description.trim(),
    BackgroundColor: form.backgroundColor,
    TextColor: form.textColor,
    ButtonColor: form.buttonColor,
    IsPublished: form.isPublished,
    Slides: form.slides.map((slide, index) => ({
      SortOrder: index,
      Eyebrow: slide.eyebrow.trim(),
      Title: slide.title.trim(),
      Description: slide.description.trim(),
      ImageUrl: slide.imageUrl.trim(),
      ImageAlt: slide.imageAlt.trim(),
      ImageHeight: Number(slide.imageHeight) || 620,
      ImageFit: slide.imageFit,
      ProductId: form.productId || null,
      ButtonLabel: slide.buttonLabel.trim() || "Buy now",
    })),
    ProductContents: form.productId
      ? [{
          ProductId: form.productId,
          Description: form.detailDescription.trim(),
          GalleryImages: form.gallery,
          VideoUrl: form.videoUrl.trim(),
          Highlights: form.highlights.map((h) => h.trim()).filter(Boolean),
          Sections: sections,
        }]
      : [],
  };
}

// ---------------------------------------------------------------------
// Public page response (or the admin preview payload) -> { page, ratings, reviews }
// ---------------------------------------------------------------------
const lower = (v) => String(v ?? "").toLowerCase();

export function normalizePublic(raw) {
  const ratings = {};
  listValue(getValue(raw, "ProductRatings", "productRatings")).forEach((r) => {
    ratings[lower(getValue(r, "ProductId", "productId"))] = {
      avg: Number(getValue(r, "AverageRating", "averageRating")) || 0,
      count: Number(getValue(r, "ReviewCount", "reviewCount")) || 0,
    };
  });

  const reviews = listValue(getValue(raw, "Reviews", "reviews")).map((r) => ({
    id: getValue(r, "Id", "id"),
    productId: lower(getValue(r, "ProductId", "productId")),
    name: getValue(r, "ReviewerName", "reviewerName") || "Customer",
    rating: Number(getValue(r, "Rating", "rating")) || 0,
    comment: getValue(r, "Comment", "comment") || "",
    images: listValue(getValue(r, "ImageUrls", "imageUrls")).filter((u) => typeof u === "string"),
    videoUrl: getValue(r, "VideoUrl", "videoUrl") || "",
    date: getValue(r, "CreatedDate", "createdDate"),
  }));

  return { page: mapPageFromApi(raw), ratings, reviews };
}

const wordsOf = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((word) => word.length > 2);

export function matchCatalogueProduct(page, products) {
  const pageWords = new Set(wordsOf(`${page?.slug} ${page?.title} ${page?.description}`));
  let best = null;
  let bestScore = 0;
  for (const product of products || []) {
    const score = wordsOf(`${product.name || product.productName || ""} ${product.size || ""} ${product.subCategory || ""}`)
      .filter((word) => pageWords.has(word)).length;
    if (score > bestScore) {
      best = product;
      bestScore = score;
    }
  }
  return bestScore >= 2 ? best : null;
}

export function descriptionLines(text) {
  return String(text || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

const resolveMediaList = (urls) =>
  [...new Set((urls || []).map((url) => resolveProductImageUrl(url)).filter(Boolean))];

export function hydrateCampaignPage(page, product) {
  if (!page) return page;
  const images = resolveMediaList([
    ...(page.gallery || []),
    page.slides?.[0]?.imageUrl,
    ...(product?.imageUrls || []),
    product?.image,
    product?.imageurl,
  ]);
  const lines = descriptionLines(page.description).filter((line) => /\s/.test(line) || line.length < 70);
  const highlights = page.highlights?.length
    ? page.highlights
    : product?.bullets?.length
      ? product.bullets
      : lines;
  const specs = page.specs?.length ? page.specs : product?.specs || [];
  const badges = page.badges?.length ? page.badges : defaultBadges();
  const sourceSlides = page.slides?.length ? page.slides : [blankSlide()];
  const slides = sourceSlides.map((slide, index) => ({
    ...slide,
    eyebrow: slide.eyebrow || product?.brand || "EMYRA",
    title: slide.title || product?.name || page.title,
    description: slide.description || (index === 0 ? (lines.length > 1 ? lines.join("\n") : product?.shortDescription || lines[0] || page.description) : slide.description),
    imageUrl: resolveProductImageUrl(slide.imageUrl) || images[0] || "",
    imageAlt: slide.imageAlt || product?.name || page.title,
    imageFit: resolveProductImageUrl(slide.imageUrl) ? slide.imageFit || "cover" : "contain",
    buttonLabel: slide.buttonLabel || "Buy now",
  }));

  return {
    ...page,
    productId: product?.id || page.productId || "",
    buttonColor: !page.buttonColor || String(page.buttonColor).toLowerCase() === "#0071e3" ? "#08756d" : page.buttonColor,
    slides,
    gallery: images,
    highlights,
    specs,
    badges,
    features: (page.features || []).map((feature) => ({
      ...feature,
      imageUrl: resolveProductImageUrl(feature.imageUrl),
    })),
    videoUrl: resolveProductImageUrl(page.videoUrl) || page.videoUrl || "",
  };
}