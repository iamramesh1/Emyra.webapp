import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import ProductCard from "./ProductCard";
import productService, {
  getProductCategories,
  getProductCategory,
  getProductSubcategories,
  getProductSubcategory,
} from "../../../services/productService";
import { categoryUrl, slugify } from "../../../services/productUrl";

const selectedValues = (params, key) =>
  [...new Set(params.getAll(key).flatMap((value) => value.split(",")).filter(Boolean))];
const getProductParent = (product) =>
  String(product.parentSubCategory ?? product.ParentSubCategory ?? "").trim();

const ProductList = () => {
  const [allProducts, setAllProducts] = useState(null);
  const [catalogError, setCatalogError] = useState("");
  const [filteredResponse, setFilteredResponse] = useState({ key: "", items: [], error: "" });
  const location = useLocation();
  const navigate = useNavigate();
  const { categorySlug, parentSlug, subcategorySlug } = useParams();
  const params = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const queryCategories = useMemo(() => selectedValues(params, "category"), [params]);
  const queryParents = useMemo(() => selectedValues(params, "parent"), [params]);
  const querySubcategories = useMemo(() => selectedValues(params, "subcategory"), [params]);
  const catalogProducts = useMemo(() => allProducts ?? [], [allProducts]);
  const pathCategory = useMemo(
    () => catalogProducts.find((product) => slugify(getProductCategory(product)) === categorySlug),
    [catalogProducts, categorySlug]
  );
  const pathParent = useMemo(
    () => catalogProducts.find((product) =>
      (!categorySlug || categorySlug === "all" || slugify(getProductCategory(product)) === categorySlug) &&
      slugify(getProductParent(product)) === parentSlug
    ),
    [catalogProducts, categorySlug, parentSlug]
  );
  const pathSubcategory = useMemo(
    () => catalogProducts.find((product) =>
      (!categorySlug || categorySlug === "all" || slugify(getProductCategory(product)) === categorySlug) &&
      (!parentSlug || parentSlug === "all" || slugify(getProductParent(product)) === parentSlug) &&
      slugify(getProductSubcategory(product)) === subcategorySlug
    ),
    [catalogProducts, categorySlug, parentSlug, subcategorySlug]
  );
  const hasFriendlyPath = Boolean(categorySlug || parentSlug || subcategorySlug);
  const pathIsValid =
    (!categorySlug || categorySlug === "all" || Boolean(pathCategory)) &&
    (!parentSlug || parentSlug === "all" || Boolean(pathParent)) &&
    (!subcategorySlug || subcategorySlug === "all" || Boolean(pathSubcategory));
  const selectedCategories = useMemo(
    () => hasFriendlyPath
      ? (pathCategory ? [getProductCategory(pathCategory)] : [])
      : queryCategories,
    [hasFriendlyPath, pathCategory, queryCategories]
  );
  const selectedParents = useMemo(
    () => hasFriendlyPath
      ? (pathParent ? [getProductParent(pathParent)] : [])
      : queryParents,
    [hasFriendlyPath, pathParent, queryParents]
  );
  const selectedSubcategories = useMemo(
    () => hasFriendlyPath
      ? (pathSubcategory ? [getProductSubcategory(pathSubcategory)] : [])
      : querySubcategories,
    [hasFriendlyPath, pathSubcategory, querySubcategories]
  );
  const searchQuery = (params.get("q") || "").trim().toLocaleLowerCase();
  const categoryFilterKey = selectedCategories.join("\u001f");
  const subcategoryFilterKey = selectedSubcategories.join("\u001f");
  const hasServerFilters = Boolean(categoryFilterKey || subcategoryFilterKey);
  const serverFilterKey = `${categoryFilterKey}\u001e${subcategoryFilterKey}`;

  useEffect(() => {
    let active = true;
    productService.getProducts()
      .then((data) => {
        if (active) {
          setAllProducts(data);
          setCatalogError("");
        }
      })
      .catch((error) => {
        console.error("Failed to load products:", error);
        if (active) {
          setAllProducts([]);
          setCatalogError("Unable to load products right now. Please try again later.");
        }
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!hasServerFilters) return undefined;

    let active = true;
    productService.getProducts({
      categories: categoryFilterKey ? categoryFilterKey.split("\u001f") : [],
      subcategories: subcategoryFilterKey ? subcategoryFilterKey.split("\u001f") : [],
    })
      .then((items) => {
        if (active) setFilteredResponse({ key: serverFilterKey, items, error: "" });
      })
      .catch((error) => {
        console.error("Failed to load filtered products:", error);
        if (active) {
          setFilteredResponse({
            key: serverFilterKey,
            items: [],
            error: "Unable to load the selected products right now.",
          });
        }
      });
    return () => { active = false; };
  }, [hasServerFilters, categoryFilterKey, subcategoryFilterKey, serverFilterKey]);

  const products = useMemo(
    () => hasServerFilters
      ? (filteredResponse.key === serverFilterKey ? filteredResponse.items : [])
      : catalogProducts,
    [hasServerFilters, filteredResponse, serverFilterKey, catalogProducts]
  );
  const loading = allProducts === null ||
    (hasServerFilters && filteredResponse.key !== serverFilterKey);
  const loadError = hasServerFilters
    ? (filteredResponse.key === serverFilterKey ? filteredResponse.error : "")
    : catalogError;

  const categories = useMemo(() => getProductCategories(catalogProducts), [catalogProducts]);
  const parents = useMemo(() => [...new Set(
    catalogProducts
      .filter((product) =>
        selectedCategories.length === 0 ||
        selectedCategories.some((name) => getProductCategory(product).toLocaleLowerCase() === name.toLocaleLowerCase())
      )
      .map(getProductParent)
      .filter(Boolean)
  )], [catalogProducts, selectedCategories]);
  const subcategories = useMemo(
    () => getProductSubcategories(
      catalogProducts.filter((product) =>
        (selectedCategories.length === 0 ||
          selectedCategories.some((name) =>
            getProductCategory(product).toLocaleLowerCase() === name.toLocaleLowerCase()
          )) &&
        (selectedParents.length === 0 ||
          selectedParents.some((name) =>
            getProductParent(product).toLocaleLowerCase() === name.toLocaleLowerCase()
          ))
      ),
      ""
    ),
    [catalogProducts, selectedCategories, selectedParents]
  );
  const filtered = useMemo(() => products.filter((product) => {
    const category = getProductCategory(product).toLocaleLowerCase();
    const subcategory = getProductSubcategory(product).toLocaleLowerCase();
    const parent = getProductParent(product).toLocaleLowerCase();
    const matchesCategory =
      selectedCategories.length === 0 ||
      selectedCategories.some((name) => category === name.toLocaleLowerCase());
    const matchesSubcategory =
      selectedSubcategories.length === 0 ||
      selectedSubcategories.some((name) => subcategory === name.toLocaleLowerCase());
    const matchesParent =
      selectedParents.length === 0 ||
      selectedParents.some((name) => parent === name.toLocaleLowerCase());
    const productName = String(
      product.productName ??
      product.ProductsName ??
      product.ProductName ??
      product.title ??
      product.Title ??
      ""
    ).toLocaleLowerCase();
    return pathIsValid && matchesCategory && matchesParent && matchesSubcategory && (!searchQuery || productName.includes(searchQuery));
  }), [products, selectedCategories, selectedParents, selectedSubcategories, searchQuery, pathIsValid]);

  const updateFilters = (key, value) => {
    const values = key === "category"
      ? selectedCategories
      : key === "parent"
        ? selectedParents
        : selectedSubcategories;
    const nextValues = values.includes(value)
      ? values.filter((item) => item !== value)
      : [...values, value];
    const nextCategories = key === "category" ? nextValues : selectedCategories;
    const nextParents = key === "category" ? [] : key === "parent" ? nextValues : selectedParents;
    const nextSubcategories = key === "category" || key === "parent"
      ? []
      : nextValues;
    const query = params.get("q") ? `?q=${encodeURIComponent(params.get("q"))}` : "";

    if (nextCategories.length <= 1 && nextParents.length <= 1 && nextSubcategories.length <= 1) {
      let parent = nextParents[0] || "";
      const category = nextCategories[0] || "";
      const subcategory = nextSubcategories[0] || "";
      if (subcategory && !parent) {
        parent = getProductParent(catalogProducts.find((product) =>
          getProductCategory(product).toLocaleLowerCase() === category.toLocaleLowerCase() &&
          getProductSubcategory(product).toLocaleLowerCase() === subcategory.toLocaleLowerCase()
        ) || {});
      }
      navigate({ pathname: categoryUrl(category, parent, subcategory).replace(/^\/products\/all$/, "/products"), search: query });
      return;
    }

    const next = new URLSearchParams();
    nextCategories.forEach((item) => next.append("category", item));
    nextParents.forEach((item) => next.append("parent", item));
    nextSubcategories.forEach((item) => next.append("subcategory", item));
    if (params.get("q")) next.set("q", params.get("q"));
    navigate({ pathname: "/products", search: next.toString() ? `?${next}` : "" });
  };

  const clearFilters = () => {
    navigate({ pathname: "/products", search: params.get("q") ? `?q=${encodeURIComponent(params.get("q"))}` : "" });
  };

  const categoryCount = (category) => catalogProducts.filter(
    (product) => getProductCategory(product).toLocaleLowerCase() === category.toLocaleLowerCase()
  ).length;
  const subcategoryCount = (subcategory) => catalogProducts.filter((product) => {
    const matchesCategory =
      selectedCategories.length === 0 ||
      selectedCategories.some((name) => getProductCategory(product).toLocaleLowerCase() === name.toLocaleLowerCase());
    return matchesCategory &&
      (selectedParents.length === 0 || selectedParents.some((name) => getProductParent(product).toLocaleLowerCase() === name.toLocaleLowerCase())) &&
      getProductSubcategory(product).toLocaleLowerCase() === subcategory.toLocaleLowerCase();
  }).length;

  const heading = selectedSubcategories.join(", ") ||
    selectedParents.join(", ") ||
    selectedCategories.join(", ") ||
    (hasFriendlyPath && categorySlug !== "all" ? categorySlug.replace(/-/g, " ") : "All products");

  return (
    <main className="catalog-page">
      <h1 className="catalog-heading">{heading}</h1>
      <div className="catalog-layout">
        <aside className="catalog-sidebar" aria-label="Product filters">
          <div className="catalog-filter-heading">
            <h2>Filters</h2>
            {(selectedCategories.length > 0 || selectedParents.length > 0 || selectedSubcategories.length > 0) && (
              <button type="button" onClick={clearFilters}>Clear</button>
            )}
          </div>
          <fieldset className="catalog-filter-group">
            <legend>Category</legend>
            {categories.map((category) => (
              <label key={category} className="catalog-check-option">
                <input
                  type="checkbox"
                  checked={selectedCategories.some((name) => name.toLocaleLowerCase() === category.toLocaleLowerCase())}
                  onChange={() => updateFilters("category", category)}
                />
                <span>{category}</span>
                <small>{categoryCount(category)}</small>
              </label>
            ))}
          </fieldset>
          {parents.length > 0 && (
            <fieldset className="catalog-filter-group">
              <legend>Parent category</legend>
              {parents.map((parent) => (
                <label key={parent} className="catalog-check-option">
                  <input
                    type="checkbox"
                    checked={selectedParents.some((name) => name.toLocaleLowerCase() === parent.toLocaleLowerCase())}
                    onChange={() => updateFilters("parent", parent)}
                  />
                  <span>{parent}</span>
                  <small>{catalogProducts.filter((product) =>
                    (selectedCategories.length === 0 ||
                      selectedCategories.some((name) => getProductCategory(product).toLocaleLowerCase() === name.toLocaleLowerCase())) &&
                    getProductParent(product).toLocaleLowerCase() === parent.toLocaleLowerCase()
                  ).length}</small>
                </label>
              ))}
            </fieldset>
          )}
          {subcategories.length > 0 && (
            <fieldset className="catalog-filter-group">
              <legend>Subcategory</legend>
              {subcategories.map((subcategory) => (
                <label key={subcategory} className="catalog-check-option">
                  <input
                    type="checkbox"
                    checked={selectedSubcategories.some((name) => name.toLocaleLowerCase() === subcategory.toLocaleLowerCase())}
                    onChange={() => updateFilters("subcategory", subcategory)}
                  />
                  <span>{subcategory}</span>
                  <small>{subcategoryCount(subcategory)}</small>
                </label>
              ))}
            </fieldset>
          )}
        </aside>

        <section className="catalog-results" aria-label="Product results">
          <p className="catalog-result-count">
            {loading ? "Loading products…" : `${filtered.length} product${filtered.length === 1 ? "" : "s"}`}
          </p>
          {loading ? (
            <div className="catalog-state" role="status">Loading products…</div>
          ) : loadError ? (
            <div className="catalog-state" role="alert">{loadError}</div>
          ) : filtered.length === 0 ? (
            <div className="catalog-state">No products match these filters.</div>
          ) : (
            <div className="product-grid">
              {filtered.map((product, index) => (
                <ProductCard key={product.id ?? product.Id ?? product.productId ?? index} product={product} />
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
};

export default ProductList;
