import env from "../config/env";
import publicApiClient from "./publicapiClient";
import { getProductStock } from "./productStock";

let productsRequest;
let catalogueRowsRequest;

function catalogSellingPrice(product) {
  const price = Number(product?.price) || 0;
  if (price > 0) return price;
  const variantPrices = (product?.variants ?? [])
    .map((variant) => Number(variant.price ?? variant.Price) || 0)
    .filter((value) => value > 0);
  return variantPrices.length ? Math.min(...variantPrices) : 0;
}

function catalogMrp(product, sellingPrice) {
  const mrp = Number(product?.mrp) || 0;
  if (mrp > sellingPrice) return mrp;
  const variantMrps = (product?.variants ?? [])
    .map((variant) => Number(variant.mrp ?? variant.MRP ?? variant.Mrp) || 0)
    .filter((value) => value > sellingPrice);
  return variantMrps.length ? Math.min(...variantMrps) : mrp;
}

async function fetchCatalogueRows() {
  if (!catalogueRowsRequest) {
    catalogueRowsRequest = publicApiClient.get("/product/GetAll")
      .then(normalizeProductRows)
      .catch((error) => {
        catalogueRowsRequest = null;
        throw error;
      });
  }
  return catalogueRowsRequest;
}

async function hydrateCatalogueProduct(product) {
  const needsImages = !product?.imageUrls?.length;
  const needsPrice = !(Number(product?.price) > 0);
  if (!needsImages && !needsPrice) return product;

  try {
    const detail = await productService.getProduct(getProductIdSafe(product));
    const merged = {
      ...product,
      ...detail,
      category: product.category || detail.category,
    };
    const price = catalogSellingPrice(merged);
    return {
      ...merged,
      price,
      mrp: catalogMrp(merged, price),
    };
  } catch (error) {
    console.warn("Could not load catalogue details for product", product?.id, error);
    return product;
  }
}

function getProductIdSafe(product) {
  return product?.id ?? product?.Id ?? product?.productId ?? product?.ProductId;
}

function getPayload(response) {
  let payload = response?.data ?? response;
  for (let depth = 0; depth < 4; depth += 1) {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) break;
    if (payload.success === false || payload.Success === false) {
      throw new Error(payload.message ?? payload.Message ?? "The product API request failed.");
    }
    const nested = payload.data ?? payload.Data;
    if (nested === undefined || nested === payload) break;
    payload = nested;
  }
  return payload;
}

function mediaOrigin() {
  try {
    return new URL(env.MEDIA_BASE_URL || env.DIGITAL_API_URL).origin;
  } catch {
    return new URL(env.DIGITAL_API_URL).origin;
  }
}

function resolveImageUrl(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  const rawPath = value.trim();
  const diskPath = rawPath.match(/^[a-z]:[\\/]+ProductImages[\\/]+(.+)$/i);
  const path = diskPath
    ? `/ProductImages/${diskPath[1].split(/[\\/]/).map(encodeURIComponent).join("/")}`
    : rawPath.replace(/\\/g, "/");
  try {
    const apiOrigin = new URL(env.DIGITAL_API_URL).origin;
    const assetOrigin = mediaOrigin();
    const assetUrl = new URL(path, `${assetOrigin}/`);
    const isUploadedMedia = /^\/uploads\/(?:product-(?:images|videos)|landing-pages)\//i.test(assetUrl.pathname);
    if (isUploadedMedia) {
      // Product files live on the media host. Storefront URLs such as emyra.in
      // currently return the website HTML instead of the image.
      return new URL(`${assetUrl.pathname}${assetUrl.search}${assetUrl.hash}`, `${assetOrigin}/`).toString();
    }
    const imageUrl = new URL(path, `${apiOrigin}/`);
    if (/\/(?:product)?images\/?$/i.test(imageUrl.pathname)) return "";
    return imageUrl.toString();
  } catch {
    return path;
  }
}

export const resolveProductImageUrl = resolveImageUrl;

function imageValues(value) {
  if (!value) return [];
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [parsed];
    } catch {
      return [value];
    }
  }
  return Array.isArray(value) ? value : [value];
}

