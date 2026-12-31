import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  FaBolt,
  FaChevronLeft,
  FaChevronRight,
  FaFileAlt,
  FaMoneyBillWave,
  FaShieldAlt,
  FaRedoAlt,
  FaSearchMinus,
  FaSearchPlus,
  FaShoppingCart,
  FaStar,
  FaTimes,
  FaTimesCircle,
  FaTruck,
  FaUndoAlt,
} from "react-icons/fa";
import productService, { resolveProductImageUrl } from "../../../services/productService";
import cartService from "../../../services/cartService";
import {
  AXIS_LABEL,
  buildInfoRows,
  buildLegalRows,
  money,
  optionLabel,
  normalizePublic,
  pricing,
} from "../../../services/productDetailsModel";
import useVariantSelection from "../../../services/useVariantSelection";
import QuoteRequestModal from "../Product/QuoteRequestModal";
import ProductReviews from "./ProductReviews";
import MobileOtpLogin from "../../Auth/MobileOtpLogin";
import { isLoggedIn } from "../../../config/otp";
import { showError, showSuccess } from "../../../shared/utils/alert";
import { categoryUrl, productIdFromSlug, productUrl } from "../../../services/productUrl";
import "./ProductDetails.css";

const EMPTY_VARIANTS = [];

function PolicyIcon({ title }) {
  const policyTitle = title.toLowerCase();
  const Icon = policyTitle.includes("return")
    ? FaUndoAlt
    : policyTitle.includes("warranty") || policyTitle.includes("guarantee")
      ? FaShieldAlt
      : policyTitle.includes("refund")
        ? FaMoneyBillWave
        : policyTitle.includes("cancel")
          ? FaTimesCircle
          : policyTitle.includes("ship") || policyTitle.includes("delivery")
            ? FaTruck
            : FaFileAlt;

  return <Icon aria-hidden="true" />;
}

