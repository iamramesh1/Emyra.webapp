import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FaArrowRight, FaBoxOpen, FaChevronLeft, FaChevronRight, FaHeadset, FaLock, FaShippingFast, FaTag, FaUndoAlt } from "react-icons/fa";
import "./home.css";
import publicApiClient from "../../../services/publicapiClient";
import productService, { getProductCategories, resolveProductImageUrl } from "../../../services/productService";
import cartService from "../../../services/cartService";
import { categoryUrl, productUrl } from "../../../services/productUrl";
import MobileOtpLogin from "../../Auth/MobileOtpLogin";
import { isLoggedIn } from "../../../config/otp";
import { showError, showSuccess } from "../../../shared/utils/alert";
const PERKS = [
  { icon: "01", bg: "#e8f1ef", color: "#08756d", title: "Manufacturer & wholesaler", desc: "A focused range of appliance protection products." },
  { icon: "02", bg: "#f6efdf", color: "#987334", title: "Home and trade use", desc: "Browse practical covers for everyday appliances." },
  { icon: "03", bg: "#e9eef1", color: "#3c5d67", title: "Bulk enquiries welcome", desc: "Share your product and quantity requirements." },
];

const getValue = (source, ...keys) => {
  for (const key of keys) {
    if (source?.[key] !== undefined && source[key] !== null) return source[key];
  }
  return undefined;
};

const isEnabled = (value) =>
  value !== false &&
  value !== 0 &&
  !(typeof value === "string" && value.toLowerCase() === "false");

const getProductId = (product) =>
  getValue(product, "id", "Id", "productId", "ProductId");

const getProductImage = (product) => resolveProductImageUrl(
  product?.imageUrls?.[0] ??
  product?.images?.[0] ??
  getValue(product, "imageUrl", "ImageUrl", "Imageurl", "image") ??
  ""
);

const getNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const formatPrice = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(getNumber(value));

const hasPrice = (product) => getNumber(product?.price) > 0;
const hasDiscount = (product) =>
  hasPrice(product) && getNumber(product?.mrp) > getNumber(product?.price);

const shortCopy = (value, fallback, limit = 180) => {
  const text = typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
  if (!text) return fallback;
  return text.length > limit ? `${text.slice(0, limit - 1).trimEnd()}…` : text;
};

const productDescription = (product) => {
  const description = product?.longDescription;
  return typeof description === "string" && description.trim().length <= 180
    ? description.trim()
    : "Thoughtful protection for the appliances you use every day.";
};

const newestProducts = (products) => {
  const datedProducts = products
    .map((product, index) => ({
      product,
      index,
      timestamp: Date.parse(product.createdAt || ""),
    }));

  if (!datedProducts.some(({ timestamp }) => Number.isFinite(timestamp))) {
    return products;
  }

  return datedProducts
    .sort((a, b) => {
      const aHasDate = Number.isFinite(a.timestamp);
      const bHasDate = Number.isFinite(b.timestamp);
      if (aHasDate && bHasDate) return b.timestamp - a.timestamp;
      if (aHasDate) return -1;
      if (bHasDate) return 1;
      return a.index - b.index;
    })
    .map(({ product }) => product);
};

function homeProductsNeedingImages(products) {
  const ordered = newestProducts(products);
  const candidates = ordered.slice(0, 8);
  const categories = new Set(candidates.map((product) => product.category?.trim().toLowerCase()).filter(Boolean));

  for (const product of ordered) {
    const category = product.category?.trim().toLowerCase();
    if (category && !categories.has(category)) {
      candidates.push(product);
      categories.add(category);
    }
    if (categories.size >= 4) break;
  }

  return [...new Map(
    candidates
      .filter((product) => !getProductImage(product) && getProductId(product))
      .map((product) => [String(getProductId(product)), product])
  ).values()];
}

