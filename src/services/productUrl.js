export function slugify(value) {
  return String(value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .trim()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function categoryUrl(category, parentSubCategory = "", subCategory = "") {
  const parts = [slugify(category) || "all"];
  if (parentSubCategory || subCategory) parts.push(slugify(parentSubCategory) || "all");
  if (subCategory) parts.push(slugify(subCategory) || "all");
  return `/products/${parts.map(encodeURIComponent).join("/")}`;
}

export function productUrl(product) {
  const id = product.id ?? product.Id ?? product.productId ?? product.ProductId;
  const name =
    product.name ??
    product.Name ??
    product.title ??
    product.Title ??
    product.productName ??
    product.ProductName ??
    product.ProductsName;
  const category = product.category ?? product.Category;
  const parentSubCategory = product.parentSubCategory ?? product.ParentSubCategory;
  const subCategory = product.subCategory ?? product.SubCategory;
  const productSlug = slugify(name) || "product";
  const idValue = String(id ?? "").toLocaleLowerCase();
  const productSlugAndId = idValue ? `${productSlug}-${idValue}` : productSlug;
  const parts = [
    slugify(category) || "all",
    slugify(parentSubCategory) || "all",
    slugify(subCategory) || "all",
    productSlugAndId,
  ];
  return `/products/${parts.map(encodeURIComponent).join("/")}`;
}

export function productIdFromSlug(productSlugAndId) {
  const match = String(productSlugAndId ?? "").match(
    /-(\d+|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i
  );
  return match?.[1] ?? "";
}