const safeVideoUrl = (value) => {
  try {
    const url = new URL(resolveProductImageUrl(value));
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
};

const ProductDetails = () => {
  const { id: routeId, productSlugAndId } = useParams();
  const id = routeId ?? productIdFromSlug(productSlugAndId);
  const navigate = useNavigate();
  const location = useLocation();
  const [responseState, setResponseState] = useState({ key: "", product: null, error: "" });
  const [reloadKey, setReloadKey] = useState(0);
  const [adding, setAdding] = useState(false);
  const [quantitySelection, setQuantitySelection] = useState({ productId: "", variantKey: "", quantity: 1 });
  const [imageSelection, setImageSelection] = useState({ productId: "", image: "" });
  const [quoteProductId, setQuoteProductId] = useState("");
  const [failedImage, setFailedImage] = useState("");
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [hoverZoom, setHoverZoom] = useState(null);
  const imageButtonRef = useRef(null);
  const [reviewSummary, setReviewSummary] = useState({ productId: "", ratingAverage: 0, ratingCount: 0 });
  const [otpOpen, setOtpOpen] = useState(false);
  const [pendingBuyNow, setPendingBuyNow] = useState(false);
  const requestKey = `${id}:${reloadKey}`;

  useEffect(() => {
    let active = true;

    productService.getProduct(id)
      .then((response) => {
        if (active) setResponseState({ key: requestKey, product: normalizePublic(response), error: "" });
      })
      .catch((error) => {
        console.error("Failed to load public product details:", error);
        if (active) {
          const message = error.response?.data?.message ||
            (error.response?.status === 404
              ? "This product was not found or detailed product data is not available yet."
              : error.message || "Unable to load this product.");
          setResponseState({
            key: requestKey,
            product: null,
            error: message,
          });
        }
      });

    return () => { active = false; };
  }, [id, reloadKey, requestKey]);

  const hasCurrentResponse = responseState.key === requestKey;
  const product = hasCurrentResponse ? responseState.product : null;
  const loading = !hasCurrentResponse;
  const loadError = hasCurrentResponse ? responseState.error : "";
  const variantSelection = useVariantSelection(
    product?.variantType ?? "None",
    product?.variants ?? EMPTY_VARIANTS,
    product?.id
  );
  const selectedVariant = variantSelection.current;
  const variantKey = selectedVariant
    ? selectedVariant.id || variantSelection.axes.map((axis) => selectedVariant[axis]).join("|")
    : "";
  const quantity = quantitySelection.productId === product?.id &&
    quantitySelection.variantKey === variantKey
    ? quantitySelection.quantity
    : 1;
  const selectedImage = imageSelection.productId === product?.id ? imageSelection.image : "";
  const quoteOpen = quoteProductId === product?.id;

  const galleryImages = useMemo(() => {
    if (!product) return [];
    const images = selectedVariant?.images?.length ? selectedVariant.images : product.images;
    return [...new Set(images.filter(Boolean))];
  }, [product, selectedVariant]);
  const activeImage = galleryImages.includes(selectedImage) ? selectedImage : galleryImages[0] || "";
  const activeImageIndex = Math.max(0, galleryImages.indexOf(activeImage));
  const mainImageFailed = failedImage === activeImage;
  const currentRatingAverage = reviewSummary.productId === product?.id
    ? reviewSummary.ratingAverage
    : product?.ratingAverage ?? 0;
  const currentRatingCount = reviewSummary.productId === product?.id
    ? reviewSummary.ratingCount
    : product?.ratingCount ?? 0;
  const price = pricing(
    selectedVariant?.price > 0 ? selectedVariant.price : product?.price,
    selectedVariant?.mrp > 0 ? selectedVariant.mrp : product?.mrp
  );
  const stock = selectedVariant ? selectedVariant.stock : product?.stock;
  const infoRows = product ? buildInfoRows(product, selectedVariant) : [];
  const legalRows = product ? buildLegalRows(product) : [];
  const tags = product?.tags ? product.tags.split(/[,;|]/).map((tag) => tag.trim()).filter(Boolean) : [];
  const videoUrl = safeVideoUrl(product?.videoUrl);
  const outOfStock = stock !== null && stock !== undefined && stock <= 0;
  const quoteProduct = product && {
    ...product,
    title: product.name,
    productName: product.name,
    category: product.category,
  };
  const updateReviewSummary = useCallback((summary) => {
    setReviewSummary({ productId: product?.id, ...summary });
  }, [product?.id]);

  useEffect(() => {
    if (product && id && location.pathname !== productUrl(product)) {
      navigate(productUrl(product), { replace: true });
    }
  }, [id, location.pathname, navigate, product]);

  useEffect(() => {
    if (!zoomOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setZoomOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [zoomOpen]);

  const changeImage = (index) => {
    if (!galleryImages.length) return;
    setImageSelection({
      productId: product.id,
      image: galleryImages[(index + galleryImages.length) % galleryImages.length],
    });
  };

  const openZoom = () => {
    setZoomLevel(1);
    setZoomOpen(true);
  };

  const canHoverZoom = () =>
    typeof window !== "undefined" && window.matchMedia("(hover: hover) and (pointer: fine) and (min-width: 1121px)").matches;

  const updateHoverZoom = (event) => {
    if (!canHoverZoom() || !activeImage || mainImageFailed) {
      setHoverZoom(null);
      return;
    }
    const frame = imageButtonRef.current;
    if (!frame) return;
    const rect = frame.getBoundingClientRect();
    const lensRatio = 0.42;
    const zoom = 2.35;
    const lensWidth = rect.width * lensRatio;
    const lensHeight = rect.height * lensRatio;
    const x = Math.min(Math.max(event.clientX - rect.left, 0), rect.width);
    const y = Math.min(Math.max(event.clientY - rect.top, 0), rect.height);
    const lensLeft = Math.min(Math.max(x - lensWidth / 2, 0), Math.max(rect.width - lensWidth, 0));
    const lensTop = Math.min(Math.max(y - lensHeight / 2, 0), Math.max(rect.height - lensHeight, 0));
    setHoverZoom({
      lensLeft,
      lensTop,
      lensWidth,
      lensHeight,
      backgroundSize: `${rect.width * zoom}px ${rect.height * zoom}px`,
      backgroundPosition: `-${lensLeft * zoom}px -${lensTop * zoom}px`,
    });
  };

  const handleCartAction = async (buyNow = false) => {
    if (!product) return;
    if (variantSelection.usable && !selectedVariant?.id) {
      showError("Variation unavailable", "The product details API must return an ID for each variation.");
      return;
    }
    if (!isLoggedIn()) {
      setPendingBuyNow(buyNow);
      setOtpOpen(true);
      return;
    }

    try {
      setAdding(true);
      await cartService.addToCart({
        ...product,
        id: product.id,
        title: product.name,
        productName: product.name,
        variantId: selectedVariant?.id,
        variantLabel: selectedVariant
          ? [selectedVariant.colour, selectedVariant.size, selectedVariant.style, selectedVariant.itemCount && `Pack of ${selectedVariant.itemCount}`].filter(Boolean).join(" · ")
          : "",
        image: galleryImages[0] || "",
        price: price.price,
      }, quantity);
      const selectedLabel = selectedVariant
        ? ` (${[selectedVariant.colour, selectedVariant.size, selectedVariant.style, selectedVariant.itemCount && `Pack of ${selectedVariant.itemCount}`].filter(Boolean).join(" · ")})`
        : "";
      showSuccess("Added to Cart", `${quantity} × ${product.name}${selectedLabel} added to your cart.`);
      if (buyNow) {
        const variantParam = selectedVariant?.id ? `&variantId=${encodeURIComponent(selectedVariant.id)}` : "";
        navigate(`/checkout?productId=${encodeURIComponent(product.id || id)}${variantParam}`);
      }
    } catch (error) {
      console.error("Add to cart error:", error);
      showError("Cart Error", error.response?.data?.message || error.message || "Unable to add this product to your cart.");
    } finally {
      setAdding(false);
    }
  };

  if (loading) {
    return (
      <div className="pdp-state" role="status">
        <span className="pdp-loader" aria-hidden="true" />
        <p>Loading product details…</p>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="pdp-state pdp-error" role="alert">
        <h1>Product details unavailable</h1>
        <p>{loadError || "This product could not be found."}</p>
        <div className="pdp-state-actions">
          <button type="button" className="pdp-button pdp-button-primary" onClick={() => setReloadKey((key) => key + 1)}>
            Try again
          </button>
          <Link className="pdp-button pdp-button-secondary" to="/products">Browse products</Link>
        </div>
      </div>
    );
  }

  const breadcrumbs = [
    { label: "Home", to: "/" },
    { label: "All products", to: "/products" },
    ...(product.category ? [{ label: product.category, to: categoryUrl(product.category) }] : []),
    ...(product.parentSubCategory ? [{ label: product.parentSubCategory, to: categoryUrl(product.category, product.parentSubCategory) }] : []),
    ...(product.subCategory ? [{ label: product.subCategory, to: categoryUrl(product.category, product.parentSubCategory, product.subCategory) }] : []),
    { label: product.name },
  ];

  return (
    <main className="pdp-page">
      <nav className="pdp-breadcrumbs" aria-label="Breadcrumb">
        {breadcrumbs.map((crumb, index) => (
          <span className="pdp-crumb" key={`${crumb.label}-${index}`}>
            {index > 0 && <span className="pdp-crumb-separator" aria-hidden="true">›</span>}
            {crumb.to && index < breadcrumbs.length - 1
              ? <Link to={crumb.to}>{crumb.label}</Link>
              : <span aria-current={index === breadcrumbs.length - 1 ? "page" : undefined}>{crumb.label}</span>}
          </span>
        ))}
      </nav>

      <div className="pdp-layout">
        <section className={`pdp-gallery-column${hoverZoom ? " is-hover-zooming" : ""}`} aria-label="Product images">
          <div className="pdp-image-stage">
            {activeImage && !mainImageFailed ? (
              <>
                <button
                  ref={imageButtonRef}
                  className="pdp-main-image-button"
                  type="button"
                  onClick={openZoom}
                  onMouseEnter={updateHoverZoom}
                  onMouseMove={updateHoverZoom}
                  onMouseLeave={() => setHoverZoom(null)}
                  aria-label={`Zoom ${product.name} image`}
                >
                  <img className="pdp-main-image" src={activeImage} alt={product.name} onError={() => setFailedImage(activeImage)} />
                  {hoverZoom && (
                    <span
                      className="pdp-hover-lens"
                      style={{
                        left: hoverZoom.lensLeft,
                        top: hoverZoom.lensTop,
                        width: hoverZoom.lensWidth,
                        height: hoverZoom.lensHeight,
                      }}
                    />
                  )}
                </button>
                <button className="pdp-zoom-trigger" type="button" onClick={openZoom} aria-label="Open image zoom">
                  <FaSearchPlus aria-hidden="true" />
                </button>
                <span className="pdp-hover-hint">Roll over image to zoom</span>
                {galleryImages.length > 1 && (
                  <>
                    <button className="pdp-gallery-arrow pdp-gallery-prev" type="button" aria-label="Previous image" onClick={() => changeImage(activeImageIndex - 1)}>
                      <FaChevronLeft />
                    </button>
                    <button className="pdp-gallery-arrow pdp-gallery-next" type="button" aria-label="Next image" onClick={() => changeImage(activeImageIndex + 1)}>
                      <FaChevronRight />
                    </button>
                    <span className="pdp-image-counter">{activeImageIndex + 1} / {galleryImages.length}</span>
                  </>
                )}
              </>
            ) : (
              <div className="pdp-image-empty">Product image unavailable</div>
            )}
          </div>
          {galleryImages.length > 1 && (
            <div className="pdp-thumbnails" aria-label="Choose a product image">
              {galleryImages.map((image, index) => (
                <button
                  type="button"
                  key={`${image}-${index}`}
                  className={`pdp-thumbnail${activeImage === image ? " is-active" : ""}`}
                  aria-label={`Show product image ${index + 1}`}
                  aria-pressed={activeImage === image}
                  onClick={() => changeImage(index)}
                  onMouseEnter={() => changeImage(index)}
                >
                  <img src={image} alt="" />
                </button>
              ))}
            </div>
          )}
          {hoverZoom && activeImage && (
            <div
              className="pdp-hover-zoom-pane"
              style={{
                backgroundImage: `url("${activeImage}")`,
                backgroundSize: hoverZoom.backgroundSize,
                backgroundPosition: hoverZoom.backgroundPosition,
              }}
              aria-hidden="true"
            />
          )}
        </section>

        <section className="pdp-summary">
          <div className="pdp-brand-row">
            {product.brand && <span className="pdp-brand">Brand: {product.brand}</span>}
            {product.trader && <span>Sold by {product.trader}</span>}
          </div>
          <h1 className="pdp-title">{product.name}</h1>
          <a className="pdp-rating" href="#reviews">
            {currentRatingCount > 0 ? (
              <>
                <span className="pdp-rating-value">{currentRatingAverage.toFixed(1)}</span>
                <span className="pdp-stars" aria-label={`${currentRatingAverage.toFixed(1)} out of 5 stars`}>
                  {[1, 2, 3, 4, 5].map((star) => <FaStar key={star} className={star <= Math.round(currentRatingAverage) ? "is-filled" : ""} />)}
                </span>
                <span className="pdp-rating-count">{currentRatingCount.toLocaleString("en-IN")} customer rating{currentRatingCount === 1 ? "" : "s"}</span>
              </>
            ) : <span className="pdp-rating-count">Be the first to review this product</span>}
          </a>

          <div className="pdp-price-summary">
            <span className="pdp-price-label">Price:</span>
            <span className="pdp-price">{money(price.price)}</span>
            {price.mrp > 0 && (
              <>
                <span className="pdp-mrp">M.R.P.: <s>{money(price.mrp)}</s></span>
                <span className="pdp-discount">{price.off}% off</span>
              </>
            )}
          </div>
          {product.shortDescription && <p className="pdp-short-description">{product.shortDescription}</p>}
          {product.comboItems.length > 0 && (
            <div className="pdp-combo">
              <h2>What’s in the box</h2>
              {product.comboItems.map((item, index) => (
                <p key={`${item.id}-${index}`}>
                  {item.id ? <Link to={productUrl({ id: item.id, name: item.name })}>{item.name}</Link> : item.name}
                  <span>Qty {item.quantity}</span>
                </p>
              ))}
            </div>
          )}

          {variantSelection.usable && (
            <section className="pdp-variants" aria-labelledby="pdp-variants-title">
              <h2 id="pdp-variants-title">Choose your options</h2>
              <div className="pdp-variant-selectors">
                {variantSelection.axes.map((axis, index) => (
                  <label className="pdp-variant-selector" key={axis}>
                    <span>{AXIS_LABEL[axis]}</span>
                    <select
                      value={variantSelection.sel[axis] ?? ""}
                      disabled={adding}
                      onChange={(event) => {
                        variantSelection.pickOption(index, event.target.value);
                        setQuantitySelection({ productId: product.id, variantKey: "", quantity: 1 });
                        setImageSelection({ productId: product.id, image: "" });
                      }}
                    >
                      {variantSelection.optionsFor(index).map((option) => (
                        <option key={option.value} value={option.value} disabled={option.soldOut}>
                          {optionLabel(axis, option.value)}{option.soldOut ? " — Out of stock" : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
                {selectedVariant?.sku && <div className="pdp-variant-meta">SKU: {selectedVariant.sku}</div>}
              </div>
            </section>
          )}
        </section>

        <aside className="pdp-buybox" aria-label="Purchase options">
          <div className="pdp-buybox-price">{money(price.price)}</div>
          <div className={`pdp-availability${outOfStock ? " is-out" : ""}`}>
            {outOfStock ? "Currently unavailable" : stock === null || stock === undefined ? "Stock availability not provided" : `${stock} in stock`}
          </div>
          {!outOfStock && (
            <label className="pdp-quantity">
              Quantity
              <select value={quantity} disabled={adding} onChange={(event) => setQuantitySelection({ productId: product.id, variantKey, quantity: Number(event.target.value) })}>
                {Array.from({ length: Math.min(stock ?? 10, 10) }, (_, index) => index + 1).map((count) => (
                  <option value={count} key={count}>{count}</option>
                ))}
              </select>
            </label>
          )}
          <button className="pdp-button pdp-button-cart" type="button" disabled={adding || outOfStock} onClick={() => handleCartAction(false)}>
            <FaShoppingCart /> {adding ? "Adding…" : "Add to Cart"}
          </button>
          <button className="pdp-button pdp-button-primary" type="button" disabled={adding || outOfStock} onClick={() => handleCartAction(true)}>
            <FaBolt /> Buy Now
          </button>
          <div className="pdp-seller-details">
            {product.trader && <p><span>Seller</span>{product.trader}</p>}
            {product.specs.manufacturer && <p><span>Manufacturer</span>{product.specs.manufacturer}</p>}
            <p><span>Product ID</span><code>{product.id || id}</code></p>
          </div>
          <button className="pdp-quote-link" type="button" onClick={() => setQuoteProductId(product.id)}>Need a bulk price? Request a quote</button>
        </aside>
      </div>

      <div className="pdp-detail-sections">
        {product.policies.length > 0 && (
          <section className="pdp-panel" id="policies">
            <h2 className="pdp-policy-heading">
              <span className="pdp-policy-heading-icon"><FaShieldAlt aria-hidden="true" /></span>
              Policies
            </h2>
            <div className="pdp-accordion-list">
              {product.policies.map((policy, index) => (
                <details className="pdp-accordion" key={`${policy.title}-${index}`}>
                  <summary>
                    <span className="pdp-policy-icon"><PolicyIcon title={policy.title || ""} /></span>
                    <span className="pdp-policy-title">{policy.title || "Policy details"}</span>
                  </summary>
                  <p>{policy.content}</p>
                </details>
              ))}
            </div>
          </section>
        )}

        <section className="pdp-panel" id="product-details">
          <h2>Product details</h2>
          {product.longDescription && <p className="pdp-long-description">{product.longDescription}</p>}
          {infoRows.length > 0 && (
            <dl className="pdp-spec-grid">
              {infoRows.map(([label, value]) => <div className="pdp-spec" key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
              <div className="pdp-spec"><dt>Product ID</dt><dd><code>{product.id || id}</code></dd></div>
            </dl>
          )}
          {product.bullets.length > 0 && (
            <>
              <h3 className="pdp-subheading">About this item</h3>
              <ul className="pdp-bullets">
                {product.bullets.map((bullet, index) => <li key={`${bullet}-${index}`}>{bullet}</li>)}
              </ul>
            </>
          )}
          {legalRows.length > 0 && (
            <>
              <h3 className="pdp-subheading">Manufacturer information</h3>
              <dl className="pdp-spec-grid">
                {legalRows.map(([label, value]) => <div className="pdp-spec" key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
              </dl>
            </>
          )}
          {tags.length > 0 && <div className="pdp-tags" aria-label="Product tags">{tags.map((tag) => <span key={tag}>{tag}</span>)}</div>}
        </section>

        <ProductReviews key={product.id || id} productId={product.id || id} onSummaryChange={updateReviewSummary} />

        {product.faqs.length > 0 && (
          <section className="pdp-panel" id="faq">
            <h2>Frequently asked questions</h2>
            <div className="pdp-accordion-list">
              {product.faqs.map((faq, index) => (
                <details className="pdp-accordion" key={`${faq.title}-${index}`}>
                  <summary>{faq.title || "Question"}</summary>
                  <p>{faq.content}</p>
                </details>
              ))}
            </div>
          </section>
        )}

        {videoUrl && (
          <section className="pdp-panel pdp-video-panel">
            <h2>Product video</h2>
            <video
              className="pdp-video-player"
              src={videoUrl}
              controls
              playsInline
              preload="metadata"
              aria-label={`${product.name} product video`}
            >
              Your browser does not support embedded video.
            </video>
            <a href={videoUrl} target="_blank" rel="noreferrer">Watch product video <span aria-hidden="true">↗</span></a>
          </section>
        )}

        {product.related.length > 0 && (
          <section className="pdp-panel" id="related-products">
            <h2>Related products</h2>
            <div className="pdp-related-grid">
              {product.related.map((related) => (
                <Link className="pdp-related-card" to={productUrl(related)} key={related.id}>
                  <div className="pdp-related-image">
                    {related.image ? <img src={related.image} alt="" loading="lazy" /> : <span>{related.name.charAt(0)}</span>}
                  </div>
                  <div className="pdp-related-name">{related.name}</div>
                  {related.brand && <div className="pdp-related-brand">{related.brand}</div>}
                  {[related.category, related.parentSubCategory, related.subCategory].filter(Boolean).length > 0 && (
                    <div className="pdp-related-brand">{[related.category, related.parentSubCategory, related.subCategory].filter(Boolean).join(" › ")}</div>
                  )}
                  <div className="pdp-related-price">{money(related.price)}</div>
                  {pricing(related.price, related.mrp).mrp > 0 && (
                    <div className="pdp-related-brand">
                      M.R.P. <s>{money(related.mrp)}</s> · {pricing(related.price, related.mrp).off}% off
                    </div>
                  )}
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>

      {zoomOpen && activeImage && (
        <div className="pdp-zoom-overlay" role="presentation" onClick={() => setZoomOpen(false)}>
          <section className="pdp-zoom-dialog" role="dialog" aria-modal="true" aria-label={`${product.name} image viewer`} onClick={(event) => event.stopPropagation()}>
            <button className="pdp-zoom-close" type="button" onClick={() => setZoomOpen(false)} aria-label="Close image viewer">
              <FaTimes aria-hidden="true" />
            </button>
            <div
              className="pdp-zoom-image-wrap"
              onWheel={(event) => {
                event.preventDefault();
                setZoomLevel((level) => Math.min(3, Math.max(1, level + (event.deltaY < 0 ? 0.2 : -0.2))));
              }}
            >
              <img src={activeImage} alt={product.name} style={{ transform: `scale(${zoomLevel})` }} />
            </div>
            <div className="pdp-zoom-controls" aria-label="Image zoom controls">
              <button type="button" onClick={() => setZoomLevel((level) => Math.max(1, level - 0.25))} aria-label="Zoom out">
                <FaSearchMinus aria-hidden="true" />
              </button>
              <span>{Math.round(zoomLevel * 100)}%</span>
              <button type="button" onClick={() => setZoomLevel((level) => Math.min(3, level + 0.25))} aria-label="Zoom in">
                <FaSearchPlus aria-hidden="true" />
              </button>
              <button type="button" onClick={() => setZoomLevel(1)} aria-label="Reset zoom">
                <FaRedoAlt aria-hidden="true" />
              </button>
            </div>
          </section>
        </div>
      )}

      {quoteOpen && <QuoteRequestModal product={quoteProduct} onClose={() => setQuoteProductId("")} />}
      <MobileOtpLogin
        open={otpOpen}
        title="Login to buy this product"
        onClose={() => setOtpOpen(false)}
        onSuccess={() => {
          setOtpOpen(false);
          handleCartAction(pendingBuyNow);
        }}
      />
    </main>
  );
};

export default ProductDetails;
