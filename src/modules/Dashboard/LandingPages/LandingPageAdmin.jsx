import { useCallback, useEffect, useMemo, useState } from "react";
import { FaCheckCircle, FaCopy, FaEye, FaPlus, FaSearch, FaTrash, FaUndo } from "react-icons/fa";
import { Link } from "react-router-dom";
import landingPageService from "../../../services/landingPageService";
import { digitalApi } from "../../../services/apiInstances";
import {
  THEME_PRESETS, TITLE_MAX, applyProduct, blankSlide, buildPayload, clip, defaultBadges, defaultFaqs,
  defaultPolicies, emptyForm, getValue, mapPageFromApi, mapProductForLanding, slugify, syncFromProduct,
} from "./landingPageModel";

// ---------------------------------------------------------------- styles
const inputStyle = {
  width: "100%", boxSizing: "border-box", padding: "10px 12px", color: "var(--text)", background: "var(--surface2)",
  border: "1px solid var(--border)", borderRadius: 8, font: "inherit",
};
const panelStyle = { padding: 20, background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12 };
const buttonStyle = {
  display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "10px 14px", color: "#fff",
  background: "var(--accent)", border: 0, borderRadius: 8, fontWeight: 600, cursor: "pointer",
};
const quietButton = { ...buttonStyle, background: "var(--surface2)", color: "var(--text)", border: "1px solid var(--border)" };
const dangerButton = { ...buttonStyle, background: "#dc2626", padding: "8px 11px" };
const hintStyle = { color: "var(--text2)", fontSize: 13 };
const MB = 1024 * 1024;

const apiError = (e, fallback) => e?.response?.data?.message || e?.message || fallback;

async function fetchProducts() {
  const res = await digitalApi.get("/Product/GetAllAdmin", { params: { page: 1, pageSize: 200 } });
  const payload = res.data?.Data ?? res.data?.data ?? res.data;
  const rows = payload?.items ?? payload?.Items ?? [];
  return (Array.isArray(rows) ? rows : []).map(mapProductForLanding).filter((p) => p.id);
}

// ---------------------------------------------------------------- small pieces
function Card({ n, title, hint, disabled, children }) {
  return (
    <section style={{ ...panelStyle, marginBottom: 16, opacity: disabled ? 0.5 : 1, pointerEvents: disabled ? "none" : "auto" }} aria-disabled={disabled}>
      <h3 style={{ margin: 0, fontSize: 17 }}>{n ? `${n}. ` : ""}{title}</h3>
      {hint ? <p style={{ ...hintStyle, margin: "4px 0 14px" }}>{hint}</p> : <div style={{ height: 14 }} />}
      {children}
    </section>
  );
}

function TitleInput({ value, onChange, required, placeholder }) {
  return (
    <>
      <input required={required} maxLength={TITLE_MAX} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} style={{ ...inputStyle, marginTop: 6 }} />
      <small style={{ display: "block", marginTop: 4, color: value.length >= TITLE_MAX - 10 ? "#b45309" : "var(--text2)" }}>
        {value.length} / {TITLE_MAX} characters
      </small>
    </>
  );
}

function ListEditor({ items, onChange, placeholder, addLabel, max }) {
  return (
    <div>
      {items.map((item, i) => (
        <div key={i} style={{ display: "flex", gap: 8, marginBottom: 8 }}>
          <input value={item} maxLength={200} placeholder={placeholder} onChange={(e) => onChange(items.map((x, n) => (n === i ? e.target.value : x)))} style={inputStyle} />
          <button type="button" aria-label={`Remove item ${i + 1}`} onClick={() => onChange(items.filter((_, n) => n !== i))} style={dangerButton}><FaTrash /></button>
        </div>
      ))}
      <button type="button" disabled={Boolean(max) && items.length >= max} onClick={() => onChange([...items, ""])} style={quietButton}><FaPlus />{addLabel}</button>
    </div>
  );
}

