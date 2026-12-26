const valueOf = (item, ...keys) => {
  for (const key of keys) {
    if (item?.[key] !== undefined && item?.[key] !== null) return item[key];
  }
  return undefined;
};

const stockNumber = (value) => {
  if (value === undefined || value === null || value === "") return null;
  const stock = Number(value);
  return Number.isFinite(stock) ? stock : null;
};

function variantRows(product) {
  const value = valueOf(product, "variants", "Variants");
  if (Array.isArray(value)) return value;
  if (typeof value !== "string" || !value.trim()) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function getProductStock(product) {
  const variants = variantRows(product);
  if (variants.length) {
    const stocks = variants
      .map((variant) => stockNumber(valueOf(variant, "stock", "Stock")))
      .filter((stock) => stock !== null);
    if (stocks.length) return stocks.reduce((total, stock) => total + stock, 0);
  }
  return stockNumber(valueOf(product, "stock", "Stock"));
}
