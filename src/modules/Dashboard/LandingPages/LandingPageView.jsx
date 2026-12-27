// src/modules/Dashboard/LandingPages/LandingPageView.jsx   (route: /p/:slug - must be PUBLIC, outside auth/admin layout)
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import landingPageService from "../../../services/landingPageService";
import productService from "../../../services/productService";
import LandingPageRenderer from "./LandingPageRenderer";
import {
  clip,
  hydrateCampaignPage,
  mapProductForLanding,
  matchCatalogueProduct,
  mergeProduct,
  normalizePublic,
  productFromPage,
} from "./landingPageModel";
import MobileOtpLogin from "../../Auth/MobileOtpLogin";
import { isLoggedIn } from "../../../config/otp";
import "./LandingPageView.css";

const MB = 1024 * 1024;

const gid = (value) => String(value ?? "").toLowerCase();
const apiMessage = (error, fallback) => {
  const data = error?.response?.data;
  return data?.message || (data?.errors && Object.values(data.errors).flat()[0]) || error?.message || fallback;
};

/* ------------------------------------------------------------------ stars */
function Stars({ value, size = 18 }) {
  const rounded = Math.round(value * 2) / 2;
  return (
    <span className="lp-stars" role="img" aria-label={`${value.toFixed(1)} out of 5 stars`} style={{ fontSize: size }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={n <= rounded ? "on" : n - 0.5 === rounded ? "half" : ""}>★</span>
      ))}
    </span>
  );
}

function RatingSummary({ rating }) {
  if (!rating || !rating.count) return <span className="lp-muted">No reviews yet</span>;
  return (
    <a className="lp-rating-inline" href="#reviews" style={{ color: "inherit", textDecoration: "none" }}>
      <Stars value={rating.avg} size={16} />
      <strong>{rating.avg.toFixed(1)}</strong>
      <span className="lp-muted">({rating.count} {rating.count === 1 ? "review" : "reviews"})</span>
    </a>
  );
}

