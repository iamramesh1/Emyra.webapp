import { useCallback, useEffect, useMemo, useState } from "react";
import { FaImage, FaPlus, FaSave, FaTrash } from "react-icons/fa";
import homePageService from "../../../services/homePageService";
import { digitalApi } from "../../../services/apiInstances";

const inputStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "10px 12px",
  color: "var(--text)",
  background: "var(--surface2)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  font: "inherit",
};

const panelStyle = {
  padding: 20,
  background: "var(--surface)",
  border: "1px solid var(--border)",
  borderRadius: 12,
};

const buttonStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 8,
  padding: "10px 14px",
  color: "#fff",
  background: "var(--accent)",
  border: 0,
  borderRadius: 8,
  fontWeight: 600,
  cursor: "pointer",
};

const getValue = (source, ...keys) =>
  keys.reduce((value, key) => (value !== undefined ? value : source?.[key]), undefined);

const emptySlide = (sortOrder = 1) => ({
  id: null,
  productId: "",
  sortOrder,
  isActive: true,
  title: "",
  description: "",
  eyebrow: "",
  imageUrl: "",
});

const emptyOffer = () => ({
  id: null,
  productId: "",
  isActive: true,
  title: "",
  description: "",
  badgeText: "",
  imageUrl: "",
  startsAt: "",
  endsAt: "",
});

function normalizeSlide(slide, index) {
  return {
    id: getValue(slide, "id", "Id") ?? null,
    productId: String(getValue(slide, "productId", "ProductId") ?? ""),
    sortOrder: getValue(slide, "sortOrder", "SortOrder") ?? index + 1,
    isActive: getValue(slide, "isActive", "IsActive") !== false,
    title: getValue(slide, "title", "Title") ?? "",
    description: getValue(slide, "description", "Description", "subTitle", "SubTitle") ?? "",
    eyebrow: getValue(slide, "eyebrow", "Eyebrow", "label", "Label") ?? "",
    imageUrl: getValue(slide, "imageUrl", "ImageUrl", "desktopImageUrl", "DesktopImageUrl") ?? "",
  };
}

function normalizeOffer(offer) {
  if (!offer) return emptyOffer();
  return {
    id: getValue(offer, "id", "Id") ?? null,
    productId: String(getValue(offer, "productId", "ProductId") ?? ""),
    isActive: getValue(offer, "isActive", "IsActive") !== false,
    title: getValue(offer, "title", "Title") ?? "",
    description: getValue(offer, "description", "Description") ?? "",
    badgeText: getValue(offer, "badgeText", "BadgeText") ?? "",
    imageUrl: getValue(offer, "imageUrl", "ImageUrl") ?? "",
    startsAt: String(getValue(offer, "startsAt", "StartsAt") ?? "").slice(0, 16),
    endsAt: String(getValue(offer, "endsAt", "EndsAt") ?? "").slice(0, 16),
  };
}

async function fetchProducts() {
  const response = await digitalApi.get("/Product/GetAllAdmin", { params: { page: 1, pageSize: 200 } });
  const payload = getValue(response, "data", "Data") ?? response;
  const rows = getValue(payload, "items", "Items") ?? [];
  return (Array.isArray(rows) ? rows : []).map((product) => ({
    id: String(getValue(product, "id", "Id", "productId", "ProductId") ?? ""),
    name: getValue(product, "productName", "ProductName", "name", "Name") ?? "Unnamed product",
  })).filter((product) => product.id);
}