function imageUrlOf(image) {
  if (typeof image === "string") return resolveImageUrl(image);
  return resolveImageUrl(
    image?.ImagesPath ??
    image?.imagesPath ??
    image?.ImageUrl ??
    image?.imageUrl ??
    image?.Url ??
    image?.url
  );
}

function arrayValue(value) {
  if (Array.isArray(value)) return value;
  if (typeof value !== "string" || !value.trim()) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function normalizeVariantType(value, variants) {
  const type = String(value ?? "").toLowerCase().replace(/[^a-z]/g, "");
  if (type === "colour" || type === "color") return "Colour";
  if (type === "coloursize" || type === "colorsize") return "ColourSize";
  if (type === "numberofitems") return "NumberOfItems";
  if (type === "style") return "Style";
  if (type === "combo") return "Combo";
  if (type && type !== "none") return value;
  if (!variants.length) return "None";
  const hasColour = variants.some((variant) => variant.Colour ?? variant.colour ?? variant.Color ?? variant.color);
  const hasSize = variants.some((variant) => variant.Size ?? variant.size);
  if (hasColour && hasSize) return "ColourSize";
  if (hasColour) return "Colour";
  if (variants.some((variant) => variant.Style ?? variant.style)) return "Style";
  if (variants.some((variant) => variant.ItemCount ?? variant.itemCount)) return "NumberOfItems";
  return "None";
}

function normalizeVariants(value) {
  return arrayValue(value).map((variant) => {
    const images = [
      variant.ImageUrls,
      variant.imageUrls,
      variant.Images,
      variant.images,
      variant.VariantImages,
      variant.variantImages,
    ].flatMap(imageValues).map(imageUrlOf).filter(Boolean);
    return {
      ...variant,
      id: variant.id ?? variant.Id ?? variant.VariantId ?? variant.variantId ?? variant.ProductVariantId ?? variant.productVariantId,
      sku: variant.sku ?? variant.SKU ?? variant.Sku ?? "",
      colour: variant.colour ?? variant.Colour ?? variant.color ?? variant.Color ?? "",
      size: variant.size ?? variant.Size ?? "",
      style: variant.style ?? variant.Style ?? "",
      itemCount: variant.itemCount ?? variant.ItemCount ?? 0,
      price: variant.price ?? variant.Price ?? 0,
      mrp: variant.mrp ?? variant.MRP ?? variant.Mrp ?? 0,
      stock: variant.stock ?? variant.Stock ?? null,
      imageUrls: [...new Set(images)],
      images: [...new Set(images)],
    };
  });
}

function catalogName(value) {
  if (typeof value === "string") return value.trim();
  return String(
    value?.categoryName ??
    value?.CategoryName ??
    value?.subCategoryName ??
    value?.SubCategoryName ??
    value?.name ??
    value?.Name ??
    ""
  ).trim();
}

function normalizeProduct(product) {
  const variants = normalizeVariants(product.Variants ?? product.variants);
  const imageSources = [
    product.ImageUrls,
    product.imageUrls,
    product.ProductImageUrls,
    product.productImageUrls,
    product.ProductImages,
    product.productImages,
    product.Images,
    product.images,
  ];
  let imageUrls = [];
  for (const source of imageSources) {
    imageUrls = imageValues(source).map(imageUrlOf).filter(Boolean);
    if (imageUrls.length) break;
  }
  const primaryImage = resolveImageUrl(
    product.Imageurl ??
    product.ImageUrl ??
    product.imageUrl ??
    product.imageurl ??
    product.image
  );
  if (primaryImage && !imageUrls.includes(primaryImage)) imageUrls.unshift(primaryImage);

  return {
    ...product,
    id: product.id ?? product.Id ?? product.productId ?? product.ProductId,
    productName:
      product.productName ??
      product.ProductName ??
      product.ProductsName ??
      product.Title ??
      product.title ??
      "",
    category: catalogName(product.category ?? product.Category),
    subCategory: catalogName(
      product.subCategory ??
      product.SubCategory ??
      product.subcategory ??
      product.Subcategory
    ),
    parentSubCategory: catalogName(
      product.parentSubCategory ??
      product.ParentSubCategory ??
      product.parentSubcategory ??
      product.ParentSubcategory
    ),
    price: product.price ?? product.Price ?? 0,
    mrp: product.mrp ?? product.MRP ?? product.Mrp ?? 0,
    ratingAverage: Number(product.ratingAverage ?? product.RatingAverage ?? product.rating?.rate) || 0,
    ratingCount: Number(product.ratingCount ?? product.RatingCount ?? product.rating?.count) || 0,
    stock: getProductStock({ ...product, variants }),
    variantType: normalizeVariantType(product.variantType ?? product.VariantType, variants),
    variants,
    videoUrl: resolveImageUrl(product.videoUrl ?? product.VideoUrl ?? ""),
    longDescription: product.longDescription ?? product.LongDescription ?? "",
    createdAt: product.createdAt ?? product.CreatedAt ?? product.createdDate ?? product.CreatedDate ?? "",
    imageUrls,
    images: imageUrls,
    image: imageUrls[0] ?? "",
  };
}

function normalizeProductRows(response) {
  const payload = getPayload(response);
  const rows = Array.isArray(payload)
    ? payload
    : payload?.items ?? payload?.Items;
  if (!Array.isArray(rows)) {
    throw new Error("The product catalogue returned an invalid response.");
  }
  return rows.map(normalizeProduct);
}

// function normalizeReview(review) {
//   return {
//     id: review.id ?? review.Id ?? "",
//     reviewerName: review.reviewerName ?? review.ReviewerName ?? "Customer",
//     rating: Number(review.rating ?? review.Rating) || 0,
//     comment: review.comment ?? review.Comment ?? "",
//     imageUrls: arrayValue(review.imageUrls ?? review.ImageUrls)
//       .filter((url) => typeof url === "string")
//       .map(resolveImageUrl)
//       .filter(Boolean),
//     videoUrl: resolveImageUrl(review.videoUrl ?? review.VideoUrl ?? ""),
//     createdDate: review.createdDate ?? review.CreatedDate ?? "",
//   };
// }
function normalizeReview(review) {
  return {
    id: review.id ?? review.Id ?? "",
    productId: review.productId ?? review.ProductId ?? "",
    reviewerName:
      review.reviewerName ?? review.ReviewerName ?? "Customer",

    rating: Number(review.rating ?? review.Rating) || 0,

    comment: review.comment ?? review.Comment ?? "",

    imageUrls: arrayValue(
      review.imageUrls ?? review.ImageUrls
    )
      .filter((url) => typeof url === "string")
      .map(resolveImageUrl)
      .filter(Boolean),

    videoUrl: resolveImageUrl(
      review.videoUrl ?? review.VideoUrl ?? ""
    ),

    createdDate:
      review.createdDate ?? review.CreatedDate ?? "",
  };
}
export const getProductCategory = (product) =>
  String(product.category ?? product.Category ?? "").trim();

export const getProductSubcategory = (product) =>
  String(
    product.subCategory ??
    product.SubCategory ??
    product.subcategory ??
    product.Subcategory ??
    ""
  ).trim();

export function getProductCategories(products) {
  return [...new Set(products.map(getProductCategory).filter(Boolean))];
}

export function getProductSubcategories(products, category = "") {
  const selectedCategory = category.trim().toLocaleLowerCase();
  return [
    ...new Set(
      products
        .filter((product) =>
          !selectedCategory ||
          getProductCategory(product).toLocaleLowerCase() === selectedCategory
        )
        .map(getProductSubcategory)
        .filter(Boolean)
    ),
  ];
}

const productService = {
  async getProducts(filters = {}) {
    const categories = Array.isArray(filters.categories) ? filters.categories.filter(Boolean) : [];
    const subcategories = Array.isArray(filters.subcategories) ? filters.subcategories.filter(Boolean) : [];
    if (categories.length || subcategories.length) {
      const response = await publicApiClient.get("/product/GetAll", {
        params: {
          ...(categories.length ? { category: categories.join(",") } : {}),
          ...(subcategories.length ? { subCategory: subcategories.join(",") } : {}),
        },
      });
      return Promise.all(normalizeProductRows(response).map(hydrateCatalogueProduct));
    }

    if (!productsRequest) {
      productsRequest = fetchCatalogueRows()
        .then((rows) => Promise.all(rows.map(hydrateCatalogueProduct)))
        .catch((error) => {
          productsRequest = null;
          throw error;
        });
    }
    return productsRequest;
  },

  async getProduct(id) {
    const responseProduct = getPayload(
      await publicApiClient.get(`/product/GetbyProductid/${encodeURIComponent(id)}`)
    );
    if (!responseProduct || typeof responseProduct !== "object" || Array.isArray(responseProduct)) {
      throw new Error("The product detail API returned an invalid response.");
    }
    const product = normalizeProduct(responseProduct);
    if (product.imageUrls.length) return product;

    // The current detail endpoint only returns Imageurl (sometimes just the
    // image directory); the catalogue endpoint includes the product's images.
    let catalogueProduct;
    try {
      catalogueProduct = (await fetchCatalogueRows()).find(
        (item) => String(item.id) === String(product.id ?? id)
      );
    } catch (error) {
      console.warn("Could not load catalogue images for the product detail:", error);
      return product;
    }
    if (!catalogueProduct?.imageUrls?.length) return product;

    return {
      ...product,
      imageUrls: catalogueProduct.imageUrls,
      images: catalogueProduct.imageUrls,
      image: catalogueProduct.imageUrls[0],
      imageurl: catalogueProduct.imageUrls[0],
    };
  },

  // async getProductReviews(id) {
  //   const payload = getPayload(
  //     await publicApiClient.get(`/product/GetReviews/public/${encodeURIComponent(id)}/reviews`)
  //   );
  //   const reviews = payload?.reviews ?? payload?.Reviews;
  //   if (!Array.isArray(reviews)) {
  //     throw new Error("The product reviews API returned an invalid response.");
  //   }
  //   const ratingCount = payload.ratingCount ?? payload.RatingCount;
  //   return {
  //     ratingAverage: Number(payload.ratingAverage ?? payload.RatingAverage) || 0,
  //     ratingCount: ratingCount === undefined || ratingCount === null ? reviews.length : Number(ratingCount) || 0,
  //     reviews: reviews.map(normalizeReview),
  //   };
  // },

//   async addProductReview(id, review) {
//     const payload = getPayload(
//       await publicApiClient.post(
//         `/product/productreviews/${encodeURIComponent(id)}`,
//         review
//       )
//     );
//     const created = payload?.review ?? payload?.Review ?? payload;
//     if (!created || typeof created !== "object" || Array.isArray(created)) {
//       throw new Error("The product review API returned an invalid response.");
//     }
//     return normalizeReview({
//       ...review,
//       ...created,
//       createdDate: created.createdDate ?? created.CreatedDate ?? new Date().toISOString(),
//     });
//   },
// };
  async addProductReview(id, review) {
  const payload = getPayload(
    await publicApiClient.post(
      `/product/AddproductReview/${encodeURIComponent(id)}`,
      review
    )
  );

  return {
    id: payload?.id ?? payload?.Id ?? "",
    productId: id,
    reviewerName: review.reviewerName,
    rating: review.rating,
    comment: review.comment,
    imageUrls: review.imageUrls ?? [],
    videoUrl: review.videoUrl ?? "",
    createdDate: new Date().toISOString()
  };
},
async getProductReviews(id) {
  const payload = getPayload(
    await publicApiClient.get(
      `/product/GetAllReviews/${encodeURIComponent(id)}`
    )
  );

  const reviews = Array.isArray(payload)
    ? payload
    : payload?.reviews ?? payload?.Reviews ?? [];

  if (!Array.isArray(reviews)) {
    throw new Error("Invalid product reviews response.");
  }

  return {
    reviews: reviews.map(normalizeReview),
    ratingCount: Number(payload?.ratingCount ?? reviews.length),
    ratingAverage: Number(payload?.ratingAverage) ||
      (reviews.length
        ? reviews.reduce((sum, r) =>
            sum + (Number(r.Rating ?? r.rating) || 0), 0
          ) / reviews.length
        : 0)
  };
},
};

export default productService;
