import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FaHeart, FaStar, FaShoppingCart, FaBolt, FaEye, FaChevronLeft, FaChevronRight } from "react-icons/fa";
import cartService from "../../../services/cartService";
import { productUrl } from "../../../services/productUrl";
import { resolveProductImageUrl } from "../../../services/productService";
import { showError, showSuccess } from "../../../shared/utils/alert";
import QuoteRequestModal from "./QuoteRequestModal";
import MobileOtpLogin from "../../Auth/MobileOtpLogin";
import { isLoggedIn } from "../../../config/otp";

const ProductCard = ({ product }) => {
  const [wished, setWished] = useState(false);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [imageIndex, setImageIndex] = useState(0);
  const [hoverPreview, setHoverPreview] = useState(false);
  const [failedImage, setFailedImage] = useState("");
  const [otpOpen, setOtpOpen] = useState(false);
  const [pendingBuyNow, setPendingBuyNow] = useState(false);
  const navigate = useNavigate();
  const productId = product.id ?? product.Id ?? product.productId ?? product.ProductId;
  const title = product.title || product.productName || product.Title || product.ProductsName || product.ProductName || "Product";
  const category = product.category || product.Category || "General";
  const stock = product.stock ?? product.Stock;
  const image = product.image || product.imageurl || product.Imageurl || product.imageUrl || product.ImageUrl;
  const images = [...new Set([
    ...(Array.isArray(product.imageUrls) ? product.imageUrls : []),
    ...(Array.isArray(product.ImageUrls) ? product.ImageUrls : []),
    ...(Array.isArray(product.images) ? product.images : []),
    ...(Array.isArray(product.Images) ? product.Images : []),
    image,
  ].map((item) => typeof item === "string" ? item : item?.imageUrl ?? item?.ImageUrl ?? item?.ImagesPath ?? item?.imagesPath ?? item?.url ?? item?.Url)
    .map((item) => resolveProductImageUrl(item))
    .filter(Boolean))];
  const previewIndex = hoverPreview && images.length > 1 ? (imageIndex + 1) % images.length : imageIndex;
  const activeImage = images.length ? images[previewIndex % images.length] : "";
  const imageFailed = failedImage === activeImage;
  const ratingAverage = Number(product.ratingAverage ?? product.RatingAverage ?? product.rating?.rate) || 0;
  const ratingCount = Number(product.ratingCount ?? product.RatingCount ?? product.rating?.count) || 0;
  const sellingPrice = Number(product.price ?? product.Price) || 0;
  const mrp = Number(product.mrp ?? product.MRP ?? product.Mrp) || 0;

  const addToCart = async (e, buyNow = false) => {
    e.preventDefault();
    if (!isLoggedIn()) {
      setPendingBuyNow(buyNow);
      setOtpOpen(true);
      return;
    }

    try {
      await cartService.addToCart(product);
      if (buyNow) {
        navigate(`/checkout?productId=${productId}`);
      } else {
        showSuccess("Added to Cart", `${title.slice(0, 30)}... added!`);
      }
    } catch (error) {
      console.error("Add to cart error:", error);
      showError("Cart Error", error.response?.data?.message || "Unable to add product to cart.");
    }
  };

  const toggleWish = (e) => {
    e.preventDefault();
    setWished(!wished);
  };

  return (
    <div className="product-card">
      <div
        className="product-image-wrap"
        onMouseEnter={() => setHoverPreview(true)}
        onMouseLeave={() => setHoverPreview(false)}
      >
        {category !== "General" && (
          <span className="product-badge">{category}</span>
        )}
        <button
          className={`wishlist-btn ${wished ? "active" : ""}`}
          onClick={toggleWish}
        >
          <FaHeart />
        </button>
        {activeImage && !imageFailed
          ? <img src={activeImage} alt={title} onError={() => setFailedImage(activeImage)} />
          : <div className="product-image-placeholder" role="img" aria-label={`${title} image unavailable`}>Image unavailable</div>}
        {images.length > 1 && (
          <>
            <button
              type="button"
              className="product-gallery-arrow product-gallery-prev"
              aria-label={`Previous ${title} image`}
              onClick={() => setImageIndex((index) => (index - 1 + images.length) % images.length)}
            >
              <FaChevronLeft />
            </button>
            <button
              type="button"
              className="product-gallery-arrow product-gallery-next"
              aria-label={`Next ${title} image`}
              onClick={() => setImageIndex((index) => (index + 1) % images.length)}
            >
              <FaChevronRight />
            </button>
            <div className="product-gallery-dots" aria-label="Select product image">
              {images.map((item, index) => (
                <button
                  key={`${item}-${index}`}
                  type="button"
                  aria-label={`Show ${title} image ${index + 1}`}
                  aria-current={index === imageIndex ? "true" : undefined}
                  onClick={() => setImageIndex(index)}
                />
              ))}
            </div>
          </>
        )}
      </div>
      <div className="product-info">
        <div className="product-category">{category}</div>
        <div className="product-title">{title}</div>
        <div className="product-price-row">
          <div>
            <span className="price">{sellingPrice > 0 ? `₹${sellingPrice}` : "Price on request"}</span>
            {mrp > sellingPrice && sellingPrice > 0 && <span className="price-old">₹{mrp}</span>}
          </div>
          <div className="rating">
            <FaStar />
            <span>{ratingCount > 0 ? ratingAverage.toFixed(1) : "No ratings"}</span>
          </div>
        </div>
        {stock !== null && stock !== undefined && (
          <div style={{ color: Number(stock) > 0 ? "var(--success, #08756d)" : "#b42318", fontSize: 13, marginTop: 8 }}>
            {Number(stock) > 0 ? `${stock} in stock` : "Out of stock"}
          </div>
        )}
        <div className="product-actions">
          <button className="cart-btn" onClick={(event) => addToCart(event)}>
            <FaShoppingCart style={{ marginRight: 6 }} />Add to Cart
          </button>
          <button className="buy-btn" onClick={(event) => addToCart(event, true)}>
            <FaBolt style={{ marginRight: 6 }} />Buy Now
          </button>
          <button className="quote-btn" onClick={() => setQuoteOpen(true)}>
            Get Quote
          </button>
          <Link to={productUrl(product)} className="view-btn">
            <FaEye style={{ marginRight: 6 }} />Details
          </Link>
        </div>
      </div>
      {quoteOpen && <QuoteRequestModal product={product} onClose={() => setQuoteOpen(false)} />}
      <MobileOtpLogin
        open={otpOpen}
        title="Login to continue"
        onClose={() => setOtpOpen(false)}
        onSuccess={() => {
          setOtpOpen(false);
          addToCart({ preventDefault() {} }, pendingBuyNow);
        }}
      />
    </div>
  );
};

export default ProductCard;