/* ------------------------------------------------------------ review form */
function ReviewForm({ slug, productId, disabled, onPosted }) {
  const [name, setName] = useState("");
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState("");
  const [images, setImages] = useState([]);
  const [videoUrl, setVideoUrl] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const addImages = async (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    if (images.length + files.length > 5) return setError("You can add up to 5 photos.");
    if (files.some((f) => !f.type.startsWith("image/") || f.size > 5 * MB)) return setError("Photos must be images up to 5 MB each.");
    setError(""); setBusy("images");
    try {
      const urls = await Promise.all(files.map((f) => landingPageService.uploadReviewMedia(f)));
      setImages((current) => [...current, ...urls]);
    } catch (e) { setError(apiMessage(e, "Photo upload failed.")); } finally { setBusy(""); }
  };

  const addVideo = async (file) => {
    if (!file) return;
    if (!file.type.startsWith("video/") || file.size > 20 * MB) return setError("Video must be MP4/WebM/MOV up to 20 MB.");
    setError(""); setBusy("video");
    try { setVideoUrl(await landingPageService.uploadReviewMedia(file)); }
    catch (e) { setError(apiMessage(e, "Video upload failed.")); } finally { setBusy(""); }
  };

  const submit = async (event) => {
    event.preventDefault();
    setError(""); setDone("");
    if (!rating) return setError("Choose a star rating.");
    try {
      setBusy("submit");
      await landingPageService.addReview(slug, {
        ProductId: productId, ReviewerName: name.trim(), Rating: rating,
        Comment: comment.trim(), ImageUrls: images, VideoUrl: videoUrl || null,
      });
      setName(""); setRating(0); setComment(""); setImages([]); setVideoUrl("");
      setDone("Thanks! Your review is live.");
      onPosted();
    } catch (e) { setError(apiMessage(e, "Could not post your review.")); } finally { setBusy(""); }
  };

  return (
    <form className="lp-review-form" onSubmit={submit}>
      <h4>Write a review</h4>
      {disabled && <p className="lp-muted">Reviews are disabled in preview mode.</p>}
      <fieldset disabled={disabled || busy === "submit"}>
        <div className="lp-star-input" role="radiogroup" aria-label="Your rating">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? "s" : ""}`}
              className={n <= (hover || rating) ? "on" : ""}
              onMouseEnter={() => setHover(n)} onMouseLeave={() => setHover(0)} onClick={() => setRating(n)}
            >★</button>
          ))}
        </div>
        <label>Your name
          <input required minLength={2} maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>Your review
          <textarea rows={3} maxLength={2000} value={comment} onChange={(e) => setComment(e.target.value)} />
        </label>
        <label>Photos (up to 5)
          <input type="file" accept="image/*" multiple disabled={Boolean(busy)} onChange={(e) => { addImages(e.target.files); e.target.value = ""; }} />
        </label>
        {images.length > 0 && (
          <div className="lp-thumbs">
            {images.map((url, i) => (
              <div key={url}>
                <img src={url} alt={`Your photo ${i + 1}`} />
                <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => setImages(images.filter((_, n) => n !== i))}>×</button>
              </div>
            ))}
          </div>
        )}
        <label>Video (one, up to 20 MB)
          <input type="file" accept="video/*" disabled={Boolean(busy)} onChange={(e) => { addVideo(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        {videoUrl && (
          <div className="lp-video-added">
            <video src={videoUrl} controls preload="metadata" />
            <button type="button" onClick={() => setVideoUrl("")}>Remove video</button>
          </div>
        )}
        {busy === "images" && <p role="status" className="lp-muted">Uploading photos…</p>}
        {busy === "video" && <p role="status" className="lp-muted">Uploading video…</p>}
        {error && <p role="alert" className="lp-error">{error}</p>}
        {done && <p role="status" className="lp-ok">{done}</p>}
        <button className="lp-btn" type="submit" disabled={Boolean(busy)}>
          {busy === "submit" ? "Posting…" : "Post review"}
        </button>
      </fieldset>
    </form>
  );
}

/* ------------------------------------------------------- reviews section */
function ReviewsSection({ slug, productId, rating, reviews, preview, onPosted }) {
  return (
    <div className="lp-reviews">
      <h2>Customer reviews</h2>
      {rating?.count > 0 && <div style={{ marginBottom: 24 }}><RatingSummary rating={rating} /></div>}
      <div className="lp-reviews-grid">
        <div>
          {reviews.length === 0 && <p className="lp-muted">Be the first to review this product.</p>}
          {reviews.map((r) => (
            <article key={r.id} className="lp-review">
              <div className="lp-review-top">
                <Stars value={r.rating} size={15} /><strong>{r.name}</strong>
                {r.date && <time className="lp-muted" dateTime={r.date}>{new Date(r.date).toLocaleDateString()}</time>}
              </div>
              {r.comment && <p>{r.comment}</p>}
              {r.images.length > 0 && (
                <div className="lp-thumbs">
                  {r.images.map((url, i) => <a key={i} href={url} target="_blank" rel="noreferrer"><img src={url} alt={`Photo from ${r.name}`} /></a>)}
                </div>
              )}
              {r.videoUrl && <video className="lp-review-video" src={r.videoUrl} controls preload="metadata" playsInline />}
            </article>
          ))}
        </div>
        <ReviewForm slug={slug} productId={productId} disabled={preview} onPosted={onPosted} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------- page */
export default function LandingPageView() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const preview = params.get("preview") === "1";
  const [data, setData] = useState(null);       // { page, ratings, reviews }
  const [product, setProduct] = useState(null); // live product: price, colours, sizes, stock
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [otpOpen, setOtpOpen] = useState(false);
  const [pendingBuyTo, setPendingBuyTo] = useState("");

  const load = useCallback(async () => {
    try {
      let raw;
      if (preview) {
        raw = JSON.parse(localStorage.getItem(`landing-page-preview:${slug}`) || "null");
        if (!raw) throw new Error("Nothing to preview. Open the preview from the editor again.");
      } else {
        raw = await landingPageService.getPublished(slug);
      }
      setData(normalizePublic(raw));
      setError("");
    } catch (e) {
      setError(e?.response?.status === 404 ? "This page isn't available." : apiMessage(e, "We couldn't load this page."));
    } finally {
      setLoading(false);
    }
  }, [slug, preview]);

  useEffect(() => { void Promise.resolve().then(load); }, [load]);

  const page = data?.page;
  const savedProductId = page?.productId;

  // live product data (price, variations, stock). Campaign pages may have no saved product id,
  // so fall back to the matching catalogue product.
  useEffect(() => {
    if (!page) return undefined;
    let active = true;

    const loadProduct = async () => {
      const tryProduct = async (id) => {
        if (!id) return null;
        try {
          const raw = await landingPageService.getProduct(id);
          return raw ? mapProductForLanding(raw) : null;
        } catch {
          return null;
        }
      };

      let live = await tryProduct(savedProductId);
      if (!live) {
        try {
          const catalogue = await productService.getProducts();
          const match = matchCatalogueProduct(page, catalogue);
          live = match ? (await tryProduct(match.id)) || match : null;
        } catch {
          live = null;
        }
      }
      if (active) setProduct(live);
    };

    void loadProduct();
    return () => { active = false; };
  }, [page, savedProductId]);

  const shownProduct = useMemo(
    () => (product ? mergeProduct(product, productFromPage({ ...page, productId: product.id })) : page?.productId ? productFromPage(page) : null),
    [page, product]
  );
  const campaignPage = useMemo(() => hydrateCampaignPage(page, shownProduct), [page, shownProduct]);
  const productId = shownProduct?.id || campaignPage?.productId || "";

  // browser tab title and search description
  useEffect(() => {
    if (!page) return;
    document.title = clip(shownProduct?.name || page.title, 99);
    if (page.description) {
      let meta = document.querySelector('meta[name="description"]');
      if (!meta) { meta = document.createElement("meta"); meta.name = "description"; document.head.appendChild(meta); }
      meta.content = clip(page.description, 160);
    }
  }, [page, shownProduct]);

  // Where "Buy now" goes. Checkout receives the product and, for variations, the chosen variant.
  const getBuyTo = useCallback((variant) => {
    const base = `/checkout?productId=${encodeURIComponent(productId)}`;
    return variant?.id ? `${base}&variantId=${encodeURIComponent(variant.id)}` : base;
  }, [productId]);

  const handleBuy = useCallback((variant) => {
    const to = getBuyTo(variant);
    if (!productId) return;
    if (!isLoggedIn()) {
      setPendingBuyTo(to);
      setOtpOpen(true);
      return;
    }
    navigate(to);
  }, [getBuyTo, navigate, productId]);

  if (loading) return <main className="lp-state">Loading…</main>;
  if (error) return <main className="lp-state" role="alert">{error}</main>;

  const key = gid(productId);
  const rating = data.ratings[key] || Object.values(data.ratings)[0];

  return (
    <div className="lp-root">
      {preview && <div className="lp-preview-bar">Preview of your unsaved draft</div>}
      <LandingPageRenderer
        page={campaignPage}
        product={shownProduct}
        getBuyTo={getBuyTo}
        onBuy={handleBuy}
        ratingSlot={productId ? <RatingSummary rating={rating} /> : null}
        reviewsSlot={productId ? (
          <ReviewsSection
            slug={slug}
            productId={productId}
            rating={rating}
            reviews={data.reviews.filter((r) => !key || r.productId === key || r.productId === gid(savedProductId))}
            preview={preview}
            onPosted={load}
          />
        ) : null}
      />
      <MobileOtpLogin
        open={otpOpen}
        title="Login to buy this product"
        onClose={() => setOtpOpen(false)}
        onSuccess={() => {
          setOtpOpen(false);
          if (pendingBuyTo) navigate(pendingBuyTo);
        }}
      />
    </div>
  );
}