// Rows of { title, content, imageUrl? }. Used for features, specs, badges, policies and FAQ.
function PairEditor({ items, onChange, titleLabel, contentLabel, titleMax = 120, multiline, rows = 3, withImage, onUpload, uploadingKey, keyPrefix, addLabel, titleIsHeading }) {
  const update = (i, patch) => onChange(items.map((it, n) => (n === i ? { ...it, ...patch } : it)));
  return (
    <div>
      {items.map((item, i) => (
        <div key={i} style={{ padding: 12, marginBottom: 10, border: "1px solid var(--border)", borderRadius: 10, background: "var(--surface2)" }}>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(160px, 1fr) minmax(220px, 2fr) auto", gap: 10, alignItems: "start" }}>
            <label style={{ fontSize: 13 }}>{titleLabel}
              <input value={item.title} maxLength={titleIsHeading ? TITLE_MAX : titleMax} onChange={(e) => update(i, { title: e.target.value })} style={{ ...inputStyle, marginTop: 4 }} />
              {titleIsHeading && <small style={hintStyle}>{item.title.length} / {TITLE_MAX}</small>}
            </label>
            <label style={{ fontSize: 13 }}>{contentLabel}
              {multiline
                ? <textarea rows={rows} maxLength={2000} value={item.content} onChange={(e) => update(i, { content: e.target.value })} style={{ ...inputStyle, marginTop: 4, resize: "vertical" }} />
                : <input value={item.content} maxLength={300} onChange={(e) => update(i, { content: e.target.value })} style={{ ...inputStyle, marginTop: 4 }} />}
            </label>
            <button type="button" aria-label={`Remove row ${i + 1}`} onClick={() => onChange(items.filter((_, n) => n !== i))} style={{ ...dangerButton, marginTop: 22 }}><FaTrash /></button>
          </div>
          {withImage && (
            <div style={{ display: "flex", gap: 12, alignItems: "center", marginTop: 10, flexWrap: "wrap" }}>
              <label style={{ fontSize: 13 }}>Image (optional)
                <input type="file" accept="image/*" disabled={Boolean(uploadingKey)} style={{ ...inputStyle, marginTop: 4 }}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    const url = file ? await onUpload(file, `${keyPrefix}:${i}`) : null;
                    if (url) update(i, { imageUrl: url });
                  }} />
              </label>
              {uploadingKey === `${keyPrefix}:${i}` && <small role="status">Uploading…</small>}
              {item.imageUrl && (
                <span style={{ position: "relative" }}>
                  <img src={item.imageUrl} alt="" style={{ width: 64, height: 64, objectFit: "cover", borderRadius: 8 }} />
                  <button type="button" aria-label="Remove image" onClick={() => update(i, { imageUrl: "" })} style={{ ...dangerButton, position: "absolute", top: 2, right: 2, padding: 4 }}><FaTrash size={10} /></button>
                </span>
              )}
            </div>
          )}
        </div>
      ))}
      <button type="button" onClick={() => onChange([...items, { title: "", content: "", ...(withImage ? { imageUrl: "" } : {}) }])} style={quietButton}><FaPlus />{addLabel}</button>
    </div>
  );
}