async function getPublishedHomePage() {
  const response = await publicApiClient.get("/HomePage/GetPublished");
  let payload = response?.data ?? response;

  for (let depth = 0; depth < 4; depth += 1) {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) break;
    if (getValue(payload, "success", "Success") === false) {
      throw new Error(getValue(payload, "message", "Message") || "Homepage content could not be loaded.");
    }
    const nested = getValue(payload, "data", "Data");
    if (nested === undefined || nested === payload) break;
    payload = nested;
  }

  return getValue(payload, "homePage", "HomePage") ?? payload;
}

function getCarouselSlides(homePage, products) {
  const configured = getValue(homePage, "heroSlides", "HeroSlides", "slides", "Slides");
  if (Array.isArray(configured) && configured.length) {
    return configured
      .filter((slide) => isEnabled(getValue(slide, "isActive", "IsActive")))
      .sort((a, b) =>
        getNumber(getValue(a, "sortOrder", "SortOrder")) -
        getNumber(getValue(b, "sortOrder", "SortOrder"))
      )
      .slice(0, 3)
      .map((slide) => {
        const nestedProduct = getValue(slide, "product", "Product") ?? {};
        const productId = getValue(slide, "productId", "ProductId") ?? getProductId(nestedProduct);
        const product =
          products.find((item) => String(getProductId(item)) === String(productId)) ??
          { ...nestedProduct, id: productId };
        const title =
          getValue(slide, "title", "Title", "headline", "Headline") ||
          "Appliance covers for everyday living.";

        return {
          product,
          title,
          description: shortCopy(
            getValue(slide, "description", "Description", "subTitle", "SubTitle"),
            productDescription(product)
          ),
          imageUrl: resolveProductImageUrl(
            getValue(slide, "imageUrl", "ImageUrl", "desktopImageUrl", "DesktopImageUrl") ||
            getProductImage(product)
          ),
          label:
            getValue(slide, "eyebrow", "Eyebrow", "label", "Label") ||
            product.category ||
            "APPLIANCE PROTECTION",
        };
      })
      .filter((slide) => getProductId(slide.product));
  }

  return newestProducts(products)
    .filter((product) => getProductId(product))
    .slice(0, 3)
    .map((product) => ({
      product,
      title: product.productName || "Appliance covers for everyday living",
      description: productDescription(product),
      imageUrl: getProductImage(product),
      label: product.category || "APPLIANCE PROTECTION",
    }));
}

function getFeaturedOffer(homePage, products) {
  const configuredOffer =
    getValue(homePage, "activeOffer", "ActiveOffer") ??
    getValue(homePage, "offers", "Offers")?.find((offer) =>
      isEnabled(getValue(offer, "isActive", "IsActive"))
    );

  if (configuredOffer) {
    if (!isEnabled(getValue(configuredOffer, "isActive", "IsActive"))) return null;
    const nestedProduct = getValue(configuredOffer, "product", "Product") ?? {};
    const productId = getValue(configuredOffer, "productId", "ProductId") ?? getProductId(nestedProduct);
    const product =
      products.find((item) => String(getProductId(item)) === String(productId)) ??
      { ...nestedProduct, id: productId };
    const startsAt = Date.parse(getValue(configuredOffer, "startsAt", "StartsAt") || "");
    const endsAt = Date.parse(getValue(configuredOffer, "endsAt", "EndsAt") || "");
    const now = Date.now();

    if (
      Number.isFinite(startsAt) && startsAt > now ||
      Number.isFinite(endsAt) && endsAt <= now
    ) {
      return null;
    }

    return {
      product,
      title:
        getValue(configuredOffer, "title", "Title", "headline", "Headline") ||
        "A little extra value for your home",
      description: shortCopy(
        getValue(configuredOffer, "description", "Description", "message", "Message"),
        "Explore this featured appliance cover from our latest collection."
      ),
      imageUrl: resolveProductImageUrl(
        getValue(configuredOffer, "imageUrl", "ImageUrl", "bannerImageUrl", "BannerImageUrl") ||
        getProductImage(product)
      ),
      label: getValue(configuredOffer, "badgeText", "BadgeText", "label", "Label") || "FEATURED OFFER",
      isManaged: true,
    };
  }

  const product =
    products.find((item) => getNumber(item.mrp) > getNumber(item.price)) ??
    newestProducts(products).find((item) => getProductId(item));

  if (!product) return null;

  const discounted = hasDiscount(product);
  const discount = discounted
    ? Math.round((1 - getNumber(product.price) / getNumber(product.mrp)) * 100)
    : 0;

  return {
    product,
    title: discounted ? "Save on this featured appliance cover" : "Find the right cover for your home",
    description: discounted
      ? `Shop this appliance cover at ${formatPrice(product.price)}.`
      : "Explore our latest appliance covers, selected for everyday protection.",
    imageUrl: getProductImage(product),
    label: discounted ? `${discount}% OFF` : "FEATURED PRODUCT",
    isManaged: false,
  };
}

