import { useEffect, useMemo, useState } from "react";
import { FaArrowLeft, FaArrowRight, FaShareAlt, FaStar } from "react-icons/fa";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import landingPageService from "../../../services/landingPageService";

const get = (item, ...keys) => {
  for (const k of keys) if (item?.[k] !== undefined && item?.[k] !== null) return item[k];
  return "";
};
const list = (v) => (Array.isArray(v) ? v : []);

function Stars({ value, size = 16 }) {
  return (
    <span aria-label={`${value} out of 5`} style={{ display: "inline-flex", gap: 2 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <FaStar key={n} size={size} color={n <= Math.round(value) ? "#f5a623" : "#c9ccd1"} />
      ))}
    </span>
  );
}

function ReviewForm({ slug, disabled, onPosted, accent }) {
  const [form, setForm] = useState({ name: "", title: "", comment: "", rating: 5 });
  const [images, setImages] = useState([]);
  const [video, setVideo] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const pickImages = (e) => {
    const files = Array.from(e.target.files || []).slice(0, 4);
    if (files.some((f) => f.size > 5 * 1024 * 1024)) return setMsg("Each photo must be under 5 MB.");
    setMsg("");
    setImages(files);
  };
  const pickVideo = (e) => {
    const f = e.target.files?.[0];
    if (f && f.size > 20 * 1024 * 1024) return setMsg("Video must be under 20 MB.");
    setMsg("");
    setVideo(f || null);
  };

  const submit = async () => {
    if (!form.name.trim() || !form.comment.trim()) return setMsg("Add your name and a short review.");
    setBusy(true);
    setMsg("");
    try {
      const imageUrls = [];
      for (const f of images) imageUrls.push(await landingPageService.uploadReviewMedia(f));
      const videoUrl = video ? await landingPageService.uploadReviewMedia(video) : null;
      const payload = {
        ReviewerName: form.name.trim(),
        Rating: form.rating,
        Title: form.title.trim(),
        Comment: form.comment.trim(),
        ImageUrls: imageUrls,
        VideoUrl: videoUrl,
      };
      await landingPageService.addReview(slug, payload);
      onPosted({ ...payload, CreatedAt: new Date().toISOString() });
      setForm({ name: "", title: "", comment: "", rating: 5 });
      setImages([]);
      setVideo(null);
      setMsg("Thanks! Your review was posted.");
    } catch (err) {
      setMsg(err.response?.data?.message || "Could not post your review. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="lp-form">
      <h3>Write a review</h3>
      <div role="radiogroup" aria-label="Your rating" style={{ display: "flex", gap: 6 }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={form.rating === n} aria-label={`${n} stars`}
            className="lp-star" onClick={() => setForm({ ...form, rating: n })}>
            <FaStar size={26} color={n <= form.rating ? "#f5a623" : "#c9ccd1"} />
          </button>
        ))}
      </div>
      <input placeholder="Your name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      <input placeholder="Review title (optional)" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
      <textarea rows={4} placeholder="How was the product?" value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} />
      <label className="lp-file">Add photos (up to 4)
        <input type="file" accept="image/*" multiple onChange={pickImages} />
      </label>
      {images.length > 0 && <small>{images.length} photo(s) selected</small>}
      <label className="lp-file">Add a video (one, up to 20 MB)
        <input type="file" accept="video/*" onChange={pickVideo} />
      </label>
      {video && <small>{video.name}</small>}
      <button type="button" className="lp-btn" style={{ background: accent }} disabled={busy || disabled} onClick={submit}>
        {busy ? "Posting..." : disabled ? "Reviews are off in preview" : "Post review"}
      </button>
      {msg && <p role="status" style={{ margin: 0, fontSize: 14 }}>{msg}</p>}
    </div>
  );
}

