import { useState, useEffect, useCallback, useRef } from "react";
import {
  FaPlus, FaEdit, FaTrash, FaAmazon, FaSearch, FaChevronLeft, FaChevronRight,
  FaBoxOpen, FaFilter, FaSpinner, FaCheckCircle, FaExclamationCircle,
} from "react-icons/fa";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import env from "../../../config/env";
import categoryService from "../../../services/categoryService";
import { getProductStock } from "../../../services/productStock";
import { resolveProductImageUrl } from "../../../services/productService";

// ==========================================
// CONFIG / API CLIENT
// ==========================================
const API_BASE = `${env.DIGITAL_API_URL}/Product`;
const api = axios.create({ baseURL: env.DIGITAL_API_URL });
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("accessToken");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

const STATUS_OPTIONS = ["Active", "Inactive", "Draft", "OutOfStock"];
const BRAND_OPTIONS = ["EMYRA", "AMARUD"];
const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];
const TABLE_HEADERS = ["Product", "SKU", "Category", "Trader", "Price", "MRP", "GST", "Stock", "Status", "Actions"];

// ==========================================
// HELPERS
// ==========================================
const currency = (value) => {
  const n = Number(value);
  if (Number.isNaN(n)) return "-";
  return `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
};

function useDebouncedValue(value, delay = 400) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

// API row (PascalCase) -> the small shape the table needs
function mapProduct(p) {
  const variants = p.Variants ?? p.variants ?? [];
  const hasVariants = variants.length > 0;
  const prices = variants.map((v) => Number(v.Price ?? v.price ?? 0));
  const images = p.ImageUrls ?? p.imageUrls ?? [];

  return {
    id: p.Id ?? p.id,
    sku: p.SKU ?? p.sku ?? "",
    productCode: p.ProductCode ?? p.productCode ?? "",
    productName: p.ProductsName ?? p.productsName ?? p.ProductName ?? p.productName ?? "",
    brand: p.Brand ?? p.brand ?? "",
    category: p.Category ?? p.category ?? "",
    trader: p.Trader ?? p.trader ?? "",
    variantType: p.VariantType ?? p.variantType ?? "None",
    imageUrl: resolveProductImageUrl(p.Imageurl ?? p.imageurl ?? p.ImageUrl ?? p.imageUrl ?? images[0] ?? ""),
    // products with variations show the lowest price and the total stock
    price: hasVariants ? Math.min(...prices) : Number(p.Price ?? p.price ?? 0),
    priceIsFrom: variants.length > 1,
    mrp: Number(p.MRP ?? p.mrp ?? 0),
    stock: getProductStock(p),
    gstRate: p.GSTPercentage ?? p.gstPercentage ?? "",
    status: p.Status ?? p.status ?? "Active",
    approvalStatus: p.ApprovalStatus ?? p.approvalStatus ?? "Pending",
    rejectionReason: p.RejectionReason ?? p.rejectionReason ?? "",
  };
}

// ==========================================
// STYLES
// ==========================================
const inputStyle = {
  background: "var(--surface2)", border: "1px solid var(--border)", borderRadius: 8, padding: "10px 12px",
  color: "var(--text)", fontSize: 14, outline: "none", width: "100%", boxSizing: "border-box", fontFamily: "inherit",
};
const primaryButtonStyle = {
  display: "flex", alignItems: "center", gap: 8, padding: "11px 20px", background: "var(--accent)", color: "#fff",
  border: "none", borderRadius: 10, fontWeight: 600, fontSize: 14, cursor: "pointer",
};
const secondaryButtonStyle = {
  padding: "11px 20px", background: "var(--surface2)", color: "var(--text)", border: "1px solid var(--border)",
  borderRadius: 10, fontWeight: 600, fontSize: 14, cursor: "pointer",
};
const iconButtonStyle = {
  width: 34, height: 34, borderRadius: 8, border: "1px solid var(--border)", background: "var(--surface2)",
  color: "var(--text2)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0,
};
const filterLabelStyle = {
  display: "block", fontSize: 12, color: "var(--text2)", fontWeight: 600, marginBottom: 6,
};
const overlayStyle = {
  position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", display: "flex",
  alignItems: "center", justifyContent: "center", zIndex: 999, padding: 20,
};

// ==========================================
// TOAST + DELETE CONFIRM
// ==========================================
function Toast({ toast, onClose }) {
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(onClose, 3500);
    return () => clearTimeout(t);
  }, [toast, onClose]);
  if (!toast) return null;

  const isError = toast.type === "error";
  return (
    <div role="status" style={{
      position: "fixed", bottom: 28, right: 28, zIndex: 1000, display: "flex", alignItems: "center", gap: 10,
      padding: "14px 18px", borderRadius: "var(--radius)", background: isError ? "#3b1414" : "#0f2e1f",
      border: `1px solid ${isError ? "#b91c1c" : "var(--success)"}`, color: "#fff", minWidth: 260,
      boxShadow: "0 10px 30px rgba(0,0,0,0.35)",
    }}>
      {isError ? <FaExclamationCircle color="#f87171" /> : <FaCheckCircle color="var(--success)" />}
      <span style={{ fontSize: 14 }}>{toast.message}</span>
    </div>
  );
}

function DeleteConfirmModal({ product, onCancel, onConfirm, deleting }) {
  if (!product) return null;
  return (
    <div style={overlayStyle}>
      <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius)", width: "min(420px, 92vw)", padding: 26 }}>
        <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: 20, margin: "0 0 10px" }}>Delete product</h3>
        <p style={{ color: "var(--text2)", fontSize: 14, marginBottom: 24 }}>
          Are you sure you want to delete <strong>{product.productName}</strong> ({product.sku})?
        </p>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 12 }}>
          <button onClick={onCancel} style={secondaryButtonStyle}>Cancel</button>
          <button onClick={() => onConfirm(product)} style={{ ...primaryButtonStyle, background: "#dc2626" }} disabled={deleting}>
            {deleting ? "Deleting..." : "Delete"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// PRODUCT LIST PAGE
//   onAdd  - called by the "Add Product" button (ProductsPage shows the add form)
//   onEdit - optional; the Edit button is disabled until you pass it
// ==========================================
function ProductManage({ onAdd, onEdit }) {
  const navigate = useNavigate();
  const [categories, setCategories] = useState([]);
  const [categoryLoadError, setCategoryLoadError] = useState("");

  // data + pagination
  const [products, setProducts] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // filters
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [brand, setBrand] = useState("");
  const [status, setStatus] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [stockFilter, setStockFilter] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const debouncedSearch = useDebouncedValue(search, 400);

  // actions
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const [toast, setToast] = useState(null);
  const notify = (message, type = "success") => setToast({ message, type });

  const abortRef = useRef(null);
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  // categories for the filter
  useEffect(() => {
    let active = true;
    categoryService.getCategories()
      .then((rows) => { if (active) { setCategories(rows); setCategoryLoadError(""); } })
      .catch((err) => {
        console.error("Failed to load categories:", err);
        if (active) setCategoryLoadError("Categories could not be loaded; check the category API.");
      });
    return () => { active = false; };
  }, []);

  // ---------- load ----------
  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError(null);

    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const params = { page, pageSize };
    if (debouncedSearch) params.search = debouncedSearch;
    if (category) params.category = category;
    if (brand) params.brand = brand;
    if (status) params.status = status;
    if (minPrice) params.minPrice = minPrice;
    if (maxPrice) params.maxPrice = maxPrice;
    if (stockFilter) params.stockFilter = stockFilter;

    try {
      const res = await api.get(`${API_BASE}/GetAllAdmin`, { params, signal: controller.signal });
      // ApiResponse: { Success, Data: { Items, TotalCount } }
      const payload = res.data?.Data ?? res.data?.data ?? res.data;
      const rows = payload?.items ?? payload?.Items ?? payload ?? [];
      const total = payload?.totalCount ?? payload?.TotalCount ?? (Array.isArray(rows) ? rows.length : 0);
      setProducts((Array.isArray(rows) ? rows : []).map(mapProduct));
      setTotalCount(total);
    } catch (err) {
      const cancelled = err.code === "ERR_CANCELED" || err.name === "CanceledError";
      if (!cancelled) {
        console.error("fetchProducts failed:", err);
        setError("Couldn't load products. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, debouncedSearch, category, brand, status, minPrice, maxPrice, stockFilter]);

  useEffect(() => {
    fetchProducts();
    return () => { if (abortRef.current) abortRef.current.abort(); };
  }, [fetchProducts]);

  const resetFilters = () => {
    setPage(1); setSearch(""); setCategory(""); setBrand("");
    setStatus(""); setMinPrice(""); setMaxPrice(""); setStockFilter("");
  };
  const activeFilterCount = [category, brand, status, minPrice, maxPrice, stockFilter].filter(Boolean).length;

  // ---------- actions ----------
  const apiMessage = (err, fallback) => err.response?.data?.Message ?? err.response?.data?.message ?? fallback;

  const handleDelete = async (product) => {
    setDeleting(true);
    try {
      const deleted = await api.delete(`${API_BASE}/Delete/${product.id}`);
      if (deleted?.data?.Success === false || deleted?.data?.success === false) {
        throw new Error(deleted?.data?.Message ?? deleted?.data?.message ?? "Couldn't delete the product.");
      }
      notify("Product deleted.");
      setDeleteTarget(null);
      if (products.length === 1 && page > 1) setPage((p) => p - 1);   // last row on the page -> go back one page
      else await fetchProducts();
    } catch (err) {
      console.error("handleDelete failed:", err);
      notify(err.message && !err.response ? err.message : apiMessage(err, "Couldn't delete the product."), "error");
    } finally {
      setDeleting(false);
    }
  };

  const runAction = async (product, request, okMessage, failMessage) => {
    setBusyId(product.id);
    try {
      const result = await request();
      if (result?.data?.Success === false || result?.data?.success === false) {
        throw new Error(result?.data?.Message ?? result?.data?.message ?? failMessage);
      }
      notify(okMessage);
      await fetchProducts();
    } catch (err) {
      console.error(failMessage, err);
      notify(err.message && !err.response ? err.message : apiMessage(err, failMessage), "error");
    } finally {
      setBusyId(null);
    }
  };

  const handlePushToAmazon = (p) =>
    runAction(p, () => api.post(`${API_BASE}/PushToAmazon/${p.id}`), `${p.productName} pushed to Amazon.`, "Couldn't push this product to Amazon.");
  const handleApprove = (p) =>
    runAction(p, () => api.post(`${API_BASE}/Approve/${p.id}`), `${p.productName} approved.`, "Couldn't approve this product.");
  const handleReject = (p) => {
    const reason = window.prompt(`Reason for rejecting "${p.productName}"?`, "");
    if (reason === null) return;
    runAction(p, () => api.post(`${API_BASE}/Reject/${p.id}`, { Reason: reason }), `${p.productName} rejected.`, "Couldn't reject this product.");
  };

  // ---------- render ----------
  return (
    <div style={{ padding: "32px" }}>
      <style>{`
        .spin { animation: pm-spin 0.9s linear infinite; }
        @keyframes pm-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        .pm-row:hover { background: var(--surface2); }
        .pm-icon-btn:hover:not(:disabled) { border-color: var(--accent); color: var(--accent); }
        .pm-icon-btn:disabled { cursor: not-allowed; }
        @media (prefers-reduced-motion: reduce) { .spin { animation: none; } }
      `}</style>

      {/* HEADER */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 28, flexWrap: "wrap", gap: 16 }}>
        <div>
          <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: 32, fontWeight: 700, margin: "0 0 6px" }}>Manage products</h1>
          <p style={{ color: "var(--text2)", fontSize: 15, margin: 0 }}>
            {totalCount.toLocaleString()} product{totalCount === 1 ? "" : "s"} in your catalog.
          </p>
        </div>
        <button type="button" onClick={() => (onAdd ? onAdd() : navigate("/ProductManagement/add"))} style={primaryButtonStyle}>
          <FaPlus /> Add Product
        </button>
      </div>

      {categoryLoadError && (
        <div role="alert" style={{ padding: 12, marginBottom: 16, color: "#b91c1c", background: "#fee2e2", borderRadius: 8 }}>
          {categoryLoadError}
        </div>
      )}

      {/* FILTER BAR */}
      <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius)", padding: 20, marginBottom: 20 }}>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          <div style={{ position: "relative", flex: "1 1 260px" }}>
            <FaSearch style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "var(--text2)", fontSize: 13 }} />
            <input
              value={search}
              onChange={(e) => { setPage(1); setSearch(e.target.value); }}
              placeholder="Search by SKU, product code or name..."
              aria-label="Search products"
              style={{ ...inputStyle, paddingLeft: 34 }}
            />
          </div>

          <button
            type="button"
            onClick={() => setShowFilters((s) => !s)}
            style={{
              ...secondaryButtonStyle, display: "flex", alignItems: "center", gap: 8,
              background: showFilters ? "var(--accent)" : "var(--surface2)",
              color: showFilters ? "#fff" : "var(--text)",
              borderColor: showFilters ? "var(--accent)" : "var(--border)",
            }}
          >
            <FaFilter /> Filters
            {activeFilterCount > 0 && (
              <span style={{ background: "#fff", color: "var(--accent)", borderRadius: 999, fontSize: 11, fontWeight: 700, padding: "1px 7px" }}>
                {activeFilterCount}
              </span>
            )}
          </button>

          {(activeFilterCount > 0 || search) && (
            <button type="button" onClick={resetFilters} style={secondaryButtonStyle}>Clear all</button>
          )}
        </div>

        {showFilters && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 14, marginTop: 18, paddingTop: 18, borderTop: "1px solid var(--border)" }}>
            <div>
              <label style={filterLabelStyle}>Category</label>
              <select value={category} onChange={(e) => { setPage(1); setCategory(e.target.value); }} style={inputStyle}>
                <option value="">All categories</option>
                {categories.map((item) => {
                  const name = item.CategoryName ?? item.categoryName ?? item.Name ?? item.name ?? "";
                  return <option key={item.Id ?? item.id ?? name} value={name}>{name}</option>;
                })}
              </select>
            </div>
            <div>
              <label style={filterLabelStyle}>Brand</label>
              <select value={brand} onChange={(e) => { setPage(1); setBrand(e.target.value); }} style={inputStyle}>
                <option value="">All brands</option>
                {BRAND_OPTIONS.map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
            </div>
            <div>
              <label style={filterLabelStyle}>Status</label>
              <select value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }} style={inputStyle}>
                <option value="">All statuses</option>
                {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label style={filterLabelStyle}>Stock</label>
              <select value={stockFilter} onChange={(e) => { setPage(1); setStockFilter(e.target.value); }} style={inputStyle}>
                <option value="">Any</option>
                <option value="in">In stock</option>
                <option value="out">Out of stock</option>
              </select>
            </div>
            <div>
              <label style={filterLabelStyle}>Min price</label>
              <input type="number" value={minPrice} onChange={(e) => { setPage(1); setMinPrice(e.target.value); }} placeholder="0" style={inputStyle} />
            </div>
            <div>
              <label style={filterLabelStyle}>Max price</label>
              <input type="number" value={maxPrice} onChange={(e) => { setPage(1); setMaxPrice(e.target.value); }} placeholder="Any" style={inputStyle} />
            </div>
          </div>
        )}
      </div>

      {/* TABLE */}
      <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius)", overflow: "hidden" }}>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
            <thead>
              <tr style={{ borderBottom: "1px solid var(--border)" }}>
                {TABLE_HEADERS.map((h) => (
                  <th key={h} style={{
                    textAlign: h === "Actions" ? "right" : "left", padding: "14px 16px", color: "var(--text2)",
                    fontSize: 12, fontWeight: 600, whiteSpace: "nowrap",
                  }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={TABLE_HEADERS.length} style={{ padding: 40, textAlign: "center", color: "var(--text2)" }}>
                    <FaSpinner className="spin" style={{ marginRight: 8 }} /> Loading products...
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={TABLE_HEADERS.length} style={{ padding: 40, textAlign: "center", color: "#f87171" }}>{error}</td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={TABLE_HEADERS.length} style={{ padding: 48, textAlign: "center", color: "var(--text2)" }}>
                    <FaBoxOpen size={28} style={{ marginBottom: 10, opacity: 0.6 }} />
                    <div>{activeFilterCount > 0 || search ? "No products match these filters." : "No products yet. Click Add Product to create the first one."}</div>
                  </td>
                </tr>
              ) : (
                products.map((p) => {
                  const busy = busyId === p.id;
                  const approved = p.approvalStatus === "Approved";
                  const rejected = p.approvalStatus === "Rejected";
                  return (
                    <tr key={p.id} className="pm-row" style={{ borderBottom: "1px solid var(--border)" }}>
                      {/* product */}
                      <td style={{ padding: "14px 16px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                          <div style={{ width: 40, height: 40, borderRadius: 8, background: "var(--surface2)", overflow: "hidden", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                            {p.imageUrl ? (
                              <img src={p.imageUrl} alt={p.productName} style={{ width: "100%", height: "100%", objectFit: "cover" }} onError={(e) => (e.target.style.display = "none")} />
                            ) : (
                              <FaBoxOpen color="var(--text2)" />
                            )}
                          </div>
                          <div>
                            <div style={{ fontWeight: 600 }}>{p.productName || "Untitled"}</div>
                            <div style={{ fontSize: 12, color: "var(--text2)" }}>
                              {p.brand}
                              {p.variantType && p.variantType !== "None" ? ` · ${p.variantType === "ColourSize" ? "Colour + Size" : p.variantType}` : ""}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: "14px 16px", color: "var(--text2)" }}>
                        {p.sku}
                        {p.productCode && <div style={{ fontSize: 11 }}>{p.productCode}</div>}
                      </td>
                      <td style={{ padding: "14px 16px" }}>{p.category || "-"}</td>
                      <td style={{ padding: "14px 16px" }}>{p.trader || "-"}</td>
                      <td style={{ padding: "14px 16px", fontWeight: 600 }}>
                        {p.price > 0 ? <>{p.priceIsFrom && <span style={{ fontWeight: 400, fontSize: 12, color: "var(--text2)" }}>from </span>}{currency(p.price)}</> : "-"}
                      </td>
                      <td style={{ padding: "14px 16px", color: "var(--text2)" }}>{p.mrp > 0 ? currency(p.mrp) : "-"}</td>
                      <td style={{ padding: "14px 16px", color: "var(--text2)" }}>{p.gstRate !== "" && p.gstRate !== null ? `${p.gstRate}%` : "-"}</td>
                      <td style={{ padding: "14px 16px" }}>
                        <span style={{ color: p.stock === null ? "var(--text2)" : p.stock > 0 ? "var(--success)" : "#f87171" }}>
                          {p.stock === null ? "Not provided" : p.stock > 0 ? p.stock : "Out of stock"}
                        </span>
                      </td>
                      {/* status + approval */}
                      <td style={{ padding: "14px 16px" }}>
                        <span style={{
                          fontSize: 12, fontWeight: 600, padding: "4px 10px", borderRadius: 999,
                          background: p.status === "Active" ? "rgba(34,197,94,0.15)" : "rgba(148,163,184,0.15)",
                          color: p.status === "Active" ? "var(--success)" : "var(--text2)",
                        }}>{p.status || "Unknown"}</span>
                        <div style={{ marginTop: 6 }}>
                          <span
                            title={p.rejectionReason || undefined}
                            style={{
                              fontSize: 11, fontWeight: 600, padding: "3px 8px", borderRadius: 999,
                              background: approved ? "rgba(34,197,94,0.15)" : rejected ? "rgba(248,113,113,0.15)" : "rgba(234,179,8,0.15)",
                              color: approved ? "var(--success)" : rejected ? "#f87171" : "#eab308",
                            }}
                          >
                            {approved ? "Approved" : rejected ? "Rejected" : "Pending review"}
                          </span>
                        </div>
                      </td>
                      {/* actions */}
                      <td style={{ padding: "14px 16px" }}>
                        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                          {!approved && (
                            <button type="button" className="pm-icon-btn" title="Approve product" aria-label="Approve product"
                              onClick={() => handleApprove(p)} disabled={busy} style={{ ...iconButtonStyle, color: "var(--success)" }}>
                              {busy ? <FaSpinner className="spin" /> : <FaCheckCircle />}
                            </button>
                          )}
                          {!rejected && (
                            <button type="button" className="pm-icon-btn" title="Reject product" aria-label="Reject product"
                              onClick={() => handleReject(p)} disabled={busy} style={{ ...iconButtonStyle, color: "#f87171" }}>
                              <FaExclamationCircle />
                            </button>
                          )}
                          <button type="button" className="pm-icon-btn"
                            title={approved ? "Push to Amazon" : "Approve this product first"} aria-label="Push to Amazon"
                            onClick={() => handlePushToAmazon(p)} disabled={busy || !approved}
                            style={{ ...iconButtonStyle, color: "#ff9900", opacity: approved ? 1 : 0.4 }}>
                            {busy ? <FaSpinner className="spin" /> : <FaAmazon />}
                          </button>
                          <button type="button" className="pm-icon-btn"
                            title={onEdit ? "Edit" : "Editing is coming in the next step"} aria-label="Edit product"
                            onClick={() => onEdit?.(p)} disabled={!onEdit}
                            style={{ ...iconButtonStyle, opacity: onEdit ? 1 : 0.4 }}>
                            <FaEdit />
                          </button>
                          <button type="button" className="pm-icon-btn" title="Delete" aria-label="Delete product"
                            onClick={() => setDeleteTarget(p)} style={{ ...iconButtonStyle, color: "#f87171" }}>
                            <FaTrash />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINATION */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 20px", borderTop: "1px solid var(--border)", flexWrap: "wrap", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13, color: "var(--text2)" }}>
            <span>Rows per page</span>
            <select value={pageSize} onChange={(e) => { setPage(1); setPageSize(Number(e.target.value)); }} aria-label="Rows per page"
              style={{ ...inputStyle, padding: "6px 10px", width: "auto" }}>
              {PAGE_SIZE_OPTIONS.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            <span>
              {totalCount === 0 ? "0 results" : `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, totalCount)} of ${totalCount}`}
            </span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button type="button" aria-label="Previous page" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}
              style={{ ...iconButtonStyle, opacity: page <= 1 ? 0.4 : 1 }}><FaChevronLeft /></button>
            <span style={{ fontSize: 13, color: "var(--text2)", minWidth: 90, textAlign: "center" }}>Page {page} of {totalPages}</span>
            <button type="button" aria-label="Next page" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages}
              style={{ ...iconButtonStyle, opacity: page >= totalPages ? 0.4 : 1 }}><FaChevronRight /></button>
          </div>
        </div>
      </div>

      <DeleteConfirmModal product={deleteTarget} deleting={deleting} onCancel={() => setDeleteTarget(null)} onConfirm={handleDelete} />
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

export default ProductManage;