// ─── B2B Form Component ──────────────────────────────────────────────────────
const B2BForm = ({ productCategories }) => {
  const [form, setForm] = useState({
    companyName: "", contactPerson: "", email: "", phone: "",
    category: "", quantity: "", city: "", gstin: "", message: "",
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const required = ["companyName", "contactPerson", "email", "phone", "category", "quantity"];

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name]) setErrors((err) => ({ ...err, [name]: false }));
  };

  const validate = () => {
    const newErr = {};
    required.forEach((k) => { if (!form[k].trim()) newErr[k] = true; });
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) newErr.email = true;
    if (form.phone && !/^[\d\s+\-()]{7,}$/.test(form.phone)) newErr.phone = true;
    setErrors(newErr);
    return Object.keys(newErr).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    setSubmitError("");
    try {
      const response = await publicApiClient.post("/B2BOrderEnquiry/Create", form);
      if (response.data?.success === false) {
        throw new Error(response.data.message || "Unable to submit your enquiry.");
      }
      setSubmitted(true);
    } catch (error) {
      console.error("Wholesale enquiry error:", error);
      setSubmitError(
        error.response?.data?.message ||
          error.message ||
          "Unable to submit your enquiry. Please call 8285019736."
      );
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setForm({ companyName: "", contactPerson: "", email: "", phone: "", category: "", quantity: "", city: "", gstin: "", message: "" });
    setErrors({});
    setSubmitError("");
    setSubmitted(false);
  };

  if (submitted) {
    return (
      <div className="b2b-form-card">
        <div className="b2b-success">
          <div className="b2b-success-icon">✅</div>
          <h3>Enquiry Received!</h3>
          <p>Our B2B team will contact <strong>{form.contactPerson || "you"}</strong> at <strong>{form.email}</strong> within 24 hours.</p>
          <button className="b2b-reset-btn" onClick={reset}>Submit Another Enquiry</button>
        </div>
      </div>
    );
  }

  return (
    <div className="b2b-form-card">
      <h3 className="b2b-form-title">Request a wholesale quote</h3>
      <p className="b2b-form-sub">Share the products and quantities you are sourcing.</p>

      <form className="b2b-form" onSubmit={handleSubmit} noValidate>
        <div className="b2b-row">
          <div className={`b2b-field${errors.companyName ? " err" : ""}`}>
            <label>Company Name *</label>
            <input name="companyName" value={form.companyName} onChange={handleChange} placeholder="e.g. Sharma Enterprises" />
            {errors.companyName && <span className="err-msg">Required</span>}
          </div>
          <div className={`b2b-field${errors.contactPerson ? " err" : ""}`}>
            <label>Contact Person *</label>
            <input name="contactPerson" value={form.contactPerson} onChange={handleChange} placeholder="Your full name" />
            {errors.contactPerson && <span className="err-msg">Required</span>}
          </div>
        </div>

        <div className="b2b-row">
          <div className={`b2b-field${errors.email ? " err" : ""}`}>
            <label>Business Email *</label>
            <input type="email" name="email" value={form.email} onChange={handleChange} placeholder="you@company.com" />
            {errors.email && <span className="err-msg">Valid email required</span>}
          </div>
          <div className={`b2b-field${errors.phone ? " err" : ""}`}>
            <label>Phone Number *</label>
            <input type="tel" name="phone" value={form.phone} onChange={handleChange} placeholder="+91 98765 43210" />
            {errors.phone && <span className="err-msg">Valid phone required</span>}
          </div>
        </div>

        <div className="b2b-row">
          <div className={`b2b-field${errors.category ? " err" : ""}`}>
            <label>Product Category *</label>
            <select name="category" value={form.category} onChange={handleChange}>
              <option value="">Select category</option>
              {productCategories.map((category) => <option key={category}>{category}</option>)}
              <option>Multiple Categories</option>
            </select>
            {errors.category && <span className="err-msg">Required</span>}
          </div>
          <div className={`b2b-field${errors.quantity ? " err" : ""}`}>
            <label>Approx. Quantity *</label>
            <select name="quantity" value={form.quantity} onChange={handleChange}>
              <option value="">Select range</option>
              <option>50 – 200 units</option>
              <option>200 – 500 units</option>
              <option>500 – 1000 units</option>
              <option>1000+ units</option>
            </select>
            {errors.quantity && <span className="err-msg">Required</span>}
          </div>
        </div>

        <div className="b2b-row">
          <div className="b2b-field">
            <label>City / State</label>
            <input name="city" value={form.city} onChange={handleChange} placeholder="e.g. Mumbai, Maharashtra" />
          </div>
          <div className="b2b-field">
            <label>GSTIN (optional)</label>
            <input name="gstin" value={form.gstin} onChange={handleChange} placeholder="22AAAAA0000A1Z5" />
          </div>
        </div>

        <div className="b2b-field full">
          <label>Additional Requirements</label>
          <textarea
            name="message"
            value={form.message}
            onChange={handleChange}
            rows={3}
            placeholder="Custom branding, specific sizes, delivery timeline, GST billing details, etc."
          />
        </div>

        {submitError && <p className="b2b-submit-error" role="alert">{submitError}</p>}
        <button type="submit" className="b2b-submit" disabled={loading}>
          {loading ? "Sending..." : "Send Enquiry"}
        </button>
      </form>
    </div>
  );
};