export default function HomePageAdmin() {
  const [products, setProducts] = useState([]);
  const [slides, setSlides] = useState([emptySlide(1)]);
  const [offer, setOffer] = useState(emptyOffer());
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [productRows, configuration] = await Promise.all([fetchProducts(), homePageService.getAllAdmin()]);
      setProducts(productRows);

      let payload = configuration;
      for (let depth = 0; depth < 4; depth += 1) {
        const nested = getValue(payload, "data", "Data");
        if (nested === undefined || nested === payload) break;
        payload = nested;
      }

      const configuredSlides = getValue(payload, "heroSlides", "HeroSlides", "slides", "Slides");
      const normalizedSlides = (Array.isArray(configuredSlides) ? configuredSlides : [])
        .sort((a, b) => (getValue(a, "sortOrder", "SortOrder") ?? 0) - (getValue(b, "sortOrder", "SortOrder") ?? 0))
        .slice(0, 3)
        .map(normalizeSlide);
      setSlides(normalizedSlides.length ? normalizedSlides : [emptySlide(1)]);

      const configuredOffer = getValue(payload, "activeOffer", "ActiveOffer", "offer", "Offer");
      setOffer(normalizeOffer(configuredOffer));
    } catch (loadError) {
      setError(loadError?.response?.data?.message || loadError?.message || "Unable to load homepage campaigns.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(loadData);
  }, [loadData]);

  const visibleProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (query ? products.filter((product) => product.name.toLowerCase().includes(query)) : products).slice(0, 20);
  }, [products, search]);

  const updateSlide = (index, patch) => {
    setSlides((current) => current.map((slide, slideIndex) => slideIndex === index ? { ...slide, ...patch } : slide));
  };

  const addSlide = () => {
    setSlides((current) => current.length < 3 ? [...current, emptySlide(current.length + 1)] : current);
  };

  const removeSlide = (index) => {
    setSlides((current) => current
      .filter((_, slideIndex) => slideIndex !== index)
      .map((slide, slideIndex) => ({ ...slide, sortOrder: slideIndex + 1 })));
  };

  const uploadImage = async (file, key) => {
    if (!file.type.startsWith("image/")) {
      setError("Choose an image file.");
      return null;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Images must be 5 MB or smaller.");
      return null;
    }
    setError("");
    setUploading(key);
    try {
      return await homePageService.uploadMedia(file);
    } catch (uploadError) {
      setError(uploadError?.response?.data?.message || uploadError?.message || "Unable to upload the image.");
      return null;
    } finally {
      setUploading("");
    }
  };

  const save = async (event) => {
    event.preventDefault();
    setError("");
    setNotice("");

    if (slides.some((slide) => !slide.productId)) return setError("Choose a product for every hero slide.");
    if (!slides.length) return setError("Add at least one hero slide.");
    if (offer.isActive && !offer.productId) return setError("Choose a product for the active offer.");

    setSaving(true);
    try {
      await homePageService.configure({
        heroSlides: slides.map((slide) => ({
          id: slide.id,
          productId: (slide.productId),
          sortOrder: slide.sortOrder,
          isActive: slide.isActive,
          title: slide.title.trim(),
          description: slide.description.trim(),
          eyebrow: slide.eyebrow.trim(),
          imageUrl: slide.imageUrl.trim() || null,
        })),
        activeOffer: offer.isActive || offer.productId ? {
          id: offer.id,
          productId: offer.productId ? (offer.productId) : null,
          isActive: offer.isActive,
          title: offer.title.trim(),
          description: offer.description.trim(),
          badgeText: offer.badgeText.trim(),
          imageUrl: offer.imageUrl.trim() || null,
          startsAt: offer.startsAt ? new Date(offer.startsAt).toISOString() : null,
          endsAt: offer.endsAt ? new Date(offer.endsAt).toISOString() : null,
        } : null,
      });
      setNotice("Homepage campaigns saved.");
      await loadData();
    } catch (saveError) {
      setError(saveError?.response?.data?.message || saveError?.message || "Unable to save homepage campaigns.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p>Loading homepage campaigns…</p>;

  return (
    <form onSubmit={save} style={{ maxWidth: 1100, display: "grid", gap: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <div>
          <p style={{ margin: 0, color: "var(--text2)", fontSize: 13 }}>STOREFRONT</p>
          <h1 style={{ margin: "4px 0" }}>Homepage Campaigns</h1>
        </div>
        <button type="submit" disabled={saving || Boolean(uploading)} style={buttonStyle}><FaSave />{saving ? "Saving…" : "Save homepage"}</button>
      </div>

      {error && <p role="alert" style={{ ...panelStyle, margin: 0, color: "#b91c1c" }}>{error}</p>}
      {notice && <p role="status" style={{ ...panelStyle, margin: 0, color: "#166534" }}>{notice}</p>}

      <section style={panelStyle}>
        <h2 style={{ marginTop: 0 }}>Hero slides</h2>
        <p style={{ color: "var(--text2)", marginTop: 0 }}>Choose up to three published products. Slides rotate automatically.</p>

        <label style={{ display: "block", marginBottom: 14 }}>
          Search products
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Product name" style={{ ...inputStyle, marginTop: 6 }} />
        </label>

        {slides.map((slide, index) => (
          <article key={index} style={{ borderTop: "1px solid var(--border)", paddingTop: 16, marginTop: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ margin: 0 }}>Slide {index + 1}</h3>
              {slides.length > 1 && (
                <button type="button" onClick={() => removeSlide(index)} style={{ ...buttonStyle, background: "#dc2626" }}>
                  <FaTrash /> Remove
                </button>
              )}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "minmax(220px, 1fr) minmax(220px, 1fr)", gap: 12, marginTop: 12 }}>
              <label>Product
                <select value={slide.productId} onChange={(event) => updateSlide(index, { productId: event.target.value })} style={{ ...inputStyle, marginTop: 6 }}>
                  <option value="">Select product</option>
                  {visibleProducts.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
                </select>
              </label>
              <label>Eyebrow
                <input value={slide.eyebrow} onChange={(event) => updateSlide(index, { eyebrow: event.target.value })} style={{ ...inputStyle, marginTop: 6 }} />
              </label>
              <label>Title
                <input value={slide.title} onChange={(event) => updateSlide(index, { title: event.target.value })} style={{ ...inputStyle, marginTop: 6 }} />
              </label>
              <label>Description
                <input value={slide.description} onChange={(event) => updateSlide(index, { description: event.target.value })} style={{ ...inputStyle, marginTop: 6 }} />
              </label>
              <label>Campaign image
                <input type="file" accept="image/*" disabled={Boolean(uploading)} onChange={async (event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) {
                    const url = await uploadImage(file, `slide:${index}`);
                    if (url) updateSlide(index, { imageUrl: url });
                  }
                }} style={{ ...inputStyle, marginTop: 6 }} />
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: 8, alignSelf: "end", minHeight: 42 }}>
                <input type="checkbox" checked={slide.isActive} onChange={(event) => updateSlide(index, { isActive: event.target.checked })} />
                Active
              </label>
            </div>
            {uploading === `slide:${index}` && <p role="status">Uploading image…</p>}
            {slide.imageUrl && <img src={slide.imageUrl} alt="" style={{ width: "100%", maxHeight: 180, marginTop: 12, objectFit: "cover", borderRadius: 8 }} />}
          </article>
        ))}

        {slides.length < 3 && (
          <button type="button" onClick={addSlide} style={{ ...buttonStyle, marginTop: 16 }}><FaPlus /> Add slide</button>
        )}
      </section>

      <section style={panelStyle}>
        <h2 style={{ marginTop: 0 }}><FaImage /> Latest offer</h2>
        <div style={{ display: "grid", gridTemplateColumns: "minmax(220px, 1fr) minmax(220px, 1fr)", gap: 12 }}>
          <label>Product
            <select value={offer.productId} onChange={(event) => setOffer((current) => ({ ...current, productId: event.target.value }))} style={{ ...inputStyle, marginTop: 6 }}>
              <option value="">No offer</option>
              {visibleProducts.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
            </select>
          </label>
          <label>Badge text
            <input value={offer.badgeText} onChange={(event) => setOffer((current) => ({ ...current, badgeText: event.target.value }))} style={{ ...inputStyle, marginTop: 6 }} />
          </label>
          <label>Offer title
            <input value={offer.title} onChange={(event) => setOffer((current) => ({ ...current, title: event.target.value }))} style={{ ...inputStyle, marginTop: 6 }} />
          </label>
          <label>Offer description
            <input value={offer.description} onChange={(event) => setOffer((current) => ({ ...current, description: event.target.value }))} style={{ ...inputStyle, marginTop: 6 }} />
          </label>
          <label>Starts at
            <input type="datetime-local" value={offer.startsAt} onChange={(event) => setOffer((current) => ({ ...current, startsAt: event.target.value }))} style={{ ...inputStyle, marginTop: 6 }} />
          </label>
          <label>Ends at
            <input type="datetime-local" value={offer.endsAt} onChange={(event) => setOffer((current) => ({ ...current, endsAt: event.target.value }))} style={{ ...inputStyle, marginTop: 6 }} />
          </label>
          <label>Offer image
            <input type="file" accept="image/*" disabled={Boolean(uploading)} onChange={async (event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) {
                const url = await uploadImage(file, "offer");
                if (url) setOffer((current) => ({ ...current, imageUrl: url }));
              }
            }} style={{ ...inputStyle, marginTop: 6 }} />
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: 8, alignSelf: "end", minHeight: 42 }}>
            <input type="checkbox" checked={offer.isActive} onChange={(event) => setOffer((current) => ({ ...current, isActive: event.target.checked }))} />
            Active
          </label>
        </div>
        {uploading === "offer" && <p role="status">Uploading image…</p>}
        {offer.imageUrl && <img src={offer.imageUrl} alt="" style={{ width: "100%", maxHeight: 220, marginTop: 12, objectFit: "cover", borderRadius: 8 }} />}
      </section>
    </form>
  );
}
