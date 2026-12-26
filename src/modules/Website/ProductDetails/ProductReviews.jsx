import { useEffect, useState } from "react";
import { FaSearchPlus, FaStar, FaTimes } from "react-icons/fa";
import productService from "../../../services/productService";
import landingPageService from "../../../services/landingPageService";

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const MAX_VIDEO_SIZE = 20 * 1024 * 1024;

const getErrorMessage = (error, fallback) =>
  error.response?.data?.message ?? error.response?.data?.Message ?? error.message ?? fallback;

function ReviewPhoto({ url, alt, onZoom }) {
  return (
    <button
      className="pdp-review-photo"
      type="button"
      aria-label={`Zoom ${alt}`}
      onClick={() => onZoom(url)}
    >
      <img src={url} alt={alt} loading="lazy" />
      <span aria-hidden="true"><FaSearchPlus /></span>
    </button>
  );
}

function ProductReviewForm({ productId, onPosted, onZoomImage }) {
  const [name, setName] = useState("");
  const [rating, setRating] = useState(0);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [comment, setComment] = useState("");
  const [imageUrls, setImageUrls] = useState([]);
  const [videoUrl, setVideoUrl] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const addImages = async (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    if (imageUrls.length + files.length > 5) {
      setError("You can add up to 5 photos.");
      return;
    }
    if (files.some((file) => !file.type.startsWith("image/") || file.size > MAX_IMAGE_SIZE)) {
      setError("Photos must be images up to 5 MB each.");
      return;
    }

    setError("");
    setBusy("images");
    try {
      const uploaded = await Promise.all(files.map((file) => landingPageService.uploadReviewMedia(file)));
      setImageUrls((current) => [...current, ...uploaded]);
    } catch (uploadError) {
      setError(getErrorMessage(uploadError, "Photo upload failed."));
    } finally {
      setBusy("");
    }
  };

  const addVideo = async (file) => {
    if (!file) return;
    if (!file.type.startsWith("video/") || file.size > MAX_VIDEO_SIZE) {
      setError("Video must be up to 20 MB.");
      return;
    }

    setError("");
    setBusy("video");
    try {
      setVideoUrl(await landingPageService.uploadReviewMedia(file));
    } catch (uploadError) {
      setError(getErrorMessage(uploadError, "Video upload failed."));
    } finally {
      setBusy("");
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (!rating) {
      setError("Choose a star rating.");
      return;
    }
    if (name.trim().length < 2) {
      setError("Enter your name (at least 2 characters).");
      return;
    }

    setBusy("submit");
    try {
      const review = await productService.addProductReview(productId, {
        ReviewerName: name.trim(),
        Rating: rating,
        Comment: comment.trim(),
        ImageUrls: imageUrls,
        VideoUrl: videoUrl || null,
      });
      onPosted(review);
      setName("");
      setRating(0);
      setComment("");
      setImageUrls([]);
      setVideoUrl("");
      setSuccess("Thanks for sharing your review.");
    } catch (submitError) {
      setError(getErrorMessage(submitError, "Could not post your review."));
    } finally {
      setBusy("");
    }
  };

  return (
    <form className="pdp-review-form" onSubmit={submit}>
      <h3>Write a review</h3>
      <fieldset disabled={Boolean(busy)}>
        <div className="pdp-review-star-input" role="radiogroup" aria-label="Your rating">
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={rating === value}
              aria-label={`${value} star${value === 1 ? "" : "s"}`}
              className={value <= (hoveredRating || rating) ? "is-selected" : ""}
              onMouseEnter={() => setHoveredRating(value)}
              onMouseLeave={() => setHoveredRating(0)}
              onClick={() => setRating(value)}
            >
              <FaStar aria-hidden="true" />
            </button>
          ))}
        </div>
        <label>
          Your name
          <input required minLength={2} maxLength={100} value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <label>
          Your review
          <textarea rows={4} maxLength={2000} value={comment} onChange={(event) => setComment(event.target.value)} />
        </label>
        <label>
          Photos (up to 5)
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={(event) => {
              addImages(event.target.files);
              event.target.value = "";
            }}
          />
        </label>
        {imageUrls.length > 0 && (
          <div className="pdp-review-media">
            {imageUrls.map((url, index) => (
              <div key={`${url}-${index}`}>
                <ReviewPhoto
                  url={url}
                  alt={`review upload ${index + 1}`}
                  onZoom={onZoomImage}
                />
                <button type="button" aria-label={`Remove photo ${index + 1}`} onClick={() => setImageUrls((current) => current.filter((_, itemIndex) => itemIndex !== index))}>
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
        <label>
          Video (up to 20 MB)
          <input
            type="file"
            accept="video/*"
            onChange={(event) => {
              addVideo(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </label>
        {videoUrl && (
          <div className="pdp-review-video-upload">
            <video src={videoUrl} controls preload="metadata" />
            <button type="button" onClick={() => setVideoUrl("")}>Remove video</button>
          </div>
        )}
        {busy === "images" && <p className="pdp-review-message" role="status">Uploading photos…</p>}
        {busy === "video" && <p className="pdp-review-message" role="status">Uploading video…</p>}
        {error && <p className="pdp-review-error" role="alert">{error}</p>}
        {success && <p className="pdp-review-success" role="status">{success}</p>}
        <button className="pdp-button pdp-button-primary" type="submit" disabled={Boolean(busy)}>
          {busy === "submit" ? "Posting…" : "Post review"}
        </button>
      </fieldset>
    </form>
  );
}

export default function ProductReviews({ productId, onSummaryChange }) {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [zoomedImage, setZoomedImage] = useState("");

  useEffect(() => {
    let active = true;
    productService.getProductReviews(productId)
      .then((response) => {
        if (!active) return;
        setReviews(response.reviews);
        onSummaryChange({ ratingAverage: response.ratingAverage, ratingCount: response.ratingCount });
      })
      .catch((error) => {
        console.error("Failed to load product reviews:", error);
        if (active) setLoadError(getErrorMessage(error, "Unable to load reviews right now."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [productId, onSummaryChange]);

  useEffect(() => {
    if (!zoomedImage) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setZoomedImage("");
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [zoomedImage]);

  const handlePosted = (review) => {
    const nextReviews = [review, ...reviews];
    const total = nextReviews.reduce((sum, item) => sum + item.rating, 0);
    setReviews(nextReviews);
    onSummaryChange({
      ratingAverage: nextReviews.length ? total / nextReviews.length : 0,
      ratingCount: nextReviews.length,
    });
  };

  return (
    <section className="pdp-panel pdp-reviews-panel" id="reviews">
      <h2>Customer reviews</h2>
      <div className="pdp-reviews-layout">
        <div className="pdp-review-list" aria-live="polite">
          {loading && <p className="pdp-review-message" role="status">Loading reviews…</p>}
          {loadError && <p className="pdp-review-error" role="alert">{loadError}</p>}
          {!loading && !loadError && reviews.length === 0 && (
            <p className="pdp-review-message">No reviews yet. Be the first to share your experience.</p>
          )}
          {reviews.map((review, index) => (
            <article className="pdp-review-item" key={review.id || `${review.createdDate}-${index}`}>
              <div className="pdp-review-heading">
                <span className="pdp-review-stars" aria-label={`${review.rating} out of 5 stars`}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <FaStar key={star} className={star <= review.rating ? "is-filled" : ""} aria-hidden="true" />
                  ))}
                </span>
                <strong>{review.reviewerName}</strong>
                {review.createdDate && (
                  <time dateTime={review.createdDate}>
                    {new Date(review.createdDate).toLocaleDateString()}
                  </time>
                )}
              </div>
              {review.comment && <p>{review.comment}</p>}
              {review.imageUrls.length > 0 && (
                <div className="pdp-review-media">
                  {review.imageUrls.map((url, imageIndex) => (
                    <ReviewPhoto
                      key={`${url}-${imageIndex}`}
                      url={url}
                      alt={`photo from ${review.reviewerName}`}
                      onZoom={setZoomedImage}
                    />
                  ))}
                </div>
              )}
              {review.videoUrl && (
                <video className="pdp-review-video" src={review.videoUrl} controls preload="metadata" playsInline />
              )}
            </article>
          ))}
        </div>
        <ProductReviewForm productId={productId} onPosted={handlePosted} onZoomImage={setZoomedImage} />
      </div>
      {zoomedImage && (
        <div className="pdp-review-zoom-overlay" onClick={() => setZoomedImage("")}>
          <div
            className="pdp-review-zoom-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Review photo"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className="pdp-review-zoom-close"
              type="button"
              aria-label="Close enlarged photo"
              onClick={() => setZoomedImage("")}
            >
              <FaTimes aria-hidden="true" />
            </button>
            <img src={zoomedImage} alt="Enlarged customer review" />
          </div>
        </div>
      )}
    </section>
  );
}