const HomeCarousel = ({ slides }) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const currentIndex = Math.min(activeIndex, Math.max(slides.length - 1, 0));
  const currentSlide = slides[currentIndex];
  const currentProduct = currentSlide?.product;
  const productLink = getProductId(currentProduct) ? productUrl(currentProduct) : "/products";

  useEffect(() => {
    if (slides.length < 2 || paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % slides.length);
    }, 6000);

    return () => window.clearInterval(timer);
  }, [paused, slides.length]);

  return (
    <section
      className="home-carousel"
      aria-label="Featured products"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false);
      }}
    >
      <div className="home-carousel-inner">
        <div className="home-carousel-copy" role="group" aria-roledescription="slide" aria-label={`${currentIndex + 1} of ${slides.length || 1}`}>
          <p className="home-eyebrow">{currentSlide?.label || "EMYRA · APPLIANCE PROTECTION"}</p>
          <h1>{currentSlide?.title || "Appliance covers for everyday living."}</h1>
          <p className="home-hero-description">
            {currentSlide?.description ||
              "Thoughtful protection for the appliances you use every day. Explore the range and find the right fit for your home."}
          </p>
          {hasPrice(currentProduct) && (
            <p className="home-hero-price">
              {formatPrice(currentProduct.price)}
              {hasDiscount(currentProduct) && (
                <span>{formatPrice(currentProduct.mrp)}</span>
              )}
            </p>
          )}
          <div className="home-hero-actions">
            <Link to={productLink} className="home-button home-button-primary">
              Shop now <FaArrowRight aria-hidden="true" />
            </Link>
            <Link to="/products" className="home-button home-button-secondary">Browse all products</Link>
          </div>
          <div className="home-trust-points">
            <span>Manufacturer & wholesaler</span>
            <span>Based in New Delhi, India</span>
          </div>
        </div>

        <div className="home-carousel-visual">
          {currentSlide?.imageUrl ? (
            <Link to={productLink} className="home-carousel-image-link" aria-label={`View ${currentSlide.title}`}>
              <img src={currentSlide.imageUrl} alt={currentSlide.title} fetchPriority={currentIndex === 0 ? "high" : "auto"} />
            </Link>
          ) : (
            <div className="home-image-placeholder" aria-hidden="true"><FaBoxOpen /></div>
          )}
          {currentProduct && (
            <div className="home-image-caption">
              <span>{currentProduct.category || "FEATURED PRODUCT"}</span>
              <strong>{currentProduct.productName}</strong>
            </div>
          )}
        </div>

        {slides.length > 1 && (
          <div className="home-carousel-controls" aria-label="Featured product slides">
            <button type="button" aria-label="Previous featured product" onClick={() => setActiveIndex((currentIndex - 1 + slides.length) % slides.length)}>
              <FaChevronLeft aria-hidden="true" />
            </button>
            {slides.map((slide, index) => (
              <button
                type="button"
                key={`${getProductId(slide.product)}-${index}`}
                className={`home-carousel-dot${index === currentIndex ? " is-active" : ""}`}
                aria-label={`Show featured product ${index + 1}`}
                aria-current={index === currentIndex ? "true" : undefined}
                onClick={() => setActiveIndex(index)}
              />
            ))}
            <button type="button" aria-label="Next featured product" onClick={() => setActiveIndex((currentIndex + 1) % slides.length)}>
              <FaChevronRight aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
};

const HomeOffer = ({ offer }) => {
  if (!offer) return null;

  const productLink = getProductId(offer.product) ? productUrl(offer.product) : "/products";
  const image = offer.imageUrl || getProductImage(offer.product);

  return (
    <section className="home-offer-section" aria-label="Featured offer">
      <div className="home-offer">
        <div className="home-offer-copy">
          <p className="home-offer-badge"><FaTag aria-hidden="true" /> {offer.label}</p>
          <h2>{offer.title}</h2>
          <p>{offer.description}</p>
          {hasPrice(offer.product) && (
            <div className="home-offer-price">
              <strong>{formatPrice(offer.product.price)}</strong>
              {hasDiscount(offer.product) && (
                <del>{formatPrice(offer.product.mrp)}</del>
              )}
            </div>
          )}
          <Link to={productLink} className="home-offer-link">
            {offer.isManaged ? "Explore offer" : "Explore product"} <FaArrowRight aria-hidden="true" />
          </Link>
        </div>
        <div className="home-offer-image">
          {image ? (
            <img src={image} alt={offer.product?.productName || offer.title} loading="lazy" />
          ) : (
            <FaBoxOpen aria-hidden="true" />
          )}
          <span className="home-offer-note"><FaTag aria-hidden="true" /> Latest from our collection</span>
        </div>
      </div>
    </section>
  );
};

const HomeCategories = ({ products }) => {
  const categories = useMemo(() => {
    const grouped = new Map();
    newestProducts(products).forEach((product) => {
      const name = product.category?.trim();
      if (name && !grouped.has(name.toLowerCase())) grouped.set(name.toLowerCase(), { name, product });
    });
    return Array.from(grouped.values()).slice(0, 4);
  }, [products]);

  if (!categories.length) return null;

  return (
    <section className="home-categories" id="collections">
      <div className="home-section-heading">
        <div>
          <p className="home-eyebrow">SHOP BY CATEGORY</p>
          <h2>Find covers for the appliances you use most</h2>
        </div>
        <Link to="/products" className="home-text-link">View all products <FaArrowRight aria-hidden="true" /></Link>
      </div>
      <div className="home-category-grid">
        {categories.map(({ name, product }) => (
          <Link to={categoryUrl(name)} className="home-category-card" key={name}>
            <div className="home-category-image">
              {getProductImage(product) ? (
                <img src={getProductImage(product)} alt="" loading="lazy" />
              ) : (
                <FaBoxOpen aria-hidden="true" />
              )}
            </div>
            <div className="home-category-copy">
              <h3>{name}</h3>
              <span>Shop category <FaArrowRight aria-hidden="true" /></span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
};

const HomeProducts = ({ products, loading, error, onAdd }) => (
  <section className="home-products" id="products">
    <div className="home-section-heading">
      <div>
        <p className="home-eyebrow">EXPLORE THE RANGE</p>
        <h2>Browse our latest products</h2>
        <p>Compare styles and open a product to see its complete details, images and available variations.</p>
      </div>
      <Link to="/products" className="home-text-link">View catalogue <FaArrowRight aria-hidden="true" /></Link>
    </div>
    {loading ? (
      <p className="home-products-state" role="status">Loading products…</p>
    ) : error ? (
      <p className="home-products-state" role="alert">{error}</p>
    ) : products.length === 0 ? (
      <p className="home-products-state">No products are available right now.</p>
    ) : (
      <div className="home-product-grid">
        {newestProducts(products).slice(0, 8).map((product, index) => {
          const image = getProductImage(product);
          const link = productUrl(product);
          const discounted = hasDiscount(product);
          const discount = discounted
            ? Math.round((1 - getNumber(product.price) / getNumber(product.mrp)) * 100)
            : 0;

          return (
            <article className="home-product-card" key={getProductId(product) ?? index}>
              <Link to={link} className="home-product-image">
                {image ? <img src={image} alt={product.productName || "Appliance cover"} loading="lazy" /> : <FaBoxOpen aria-hidden="true" />}
                {discounted && <span className="home-product-discount">{discount}% off</span>}
              </Link>
              <div className="home-product-info">
                <p className="home-product-category">{product.category || "Appliance protection"}</p>
                <Link to={link} className="home-product-name">{product.productName || "Appliance cover"}</Link>
                <div className="home-product-price">
                  {hasPrice(product) && <strong>{formatPrice(product.price)}</strong>}
                  {discounted && <del>{formatPrice(product.mrp)}</del>}
                </div>
                {product.stock !== null && product.stock !== undefined && (
                  <p className={`home-product-stock${product.stock > 0 ? "" : " is-out"}`}>
                    {product.stock > 0 ? `${product.stock} in stock` : "Out of stock"}
                  </p>
                )}
                <div className="home-product-actions">
                  <button type="button" className="home-product-cart" onClick={() => onAdd(product, false)}>Add to cart</button>
                  <Link to={link} className="home-product-details">View details <FaArrowRight aria-hidden="true" /></Link>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    )}
  </section>
);

// ─── Main Home Component ─────────────────────────────────────────────────────
const Home = () => {
  const [products, setProducts] = useState([]);
  const [homePage, setHomePage] = useState(null);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState("");
  const [campaignUnavailable, setCampaignUnavailable] = useState(false);
  const [otpOpen, setOtpOpen] = useState(false);
  const [pendingProduct, setPendingProduct] = useState(null);

  useEffect(() => {
    let active = true;

    Promise.allSettled([productService.getProducts(), getPublishedHomePage()])
      .then(async ([productsResult, homePageResult]) => {
        if (!active) return;

        let catalogProducts = [];
        if (productsResult.status === "fulfilled") {
          catalogProducts = Array.isArray(productsResult.value) ? productsResult.value : [];
          setProducts(catalogProducts);
        } else {
          console.error("Failed to load home page products:", productsResult.reason);
          setProductsError("Unable to load products right now.");
        }

        if (homePageResult.status === "fulfilled") {
          setHomePage(homePageResult.value);
        } else {
          console.error("Homepage campaign content is unavailable:", homePageResult.reason);
          setCampaignUnavailable(true);
        }

        setProductsLoading(false);

        const productsNeedingImages = homeProductsNeedingImages(catalogProducts);
        const detailResults = await Promise.allSettled(
          productsNeedingImages.map((product) => productService.getProduct(getProductId(product)))
        );
        if (!active) return;

        const imagesByProductId = new Map();
        detailResults.forEach((result, index) => {
          const productId = String(getProductId(productsNeedingImages[index]));
          if (result.status === "rejected") {
            console.error(`Could not load homepage images for product ${productId}:`, result.reason);
            return;
          }
          const images = result.value.imageUrls ?? result.value.images ?? [];
          if (images.length) imagesByProductId.set(productId, images);
        });

        if (imagesByProductId.size) {
          setProducts((current) => current.map((product) => {
            const images = imagesByProductId.get(String(getProductId(product)));
            return images
              ? { ...product, imageUrls: images, images, image: images[0] }
              : product;
          }));
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const latestProducts = useMemo(() => newestProducts(products), [products]);
  const slides = useMemo(
    () => getCarouselSlides(homePage, latestProducts),
    [homePage, latestProducts]
  );
  const offer = useMemo(
    () => getFeaturedOffer(homePage, latestProducts),
    [homePage, latestProducts]
  );
  const productCategories = useMemo(
    () => getProductCategories(latestProducts),
    [latestProducts]
  );

  const addHomeProduct = async (product, buyNow = false) => {
    if (!isLoggedIn()) {
      setPendingProduct({ product, buyNow });
      setOtpOpen(true);
      return;
    }
    try {
      await cartService.addToCart({
        ...product,
        id: getProductId(product),
        title: product.productName,
        productName: product.productName,
        image: getProductImage(product),
        price: product.price,
      }, 1);
      showSuccess("Added to cart", `${product.productName || "Product"} is in your cart.`);
      if (buyNow) window.location.assign(`/checkout?productId=${encodeURIComponent(getProductId(product))}`);
    } catch (error) {
      showError("Cart error", error.response?.data?.message || error.message || "Unable to add this product.");
    }
  };

  return (
    <div className="fiva-home store-home">
      <div className="home-promo-bar">Free delivery on prepaid orders · Easy 7-day support · GST invoice available</div>
      {campaignUnavailable && (
        <p className="home-content-notice" role="status">
          Homepage campaigns are not available yet. Showing products from the catalogue.
        </p>
      )}
      <HomeCarousel slides={slides} />
      <section className="home-trust-strip" aria-label="Store benefits">
        <div><FaShippingFast aria-hidden="true" /><span><strong>Fast delivery</strong>Tracked shipping across India</span></div>
        <div><FaLock aria-hidden="true" /><span><strong>Secure checkout</strong>OTP login and protected payments</span></div>
        <div><FaUndoAlt aria-hidden="true" /><span><strong>Easy cancellation</strong>Cancel eligible orders from My Orders</span></div>
        <div><FaHeadset aria-hidden="true" /><span><strong>Customer support</strong>Help for retail and wholesale buyers</span></div>
      </section>
      <HomeOffer offer={offer} />
      <HomeCategories products={latestProducts} />
      <HomeProducts products={latestProducts} loading={productsLoading} error={productsError} onAdd={addHomeProduct} />

      <section className="b2b-section fiva-enquiry" id="wholesale">
        <div className="b2b-grid">
          <div className="b2b-info">
            <p className="b2b-info-label">FOR YOUR BUSINESS</p>
            <h2 className="b2b-info-title">A dependable cover range for your customers.</h2>
            <p className="b2b-info-desc">
              AK Trader Center is a manufacturer and wholesaler of appliance
              covers. Tell us which products and quantities you are looking for.
            </p>
            <div className="b2b-perks">
              {PERKS.map((perk) => (
                <div className="b2b-perk" key={perk.title}>
                  <div className="b2b-perk-icon" style={{ background: perk.bg, color: perk.color }}>
                    <span>{perk.icon}</span>
                  </div>
                  <div>
                    <h4 className="b2b-perk-title">{perk.title}</h4>
                    <p className="b2b-perk-desc">{perk.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <B2BForm productCategories={productCategories} />
        </div>
      </section>
      <MobileOtpLogin
        open={otpOpen}
        title="Login to add this product"
        onClose={() => setOtpOpen(false)}
        onSuccess={() => {
          setOtpOpen(false);
          if (pendingProduct) addHomeProduct(pendingProduct.product, pendingProduct.buyNow);
        }}
      />
    </div>
  );
};

export default Home;