export default function SharedLandingPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const previewMode = searchParams.get("preview") === "1";
  const [page, setPage] = useState(null);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [galleryIdx, setGalleryIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [newReviews, setNewReviews] = useState([]);

  useEffect(() => {
    let live = true;
    setLoading(true);
    const req = previewMode
      ? Promise.resolve().then(() => {
          const d = localStorage.getItem(`landing-page-preview:${slug}`);
          if (!d) throw new Error("No local preview is available. Open Preview from the landing-page editor.");
          return JSON.parse(d);
        })
      : landingPageService.getPublished(slug);
    req
      .then((r) => {
        if (!r || (!previewMode && get(r, "IsPublished", "isPublished") === false)) throw new Error("This landing page is not available.");
        if (live) { setPage(r); setActive(0); setError(""); }
      })
      .catch((e) => {
        console.error("Failed to load landing page:", e);
        if (live) setError(e.response?.status === 404 ? "This landing page could not be found." : e.message || "Unable to load this landing page.");
      })
      .finally(() => live && setLoading(false));
    return () => { live = false; };
  }, [previewMode, slug]);

  const slides = useMemo(
    () => list(get(page, "Slides", "slides")).filter((s) => get(s, "ImageUrl", "imageUrl"))
      .sort((a, b) => Number(get(a, "SortOrder", "sortOrder") || 0) - Number(get(b, "SortOrder", "sortOrder") || 0)),
    [page]
  );
  const contents = list(get(page, "ProductContents", "productContents"));
  const primary = slides.find((s) => get(s, "ProductId", "productId"));
  const productId = get(primary, "ProductId", "productId");
  const content = contents.find((c) => String(get(c, "ProductId", "productId")) === String(productId)) || contents[0];

  useEffect(() => {
    if (slides.length < 2 || paused) return undefined;
    const t = setInterval(() => setActive((c) => (c + 1) % slides.length), 5000);
    return () => clearInterval(t);
  }, [slides.length, paused]);

  const go = (d) => setActive((c) => (c + d + slides.length) % slides.length);

  const buy = (slide) => {
    const id = get(slide, "ProductId", "productId") || productId;
    navigate(id ? `/checkout?productId=${encodeURIComponent(String(id))}` : "/products");
  };

  const share = async () => {
    const data = { title: get(page, "Title", "title"), url: window.location.href };
    try {
      if (navigator.share) return await navigator.share(data);
      await navigator.clipboard.writeText(data.url);
      setNotice("Link copied.");
    } catch (e) {
      if (e.name !== "AbortError") setNotice(`Copy this link: ${data.url}`);
    }
  };

  if (loading) return <div style={{ minHeight: "60vh", display: "grid", placeItems: "center" }}>Loading...</div>;
  if (error || !page || slides.length === 0)
    return (
      <main style={{ minHeight: "60vh", display: "grid", placeItems: "center", padding: 24, textAlign: "center" }}>
        <div><h1>Page unavailable</h1><p>{error || "This landing page has no slides with images yet."}</p></div>
      </main>
    );

  const bg = get(page, "BackgroundColor", "backgroundColor") || "#f5f5f7";
  const ink = get(page, "TextColor", "textColor") || "#1d1d1f";
  const accent = get(page, "ButtonColor", "buttonColor") || "#0071e3";

  const gallery = [...new Set([
    ...list(get(content, "GalleryImages", "galleryImages")).filter((u) => typeof u === "string" && u.trim()),
    ...slides.map((s) => get(s, "ImageUrl", "imageUrl")),
  ])];
  const features = String(get(content, "Description", "description") || "").split("\n").map((l) => l.trim()).filter(Boolean);
  const videoUrl = get(content, "VideoUrl", "videoUrl");
  const highlights = list(get(content, "Highlights", "highlights"));
  const sections = list(get(content, "Sections", "sections"));
  const policies = sections
    .filter((section) => String(get(section, "Type", "type") || "").toLowerCase() === "policy")
    .map((section) => ({ title: get(section, "Title", "title"), content: get(section, "Content", "content") }))
    .filter((item) => item.title || item.content);
  const faqs = sections
    .filter((section) => String(get(section, "Type", "type") || "").toLowerCase() === "faq")
    .map((section) => ({ title: get(section, "Title", "title"), content: get(section, "Content", "content") }))
    .filter((item) => item.title || item.content);
  const reviews = [...newReviews, ...list(get(page, "Reviews", "reviews"))];
  const avg = reviews.length ? reviews.reduce((s, r) => s + Number(get(r, "Rating", "rating") || 0), 0) / reviews.length : 0;
  const slide = slides[active];

  return (
    <main className="lp" style={{ "--bg": bg, "--ink": ink, "--accent": accent }}>
      <style>{css}</style>

      <div className="lp-bar">
        <a href="/">← Store</a>
        <button type="button" onClick={share}><FaShareAlt /> Share</button>
      </div>
      {notice && <p role="status" className="lp-notice">{notice}</p>}

      <section className="lp-hero" aria-roledescription="carousel" aria-label="Product slideshow"
        onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
        {slides.map((s, i) => (
          <img key={i} src={get(s, "ImageUrl", "imageUrl")} alt={get(s, "ImageAlt", "imageAlt") || get(s, "Title", "title")}
            className={i === active ? "on" : ""}
            style={{ objectFit: get(s, "ImageFit", "imageFit") === "contain" ? "contain" : "cover" }} />
        ))}
        <div className="lp-cap">
          <h1>{get(slide, "Title", "title") || get(page, "Title", "title")}</h1>
          {get(slide, "Description", "description") && <p>{get(slide, "Description", "description")}</p>}
          <button type="button" className="lp-btn" style={{ background: accent }} onClick={() => buy(slide)}>
            {get(slide, "ButtonLabel", "buttonLabel") || "Buy now"}
          </button>
        </div>
        {slides.length > 1 && (
          <>
            <button type="button" className="lp-nav l" aria-label="Previous slide" onClick={() => go(-1)}><FaArrowLeft /></button>
            <button type="button" className="lp-nav r" aria-label="Next slide" onClick={() => go(1)}><FaArrowRight /></button>
            <div className="lp-dots">
              {slides.map((_, i) => (
                <button key={i} type="button" aria-label={`Slide ${i + 1}`} aria-current={i === active} onClick={() => setActive(i)} className={i === active ? "on" : ""} />
              ))}
            </div>
          </>
        )}
      </section>

      <section className="lp-wrap lp-product">
        <div>
          <img className="lp-main" src={gallery[galleryIdx] || gallery[0]} alt={`Product view ${galleryIdx + 1}`} />
          {gallery.length > 1 && (
            <div className="lp-thumbs">
              {gallery.map((u, i) => (
                <button key={u + i} type="button" aria-label={`Show image ${i + 1}`} aria-pressed={i === galleryIdx}
                  onClick={() => setGalleryIdx(i)} className={i === galleryIdx ? "on" : ""}>
                  <img src={u} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>
        <div>
          <h2>{get(page, "Title", "title")}</h2>
          {reviews.length > 0 && (
            <p className="lp-rate"><Stars value={avg} /> {avg.toFixed(1)} from {reviews.length} review{reviews.length > 1 ? "s" : ""}</p>
          )}
          {features.length > 0 && (
            <ul className="lp-features">
              {features.map((f, i) => {
                const [head, ...rest] = f.split(":");
                return rest.length ? <li key={i}><strong>{head}</strong><span>{rest.join(":").trim()}</span></li> : <li key={i}><span>{f}</span></li>;
              })}
            </ul>
          )}
          <button type="button" className="lp-btn" style={{ background: accent }} onClick={() => buy(primary)}>Buy now</button>
        </div>
      </section>

      {videoUrl && (
        <section className="lp-wrap">
          <video controls preload="metadata" src={videoUrl} className="lp-video">Your browser does not support video.</video>
        </section>
      )}

      {highlights.length > 0 && (
        <section className="lp-wrap lp-hl">
          {highlights.map((h, i) => <div key={i}>✓ {typeof h === "string" ? h : get(h, "Title", "title", "Name", "name")}</div>)}
        </section>
      )}

      {sections.length > 0 && (
        <section className="lp-wrap lp-sections">
          {sections
            .filter((section) => !["policy", "faq"].includes(String(get(section, "Type", "type") || "").toLowerCase()))
            .map((s, i) => (
              <article key={i}><h3>{get(s, "Title", "title")}</h3><p>{get(s, "Content", "content")}</p></article>
            ))}
        </section>
      )}

      {faqs.length > 0 && (
        <section className="lp-wrap lp-info">
          <h2>Frequently asked questions</h2>
          <div className="lp-accordion">
            {faqs.map((faq, i) => (
              <details key={`${faq.title}-${i}`}>
                <summary>{faq.title || "Question"}</summary>
                <p>{faq.content}</p>
              </details>
            ))}
          </div>
        </section>
      )}

      {policies.length > 0 && (
        <section className="lp-wrap lp-info">
          <h2>Shipping, returns and warranty</h2>
          <div className="lp-accordion">
            {policies.map((policy, i) => (
              <details key={`${policy.title}-${i}`}>
                <summary>{policy.title || "Policy"}</summary>
                <p>{policy.content}</p>
              </details>
            ))}
          </div>
        </section>
      )}

      <section className="lp-wrap lp-reviews" aria-label="Customer reviews">
        <h2>Customer reviews</h2>
        <div className="lp-rgrid">
          <div>
            {reviews.length === 0 && <p>No reviews yet. Be the first to share your experience.</p>}
            {reviews.map((r, i) => {
              const imgs = list(get(r, "ImageUrls", "imageUrls"));
              const vid = get(r, "VideoUrl", "videoUrl");
              return (
                <article key={i} className="lp-review">
                  <Stars value={Number(get(r, "Rating", "rating") || 0)} />
                  <h4>{get(r, "Title", "title")}</h4>
                  <p>{get(r, "Comment", "comment", "Review", "review")}</p>
                  <small>{get(r, "ReviewerName", "reviewerName", "Name", "name") || "Customer"}</small>
                  {imgs.length > 0 && <div className="lp-rimgs">{imgs.map((u, k) => <a key={k} href={u} target="_blank" rel="noreferrer"><img src={u} alt={`Review photo ${k + 1}`} /></a>)}</div>}
                  {vid && <video controls preload="metadata" src={vid} className="lp-rvideo" />}
                </article>
              );
            })}
          </div>
          <ReviewForm slug={slug} disabled={previewMode} accent={accent} onPosted={(r) => setNewReviews((p) => [r, ...p])} />
        </div>
      </section>

      <div className="lp-sticky"><span>{get(page, "Title", "title")}</span><button type="button" className="lp-btn" style={{ background: accent }} onClick={() => buy(primary)}>Buy now</button></div>
    </main>
  );
}

const css = `
.lp{background:var(--bg);color:var(--ink);padding-bottom:84px}
.lp *{box-sizing:border-box}
.lp-bar{max-width:1280px;margin:0 auto;padding:16px 20px;display:flex;justify-content:space-between;align-items:center}
.lp-bar a{color:var(--ink);font-weight:600;text-decoration:none}
.lp-bar button{display:inline-flex;gap:8px;align-items:center;background:none;border:1px solid color-mix(in srgb,var(--ink) 25%,transparent);color:var(--ink);border-radius:999px;padding:8px 14px;cursor:pointer;font:inherit}
.lp-notice{text-align:right;max-width:1280px;margin:0 auto;padding:0 20px;font-size:13px}
.lp-hero{position:relative;max-width:1280px;margin:0 auto;aspect-ratio:16/8;min-height:300px;max-height:640px;overflow:hidden;border-radius:20px;background:#111}
.lp-hero>img{position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity .7s ease}
.lp-hero>img.on{opacity:1}
.lp-cap{position:absolute;left:0;right:0;bottom:0;padding:clamp(20px,4vw,48px);color:#fff;background:linear-gradient(transparent,rgba(0,0,0,.72));display:grid;gap:10px;justify-items:start}
.lp-cap h1{margin:0;font-size:clamp(24px,4vw,46px);line-height:1.1;letter-spacing:-.03em;max-width:760px}
.lp-cap p{margin:0;max-width:620px;opacity:.9;font-size:clamp(14px,1.6vw,18px)}
.lp-nav{position:absolute;top:50%;transform:translateY(-50%);width:40px;height:40px;border-radius:50%;border:0;background:rgba(255,255,255,.85);cursor:pointer;display:grid;place-items:center}
.lp-nav.l{left:14px}.lp-nav.r{right:14px}
.lp-dots{position:absolute;right:20px;bottom:20px;display:flex;gap:8px}
.lp-dots button{width:9px;height:9px;border-radius:999px;border:0;background:rgba(255,255,255,.55);cursor:pointer;padding:0;transition:width .2s}
.lp-dots button.on{width:24px;background:#fff}
.lp-btn{border:0;border-radius:999px;padding:12px 26px;color:#fff;font:inherit;font-weight:650;cursor:pointer}
.lp-btn:disabled{opacity:.6;cursor:not-allowed}
.lp-wrap{max-width:1180px;margin:0 auto;padding:48px 20px 0}
.lp-product{display:grid;grid-template-columns:1.1fr 1fr;gap:clamp(24px,4vw,56px);align-items:start}
.lp-main{width:100%;aspect-ratio:1;object-fit:cover;border-radius:16px;background:color-mix(in srgb,var(--ink) 6%,transparent)}
.lp-thumbs{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}
.lp-thumbs button{padding:2px;border:2px solid transparent;border-radius:10px;background:none;cursor:pointer}
.lp-thumbs button.on{border-color:var(--accent)}
.lp-thumbs img{display:block;width:64px;height:64px;object-fit:cover;border-radius:7px}
.lp-product h2{font-size:clamp(22px,2.6vw,32px);line-height:1.2;margin:0 0 12px;letter-spacing:-.02em}
.lp-rate{display:flex;gap:8px;align-items:center;margin:0 0 16px;font-size:14px}
.lp-features{list-style:none;padding:0;margin:0 0 24px;display:grid;gap:12px}
.lp-features li{display:grid;gap:2px;padding-left:14px;border-left:3px solid var(--accent);line-height:1.5}
.lp-features span{opacity:.82}
.lp-video{width:100%;max-height:560px;border-radius:16px;background:#000}
.lp-hl{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}
.lp-hl div{padding:16px;border-radius:12px;background:color-mix(in srgb,var(--ink) 6%,transparent)}
.lp-sections article{padding:18px 0;border-top:1px solid color-mix(in srgb,var(--ink) 15%,transparent)}
.lp-sections h3{margin:0 0 6px}.lp-sections p{margin:0;white-space:pre-line;line-height:1.7}
.lp-info h2{margin:0 0 16px}
.lp-accordion{border-top:1px solid color-mix(in srgb,var(--ink) 15%,transparent)}
.lp-accordion details{border-bottom:1px solid color-mix(in srgb,var(--ink) 15%,transparent)}
.lp-accordion summary{cursor:pointer;padding:18px 0;font-weight:700;list-style:none}
.lp-accordion summary::-webkit-details-marker{display:none}
.lp-accordion summary::after{content:"+";float:right;font-size:20px;line-height:1}
.lp-accordion details[open] summary::after{content:"-"}
.lp-accordion p{margin:0;padding:0 32px 18px 0;white-space:pre-line;opacity:.78;line-height:1.7}
.lp-reviews h2{margin:0 0 20px}
.lp-rgrid{display:grid;grid-template-columns:1.3fr 1fr;gap:32px;align-items:start}
.lp-review{padding:18px 0;border-top:1px solid color-mix(in srgb,var(--ink) 15%,transparent);display:grid;gap:6px}
.lp-review h4{margin:0}.lp-review p{margin:0;line-height:1.6}
.lp-rimgs{display:flex;gap:8px;flex-wrap:wrap}
.lp-rimgs img{width:84px;height:84px;object-fit:cover;border-radius:8px;display:block}
.lp-rvideo{width:100%;max-width:360px;border-radius:10px;background:#000}
.lp-form{display:grid;gap:12px;padding:20px;border-radius:16px;background:color-mix(in srgb,var(--ink) 6%,transparent)}
.lp-form h3{margin:0}
.lp-form input:not([type=file]),.lp-form textarea{width:100%;padding:10px 12px;border-radius:10px;border:1px solid color-mix(in srgb,var(--ink) 25%,transparent);font:inherit;background:#fff;color:#1d1d1f}
.lp-star{background:none;border:0;padding:0;cursor:pointer}
.lp-file{display:grid;gap:6px;font-size:14px}
.lp-sticky{position:fixed;left:0;right:0;bottom:0;z-index:20;display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 20px;background:var(--bg);border-top:1px solid color-mix(in srgb,var(--ink) 15%,transparent)}
.lp-sticky span{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
@media(max-width:820px){.lp-product,.lp-rgrid{grid-template-columns:1fr}.lp-hero{aspect-ratio:4/5;border-radius:0}}
@media(prefers-reduced-motion:reduce){.lp-hero>img{transition:none}}
`;