// ---------------------------------------------------------------- page
function LandingPageAdmin() {
  const [pages, setPages] = useState([]);
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [pageRows, productRows] = await Promise.all([landingPageService.getAll(), fetchProducts()]);
      setPages(pageRows);
      setProducts(productRows);
      setError("");
    } catch (e) {
      console.error("Failed to load landing pages:", e);
      setError(apiError(e, "Unable to load landing pages. Check the API and try again."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void Promise.resolve().then(loadData); }, [loadData]);

  const selected = useMemo(() => products.find((p) => p.id === String(form.productId)) ?? null, [products, form.productId]);
  const chosen = Boolean(form.productId);

  const visibleProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = q ? products.filter((p) => `${p.name} ${p.sku} ${p.brand}`.toLowerCase().includes(q)) : products;
    return rows.slice(0, 12);
  }, [products, search]);

  // ---- form helpers ----
  const patch = (changes) => setForm((f) => ({ ...f, ...changes }));
  const updateSlide = (i, changes) => setForm((f) => ({ ...f, slides: f.slides.map((s, n) => (n === i ? { ...s, ...changes } : s)) }));
  const setTitle = (value) => setForm((f) => {
    const next = { ...f, title: value };
    if (!f.slug || f.slug === slugify(f.title)) next.slug = slugify(value);
    return next;
  });
  const startNew = () => { setForm(emptyForm()); setError(""); setNotice(""); setSearch(""); };

  const chooseProduct = (p) => {
    if (form.productId && form.productId !== p.id) {
      if (!window.confirm("Replace the hero, highlights, photos, video and details with this product's information?")) return;
      setForm((f) => applyProduct(f, p, true));
    } else {
      setForm((f) => applyProduct(f, p, false));
    }
    setNotice(`${clip(p.name, 60)} selected. Review each section below.`);
    setError("");
  };

  // ---- uploads (landingPageService.uploadMedia returns the file URL) ----
  const uploadImage = async (file, key) => {
    if (!file.type.startsWith("image/")) { setError("Choose an image file."); return null; }
    if (file.size > 5 * MB) { setError("Images must be 5 MB or smaller."); return null; }
    setError(""); setUploading(key);
    try { return await landingPageService.uploadMedia(file); }
    catch (e) { setError(apiError(e, "Unable to upload the image.")); return null; }
    finally { setUploading(""); }
  };

  const uploadVideo = async (file) => {
    if (!file.type.startsWith("video/")) return setError("Choose a video file.");
    if (file.size > 5 * MB) return setError("This upload accepts videos up to 5 MB. Use the product's own video, or compress this one.");
    setError(""); setUploading("video");
    try { patch({ videoUrl: await landingPageService.uploadMedia(file) }); }
    catch (e) { setError(apiError(e, "Unable to upload the video.")); }
    finally { setUploading(""); }
  };

  const uploadGallery = async (files) => {
    for (const file of files) {
      const url = await uploadImage(file, "gallery");
      if (url) setForm((f) => ({ ...f, gallery: [...f.gallery, url] }));
    }
  };

  const toggleGallery = (url) =>
    setForm((f) => ({ ...f, gallery: f.gallery.includes(url) ? f.gallery.filter((u) => u !== url) : [...f.gallery, url] }));

  const resetList = (key, make, label) => {
    if (form[key].length && !window.confirm(`Replace your ${label} with the default template?`)) return;
    patch({ [key]: make() });
  };

  // candidates: the product's own photos, its variation photos, plus anything already added
  const galleryCandidates = useMemo(
    () => [...new Set([...(selected?.imageUrls ?? []), ...(selected?.variantImages ?? []), ...form.gallery])],
    [selected, form.gallery]
  );

  // ---- save / preview / delete ----
  const validate = () => {
    if (!form.productId) return "Choose a product first.";
    if (!form.title.trim()) return "Enter a page title.";
    if (form.title.length > TITLE_MAX || form.slides.some((s) => s.title.length > TITLE_MAX)) return "Titles must be under 100 characters.";
    if (!form.slug) return "Enter a share URL slug.";
    if (!form.slides.length || form.slides.some((s) => !s.title.trim() || !s.imageUrl.trim())) return "Every slide needs a title and an image.";
    return "";
  };

  const savePage = async (event) => {
    event.preventDefault();
    setNotice("");
    const problem = validate();
    if (problem) return setError(problem);
    setError(""); setSaving(true);
    try {
      const payload = buildPayload(selected ? syncFromProduct(form, selected) : form);
      const saved = form.id ? await landingPageService.update(form.id, payload) : await landingPageService.create(payload);
      const savedId = getValue(saved, "Id", "id", "LandingPageId", "landingPageId");
      if (savedId) patch({ id: savedId });
      setNotice(form.isPublished ? "Landing page published." : "Landing page saved as a draft.");
      await loadData();
    } catch (e) {
      console.error("Failed to save landing page:", e);
      setError(apiError(e, "Unable to save this landing page."));
    } finally {
      setSaving(false);
    }
  };

  const previewPage = () => {
    setError("");
    const payload = buildPayload(selected ? syncFromProduct(form, selected) : form);
    try {
      localStorage.setItem(`landing-page-preview:${payload.Slug}`, JSON.stringify(payload));
      window.open(`/p/${encodeURIComponent(payload.Slug)}?preview=1`, "_blank", "noopener,noreferrer");
    } catch (e) {
      console.error("Unable to create landing-page preview:", e);
      setError("Unable to open the preview. Check browser storage permissions and try again.");
    }
  };

  const deletePage = async (page) => {
    const title = getValue(page, "Title", "title");
    if (!window.confirm(`Delete landing page "${title}"?`)) return;
    try {
      const id = getValue(page, "Id", "id", "LandingPageId", "landingPageId");
      await landingPageService.delete(id);
      if (String(form.id) === String(id)) setForm(emptyForm());
      setNotice("Landing page deleted.");
      await loadData();
    } catch (e) {
      setError(apiError(e, "Unable to delete this landing page."));
    }
  };

  const sharePage = async (slug) => {
    const url = `${window.location.origin}/p/${slug}`;
    try { await navigator.clipboard.writeText(url); setNotice("Public link copied to clipboard."); }
    catch { setError(`Copy this public link: ${url}`); }
  };

  const productCardStyle = (on) => ({
    display: "flex", gap: 10, alignItems: "center", textAlign: "left", padding: 10, borderRadius: 10, cursor: "pointer",
    border: `2px solid ${on ? "var(--accent)" : "var(--border)"}`, background: "var(--surface2)", color: "var(--text)", font: "inherit",
  });

  return (
    <main style={{ padding: 32, maxWidth: 1400, margin: "0 auto" }}>
      <header style={{ marginBottom: 24 }}>
        <p style={{ color: "var(--accent)", textTransform: "uppercase", letterSpacing: 1, fontSize: 12, fontWeight: 700, margin: "0 0 8px" }}>Campaign studio</p>
        <h1 style={{ margin: 0, fontSize: 28 }}>Landing pages</h1>
        <p style={{ ...hintStyle, marginBottom: 0 }}>Pick a product, and the page is built from it: photos, colours and sizes, highlights, details, policies and FAQ.</p>
      </header>

      {error && <div role="alert" style={{ padding: 12, marginBottom: 16, color: "#b91c1c", background: "#fee2e2", borderRadius: 8, overflowWrap: "anywhere" }}>{error}</div>}
      {notice && <div role="status" style={{ padding: 12, marginBottom: 16, color: "#166534", background: "#dcfce7", borderRadius: 8 }}>{notice}</div>}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 340px), 1fr))", gap: 20, alignItems: "start" }}>
        {/* ---------------- your pages ---------------- */}
        <section style={{ ...panelStyle, padding: 0, overflow: "hidden", maxWidth: 460 }}>
          <div style={{ padding: 18, borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center" }}>
            <h2 style={{ margin: 0, fontSize: 18 }}>Your pages</h2>
            <button type="button" onClick={startNew} style={buttonStyle}><FaPlus />New page</button>
          </div>
          {loading ? <p style={{ padding: 18, ...hintStyle }}>Loading pages...</p> : pages.length === 0 ? <p style={{ padding: 18, ...hintStyle }}>No landing pages yet.</p> : pages.map((page) => {
            const slug = getValue(page, "Slug", "slug");
            const published = Boolean(getValue(page, "IsPublished", "isPublished"));
            const id = getValue(page, "Id", "id", "LandingPageId", "landingPageId");
            return (
              <article key={id} style={{ padding: 16, borderBottom: "1px solid var(--border)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", gap: 10 }}>
                  <div style={{ minWidth: 0 }}>
                    <h3 style={{ margin: "0 0 4px", fontSize: 16 }}>{getValue(page, "Title", "title")}</h3>
                    <p style={{ ...hintStyle, fontSize: 12, margin: 0, overflowWrap: "anywhere" }}>/p/{slug}</p>
                    <span style={{ color: published ? "var(--success)" : "var(--text2)", fontSize: 12 }}>{published ? "Published" : "Draft"}</span>
                  </div>
                  <button type="button" aria-label={`Delete ${getValue(page, "Title", "title")}`} onClick={() => deletePage(page)} style={dangerButton}><FaTrash /></button>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
                  <button type="button" onClick={() => { setForm(mapPageFromApi(page)); setError(""); setNotice(""); window.scrollTo({ top: 0, behavior: "smooth" }); }} style={{ ...quietButton, padding: "7px 10px" }}>Edit</button>
                  {published && <Link to={`/p/${slug}`} target="_blank" rel="noreferrer" style={{ ...quietButton, padding: "7px 10px", textDecoration: "none" }}><FaEye />View</Link>}
                  {published && <button type="button" onClick={() => sharePage(slug)} style={{ ...quietButton, padding: "7px 10px" }}><FaCopy />Share</button>}
                </div>
              </article>
            );
          })}
        </section>

        {/* ---------------- builder ---------------- */}
        <form onSubmit={savePage} style={{ minWidth: 0 }}>
          <h2 style={{ marginTop: 0, fontSize: 20 }}>{form.id ? "Edit landing page" : "Create landing page"}</h2>

          {/* 1 product */}
          <Card n={1} title="Choose the product" hint="Everything below is filled from this product. You can edit all of it.">
            <div style={{ position: "relative", marginBottom: 12 }}>
              <FaSearch aria-hidden="true" style={{ position: "absolute", left: 12, top: 13, color: "var(--text2)" }} />
              <input aria-label="Search products" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, SKU or brand" style={{ ...inputStyle, paddingLeft: 34 }} />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: 10 }}>
              {visibleProducts.map((p) => {
                const on = p.id === String(form.productId);
                return (
                  <button key={p.id} type="button" onClick={() => chooseProduct(p)} style={productCardStyle(on)} aria-pressed={on}>
                    {p.imageUrls[0] ? <img src={p.imageUrls[0]} alt="" style={{ width: 48, height: 48, objectFit: "cover", borderRadius: 8, flex: "none" }} /> : <span style={{ width: 48, height: 48, borderRadius: 8, background: "var(--surface)", flex: "none" }} />}
                    <span style={{ minWidth: 0 }}>
                      <b style={{ display: "block", fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</b>
                      <small style={hintStyle}>{p.sku}{p.approvalStatus !== "Approved" ? " · not approved" : ""}</small>
                    </span>
                    {on && <FaCheckCircle color="var(--accent)" aria-label="Selected" style={{ marginLeft: "auto", flex: "none" }} />}
                  </button>
                );
              })}
              {!loading && visibleProducts.length === 0 && <p style={hintStyle}>No products match.</p>}
            </div>
            {chosen && !selected && <p style={{ ...hintStyle, marginTop: 10 }}>This page uses a product that is not in the first 200 products. It will keep working; search above to switch.</p>}
          </Card>

          {!chosen && <p style={{ ...hintStyle, margin: "0 0 16px" }}>Choose a product to continue.</p>}

          {/* 2 basics */}
          <Card n={2} title="Page basics" disabled={!chosen}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 14 }}>
              <label>Page title (browser tab and search)
                <TitleInput required value={form.title} onChange={setTitle} />
              </label>
              <label>Share URL slug
                <input required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" value={form.slug} onChange={(e) => patch({ slug: slugify(e.target.value) })} style={{ ...inputStyle, marginTop: 6 }} />
                <small style={{ display: "block", marginTop: 4, ...hintStyle }}>{window.location.origin}/p/{form.slug || "your-page"}</small>
              </label>
            </div>
            <label style={{ display: "block", marginTop: 14 }}>Page description (search results, up to 160 characters shown)
              <textarea rows={2} maxLength={1000} value={form.description} onChange={(e) => patch({ description: e.target.value })} style={{ ...inputStyle, marginTop: 6, resize: "vertical" }} />
            </label>
          </Card>

          {/* 3 look */}
          <Card n={3} title="Look and feel" disabled={!chosen}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
              {THEME_PRESETS.map((t) => (
                <button key={t.name} type="button" onClick={() => patch({ backgroundColor: t.backgroundColor, textColor: t.textColor, buttonColor: t.buttonColor })} style={{ ...quietButton, gap: 8 }}>
                  <span aria-hidden="true" style={{ width: 18, height: 18, borderRadius: "50%", background: t.backgroundColor, border: `3px solid ${t.buttonColor}` }} />{t.name}
                </button>
              ))}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 14 }}>
              {[["Background", "backgroundColor"], ["Text", "textColor"], ["Button", "buttonColor"]].map(([label, key]) => (
                <label key={key}>{label} colour
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 6 }}>
                    <input aria-label={`${label} colour`} type="color" value={form[key]} onChange={(e) => patch({ [key]: e.target.value })} style={{ width: 48, height: 40, border: 0, background: "transparent", cursor: "pointer" }} />
                    <input value={form[key]} onChange={(e) => patch({ [key]: e.target.value })} style={inputStyle} />
                  </div>
                </label>
              ))}
            </div>
          </Card>

          {/* 4 slides */}
          <Card n={4} title="Main section and story slides" hint="Slide 1 is the main buy section at the top. Extra slides become story sections further down." disabled={!chosen}>
            {form.slides.map((slide, i) => (
              <div key={i} style={{ padding: 14, marginBottom: 12, border: "1px solid var(--border)", borderRadius: 10, background: "var(--surface2)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                  <h4 style={{ margin: 0 }}>{i === 0 ? "Slide 1: main buy section" : `Slide ${i + 1}: story section`}</h4>
                  {i > 0 && <button type="button" aria-label={`Remove slide ${i + 1}`} onClick={() => setForm((f) => ({ ...f, slides: f.slides.filter((_, n) => n !== i) }))} style={dangerButton}><FaTrash /></button>}
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
                  <label>Small label above the title
                    <input maxLength={40} value={slide.eyebrow} onChange={(e) => updateSlide(i, { eyebrow: e.target.value })} style={{ ...inputStyle, marginTop: 6 }} />
                  </label>
                  <label>Title
                    <TitleInput required value={slide.title} onChange={(v) => updateSlide(i, { title: v })} />
                  </label>
                  <label>Button text
                    <input maxLength={40} value={slide.buttonLabel} onChange={(e) => updateSlide(i, { buttonLabel: e.target.value })} style={{ ...inputStyle, marginTop: 6 }} />
                  </label>
                  <label>{i === 0 ? "Replace main image" : "Image"}
                    <input type="file" accept="image/*" disabled={Boolean(uploading)} style={{ ...inputStyle, marginTop: 6 }}
                      onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; const url = f ? await uploadImage(f, `slide:${i}`) : null; if (url) updateSlide(i, { imageUrl: url }); }} />
                    {uploading === `slide:${i}` && <small role="status">Uploading…</small>}
                  </label>
                </div>
                <label style={{ display: "block", marginTop: 12 }}>Short description
                  <textarea rows={2} maxLength={1500} value={slide.description} onChange={(e) => updateSlide(i, { description: e.target.value })} style={{ ...inputStyle, marginTop: 6, resize: "vertical" }} />
                </label>
                {slide.imageUrl && <img src={slide.imageUrl} alt={slide.imageAlt} style={{ display: "block", maxHeight: 150, maxWidth: "100%", objectFit: "contain", marginTop: 12, borderRadius: 8 }} />}
                <details style={{ marginTop: 10 }}>
                  <summary style={{ cursor: "pointer", ...hintStyle }}>Image options</summary>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12, marginTop: 10 }}>
                    <label>Alt text<input maxLength={250} value={slide.imageAlt} onChange={(e) => updateSlide(i, { imageAlt: e.target.value })} style={{ ...inputStyle, marginTop: 6 }} /></label>
                    <label>Height (px)<input type="number" min={240} max={1400} step={10} value={slide.imageHeight} onChange={(e) => updateSlide(i, { imageHeight: e.target.value })} style={{ ...inputStyle, marginTop: 6 }} /></label>
                    <label>Fit
                      <select value={slide.imageFit} onChange={(e) => updateSlide(i, { imageFit: e.target.value })} style={{ ...inputStyle, marginTop: 6 }}>
                        <option value="cover">Fill the area</option><option value="contain">Show the whole image</option>
                      </select>
                    </label>
                  </div>
                </details>
              </div>
            ))}
            <button type="button" onClick={() => setForm((f) => ({ ...f, slides: [...f.slides, blankSlide()] }))} style={quietButton}><FaPlus />Add story slide</button>
          </Card>

          {/* 5 highlights and description */}
          <Card n={5} title="Description and highlights" disabled={!chosen}>
            <label style={{ display: "block" }}>Intro statement (shown large under the buy section)
              <textarea rows={3} maxLength={5000} value={form.detailDescription} onChange={(e) => patch({ detailDescription: e.target.value })} style={{ ...inputStyle, marginTop: 6, resize: "vertical" }} />
            </label>
            <p style={{ margin: "16px 0 8px", fontWeight: 600 }}>Highlights</p>
            <ListEditor items={form.highlights} onChange={(highlights) => patch({ highlights })} placeholder="One key benefit" addLabel="Add highlight" />
          </Card>

          {/* 6 media */}
          <Card n={6} title="Photos and video" hint="Click a photo to add or remove it from the gallery. Colour and size photos also appear when a shopper picks that option." disabled={!chosen}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
              {galleryCandidates.map((url) => {
                const on = form.gallery.includes(url);
                return (
                  <button key={url} type="button" aria-pressed={on} aria-label={on ? "Remove from gallery" : "Add to gallery"} onClick={() => toggleGallery(url)}
                    style={{ position: "relative", padding: 0, border: `3px solid ${on ? "var(--accent)" : "transparent"}`, borderRadius: 12, overflow: "hidden", cursor: "pointer", opacity: on ? 1 : 0.55, background: "none" }}>
                    <img src={url} alt="" style={{ display: "block", width: 84, height: 84, objectFit: "cover" }} />
                    {on && <FaCheckCircle color="var(--accent)" style={{ position: "absolute", top: 4, right: 4, background: "#fff", borderRadius: "50%" }} />}
                  </button>
                );
              })}
            </div>
            <label style={{ display: "block", marginTop: 14 }}>Upload more photos
              <input type="file" accept="image/*" multiple disabled={Boolean(uploading)} style={{ ...inputStyle, marginTop: 6 }}
                onChange={(e) => { const files = Array.from(e.target.files || []); e.target.value = ""; void uploadGallery(files); }} />
            </label>
            {uploading === "gallery" && <p role="status" style={hintStyle}>Uploading photos…</p>}

            <p style={{ margin: "20px 0 8px", fontWeight: 600 }}>Video</p>
            {form.videoUrl && <video src={form.videoUrl} controls preload="metadata" style={{ display: "block", maxWidth: 320, borderRadius: 10, background: "#000", marginBottom: 8 }} />}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              {selected?.videoUrl && selected.videoUrl !== form.videoUrl && <button type="button" onClick={() => patch({ videoUrl: selected.videoUrl })} style={quietButton}>Use the product video</button>}
              {form.videoUrl && <button type="button" onClick={() => patch({ videoUrl: "" })} style={quietButton}>Remove video</button>}
              <label style={{ fontSize: 13 }}>Upload a video (up to 5 MB)
                <input type="file" accept="video/*" disabled={Boolean(uploading)} style={{ ...inputStyle, marginTop: 4 }} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void uploadVideo(f); }} />
              </label>
              {uploading === "video" && <small role="status">Uploading video…</small>}
            </div>
          </Card>

          {/* 7 feature stories */}
          <Card n={7} title="Feature stories (optional)" hint="Each one becomes its own section with a heading, a paragraph and an optional image." disabled={!chosen}>
            <PairEditor items={form.features} onChange={(features) => patch({ features })} titleLabel="Heading" contentLabel="Paragraph" titleIsHeading multiline rows={3}
              withImage onUpload={uploadImage} uploadingKey={uploading} keyPrefix="feature" addLabel="Add feature story" />
          </Card>

          {/* 8 specs */}
          <Card n={8} title="Product details" hint="Filled from the product, including manufacturer and packer details. Edit freely." disabled={!chosen}>
            <PairEditor items={form.specs} onChange={(specs) => patch({ specs })} titleLabel="Label" contentLabel="Value" addLabel="Add detail" />
            {selected && <button type="button" onClick={() => patch({ specs: selected.specs })} style={{ ...quietButton, marginTop: 10 }}><FaUndo />Refill from product</button>}
          </Card>

          {/* 9 badges */}
          <Card n={9} title="Trust points" hint="Short promises shown next to the Buy button and in the 'every order' banner. Only keep what is true for your store." disabled={!chosen}>
            <PairEditor items={form.badges} onChange={(badges) => patch({ badges })} titleLabel="Title" contentLabel="One line" addLabel="Add trust point" />
            <button type="button" onClick={() => resetList("badges", defaultBadges, "trust points")} style={{ ...quietButton, marginTop: 10 }}><FaUndo />Use the default template</button>
          </Card>

          {/* 10 policies */}
          <Card n={10} title="Policies" hint="Starter text only. Check it against your real return, warranty and shipping terms before publishing." disabled={!chosen}>
            <PairEditor items={form.policies} onChange={(policies) => patch({ policies })} titleLabel="Policy" contentLabel="Text" multiline rows={4} addLabel="Add policy" />
            <button type="button" onClick={() => resetList("policies", defaultPolicies, "policies")} style={{ ...quietButton, marginTop: 10 }}><FaUndo />Use the default template</button>
          </Card>

          {/* 11 faq */}
          <Card n={11} title="Frequently asked questions" disabled={!chosen}>
            <PairEditor items={form.faqs} onChange={(faqs) => patch({ faqs })} titleLabel="Question" contentLabel="Answer" titleMax={200} multiline rows={3} addLabel="Add question" />
            <button type="button" onClick={() => resetList("faqs", defaultFaqs, "questions")} style={{ ...quietButton, marginTop: 10 }}><FaUndo />Use the default template</button>
          </Card>

          {/* actions */}
          <div style={{ ...panelStyle, position: "sticky", bottom: 12, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", zIndex: 5 }}>
            <label style={{ display: "flex", alignItems: "center", gap: 8, marginRight: "auto" }}>
              <input type="checkbox" checked={form.isPublished} onChange={(e) => patch({ isPublished: e.target.checked })} />
              Publish and make the link public
            </label>
            <button type="button" onClick={startNew} style={quietButton}>Clear</button>
            <button type="button" onClick={previewPage} disabled={!form.slug || !chosen || Boolean(uploading)} style={quietButton}><FaEye />Preview</button>
            <button type="submit" disabled={saving || loading || !chosen} style={buttonStyle}>{saving ? "Saving..." : form.isPublished ? "Save and publish" : "Save draft"}</button>
          </div>
        </form>
      </div>
    </main>
  );
}

export default LandingPageAdmin;