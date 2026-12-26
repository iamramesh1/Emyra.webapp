import "./login.css";

import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  FaArrowRight,
  FaBoxOpen,
  FaChevronLeft,
  FaChevronRight,
  FaEnvelope,
  FaLock,
  FaSpinner,
  FaTag,
} from "react-icons/fa";
import { showError, showSuccess, showWarning } from "../../shared/utils/alert";
import authService from "./authservice";
import { loginSuccess } from "./authSlice";
import cartService from "../../services/cartService";
import productService, { resolveProductImageUrl } from "../../services/productService";
import publicApiClient from "../../services/publicapiClient";

const valueOf = (source, ...keys) => {
  for (const key of keys) {
    if (source?.[key] !== undefined && source[key] !== null) return source[key];
  }
  return undefined;
};

const isEnabled = (value) =>
  value !== false &&
  value !== 0 &&
  !(typeof value === "string" && value.toLowerCase() === "false");

function unwrapPublishedHomePage(response) {
  let payload = response?.data ?? response;
  for (let depth = 0; depth < 4; depth += 1) {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) break;
    if (valueOf(payload, "success", "Success") === false) {
      throw new Error(valueOf(payload, "message", "Message") || "Published homepage content could not be loaded.");
    }
    const nested = valueOf(payload, "data", "Data");
    if (nested === undefined || nested === payload) break;
    payload = nested;
  }
  return valueOf(payload, "homePage", "HomePage") ?? payload;
}

function buildLoginSlides(homePage, products) {
  const slides = [];
  const seenImages = new Set();
  const findProduct = (record) => {
    const nested = valueOf(record, "product", "Product") ?? {};
    const productId = valueOf(record, "productId", "ProductId") ??
      valueOf(nested, "id", "Id", "productId", "ProductId");
    return products.find((item) => String(item.id) === String(productId)) ?? nested;
  };
  const addSlide = (record, kind, defaultLabel) => {
    if (!record || !isEnabled(valueOf(record, "isActive", "IsActive"))) return;
    const product = findProduct(record);
    const image = resolveProductImageUrl(
      valueOf(record, "imageUrl", "ImageUrl", "desktopImageUrl", "DesktopImageUrl", "bannerImageUrl", "BannerImageUrl") ??
      product.imageUrls?.[0] ??
      product.image ??
      product.imageUrl ??
      ""
    );
    if (!image || seenImages.has(image)) return;
    seenImages.add(image);
    slides.push({
      key: `${kind}-${valueOf(record, "id", "Id", "productId", "ProductId") ?? slides.length}`,
      image,
      title: valueOf(record, "title", "Title", "headline", "Headline") || product.productName || "Made for everyday living",
      description: valueOf(record, "description", "Description", "message", "Message") ||
        "Thoughtful finds for your home, selected by Emyra.",
      label: valueOf(record, "badgeText", "BadgeText", "eyebrow", "Eyebrow", "label", "Label") || defaultLabel,
      price: product.price,
    });
  };

  const offers = valueOf(homePage, "offers", "Offers");
  const activeOffer =
    valueOf(homePage, "activeOffer", "ActiveOffer") ??
    (Array.isArray(offers) ? offers.find((offer) =>
      isEnabled(valueOf(offer, "isActive", "IsActive"))
    ) : undefined);
  if (activeOffer) {
    const startsAt = Date.parse(valueOf(activeOffer, "startsAt", "StartsAt") || "");
    const endsAt = Date.parse(valueOf(activeOffer, "endsAt", "EndsAt") || "");
    const isInSchedule =
      (!Number.isFinite(startsAt) || startsAt <= Date.now()) &&
      (!Number.isFinite(endsAt) || endsAt > Date.now());
    if (isInSchedule) addSlide(activeOffer, "offer", "LATEST OFFER");
  }

  const configuredSlides = valueOf(homePage, "heroSlides", "HeroSlides", "slides", "Slides");
  if (Array.isArray(configuredSlides)) {
    [...configuredSlides]
      .sort((a, b) =>
        Number(valueOf(a, "sortOrder", "SortOrder") ?? 0) -
        Number(valueOf(b, "sortOrder", "SortOrder") ?? 0)
      )
      .forEach((slide) => addSlide(slide, "featured", "FEATURED PICK"));
  }

  [...products]
    .sort((a, b) => {
      const aDate = Date.parse(a.createdAt || "");
      const bDate = Date.parse(b.createdAt || "");
      return (Number.isFinite(bDate) ? bDate : 0) - (Number.isFinite(aDate) ? aDate : 0);
    })
    .forEach((product) => {
      if (slides.length >= 5) return;
      addSlide({ product, productId: product.id, imageUrl: product.imageUrls?.[0] || product.image }, "product", "NEW AT EMYRA");
    });

  return slides.slice(0, 5);
}

const emptySignup = {
  fullName: "",
  contact: "",
  otp: "",
  password: "",
  confirmPassword: "",
  challengeId: "",
};
const emptyReset = {
  identifier: "",
  otp: "",
  newPassword: "",
  confirmPassword: "",
  challengeId: "",
};

const getContactPayload = (value) => {
  const contact = value.trim();
  if (contact.includes("@")) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)) {
      return null;
    }
    return { email: contact.toLowerCase() };
  }

  if (!/^[+()\d\s.-]+$/.test(contact)) {
    return null;
  }
  const digits = contact.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) {
    return null;
  }
  return { mobileNumber: contact };
};

const challengeIdOf = (result) => {
  const challengeId = result?.challengeId ?? result?.ChallengeId;
  if (!challengeId) {
    throw new Error("The authentication API did not return a verification challenge.");
  }
  return challengeId;
};
const isValidOtp = (otp) => /^\d{4,8}$/.test(otp.trim());
const responseMessage = (error, fallback) =>
  error?.response?.data?.message ??
  error?.response?.data?.Message ??
  error?.message ??
  fallback;

function Login() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [formData, setFormData] = useState({ identifier: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [modal, setModal] = useState("");
  const [modalStep, setModalStep] = useState("details");
  const [signup, setSignup] = useState(emptySignup);
  const [reset, setReset] = useState(emptyReset);
  const [promoSlides, setPromoSlides] = useState([]);
  const [activePromo, setActivePromo] = useState(0);
  const [promoLoading, setPromoLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      productService.getProducts(),
      publicApiClient.get("/HomePage/GetPublished"),
    ])
      .then(([productsResult, homePageResult]) => {
        if (!active) return;
        const products = productsResult.status === "fulfilled" ? productsResult.value : [];
        if (productsResult.status === "rejected") {
          console.warn("Could not load login showcase products:", productsResult.reason);
        }

        let homePage = {};
        if (homePageResult.status === "fulfilled") {
          try {
            homePage = unwrapPublishedHomePage(homePageResult.value);
          } catch (error) {
            console.warn("Could not read published login offers:", error);
          }
        } else {
          console.warn("Could not load login showcase offers:", homePageResult.reason);
        }

        setPromoSlides(buildLoginSlides(homePage, products));
        setActivePromo(0);
      })
      .catch((error) => {
        console.error("Could not prepare login showcase:", error);
        if (active) setPromoSlides([]);
      })
      .finally(() => {
        if (active) setPromoLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (promoSlides.length < 2) return undefined;
    const timer = window.setInterval(() => {
      setActivePromo((current) => (current + 1) % promoSlides.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [promoSlides.length]);

  const handleLoginChange = (event) => {
    setFormData((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const loginHandler = async (event) => {
    event.preventDefault();
    const identifier = formData.identifier.trim();
    if (!identifier) return showWarning("Contact required", "Enter your email address or mobile number.");
    if (!formData.password) return showWarning("Password required", "Enter your password.");

    setLoading(true);
    try {
      const auth = await authService.login({ identifier, password: formData.password });
      if (!auth?.accessToken || !auth?.user) {
        throw new Error("The login API response is missing the access token or user profile.");
      }

      dispatch(loginSuccess(auth));
      await showSuccess("Login successful", `Welcome ${auth.user.fullName || auth.user.name || "back"}`);
      cartService.mergeGuestCart();

      const role = auth.roles?.[0];
      const requestedRedirect = new URLSearchParams(location.search).get("redirect");
      const safeRedirect =
        requestedRedirect?.startsWith("/") &&
        !requestedRedirect.startsWith("//") &&
        requestedRedirect !== "/login"
          ? requestedRedirect
          : null;

      if (safeRedirect) {
        navigate(safeRedirect);
      } else if (["Admin", "SuperAdmin", "Super Admin", "Manager"].includes(role)) {
        navigate("/dashboard");
      } else {
        navigate("/");
      }
    } catch (error) {
      showError("Login failed", responseMessage(error, "Please check your credentials and try again."));
    } finally {
      setLoading(false);
    }
  };

  const openModal = (name) => {
    setModal(name);
    setModalStep("details");
    setSignup(emptySignup);
    setReset(emptyReset);
  };

  const closeModal = () => {
    if (!loading) setModal("");
  };

  const sendSignupOtp = async (event) => {
    event.preventDefault();
    const contact = getContactPayload(signup.contact);
    if (!signup.fullName.trim()) return showWarning("Name required", "Enter your full name.");
    if (!contact) return showWarning("Invalid contact", "Enter a valid email address or mobile number.");

    setLoading(true);
    let sent = false;
    try {
      const result = await authService.requestRegistrationOtp({
        fullName: signup.fullName.trim(),
        ...contact,
      });
      setSignup((current) => ({ ...current, challengeId: challengeIdOf(result) }));
      setModalStep("otp");
      sent = true;
    } catch (error) {
      showError("Unable to send code", responseMessage(error, "Please try again."));
    } finally {
      setLoading(false);
    }
    if (sent) {
      await showSuccess("Verification code sent", "Enter the code sent to your email or mobile number.");
    }
  };

  const verifySignupOtp = async (event) => {
    event.preventDefault();
    if (!isValidOtp(signup.otp)) {
      return showWarning("Invalid code", "Enter the 4 to 8 digit verification code.");
    }
    if (signup.password.length < 8) {
      return showWarning("Password too short", "Use at least 8 characters for your password.");
    }
    if (signup.password !== signup.confirmPassword) {
      return showWarning("Passwords do not match", "Confirm your password again.");
    }
    setLoading(true);
    try {
      await authService.verifyRegistrationOtp({
        challengeId: signup.challengeId,
        otp: signup.otp.trim(),
        password: signup.password,
      });
      setFormData((current) => ({ ...current, identifier: signup.contact.trim(), password: "" }));
      setModal("");
      await showSuccess("Account verified", "Your account is ready. Sign in to continue.");
    } catch (error) {
      showError("Verification failed", responseMessage(error, "The code is invalid or has expired."));
    } finally {
      setLoading(false);
    }
  };

  const sendResetOtp = async (event) => {
    event.preventDefault();
    if (!reset.identifier.trim()) {
      return showWarning("Contact required", "Enter the email address or mobile number for your account.");
    }
    setLoading(true);
    try {
      const result = await authService.requestPasswordReset({ identifier: reset.identifier.trim() });
      setReset((current) => ({ ...current, challengeId: challengeIdOf(result) }));
      setModalStep("otp");
      await showSuccess("If the account exists, a code has been sent", "Check your email or mobile number.");
    } catch (error) {
      showError("Unable to request reset", responseMessage(error, "Please try again."));
    } finally {
      setLoading(false);
    }
  };

  const resetPassword = async (event) => {
    event.preventDefault();
    if (!isValidOtp(reset.otp)) {
      return showWarning("Invalid code", "Enter the 4 to 8 digit verification code.");
    }
    if (reset.newPassword.length < 8) {
      return showWarning("Password too short", "Use at least 8 characters for your new password.");
    }
    if (reset.newPassword !== reset.confirmPassword) {
      return showWarning("Passwords do not match", "Enter the same new password in both fields.");
    }
    setLoading(true);
    try {
      await authService.resetPassword({
        challengeId: reset.challengeId,
        otp: reset.otp.trim(),
        newPassword: reset.newPassword,
      });
      setFormData((current) => ({ ...current, identifier: reset.identifier.trim(), password: "" }));
      setModal("");
      await showSuccess("Password updated", "Sign in with your new password.");
    } catch (error) {
      showError("Unable to reset password", responseMessage(error, "The code may be invalid or expired."));
    } finally {
      setLoading(false);
    }
  };

  const resendOtp = async () => {
    setLoading(true);
    try {
      const result =
        modal === "signup"
          ? await authService.requestRegistrationOtp({
              fullName: signup.fullName.trim(),
              ...getContactPayload(signup.contact),
            })
          : await authService.requestPasswordReset({ identifier: reset.identifier.trim() });
      const challengeId = challengeIdOf(result);
      if (modal === "signup") {
        setSignup((current) => ({ ...current, challengeId, otp: "" }));
      } else {
        setReset((current) => ({ ...current, challengeId, otp: "" }));
      }
      await showSuccess("New code sent", "Use the latest verification code.");
    } catch (error) {
      showError("Unable to resend code", responseMessage(error, "Please try again."));
    } finally {
      setLoading(false);
    }
  };

  const currentPromo = promoSlides[activePromo] || promoSlides[0];
  const promoPrice = Number(currentPromo?.price);
  const formattedPromoPrice =
    Number.isFinite(promoPrice) && promoPrice > 0
      ? new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(promoPrice)
      : "";

  return (
    <div className="login-container">
      <section className="login-showcase" aria-label="Emyra store highlights">
        <div className="login-showcase-glow" aria-hidden="true" />
        <header className="login-showcase-header">
          <Link to="/" className="login-brand" aria-label="Emyra home">
            <span className="login-brand-mark">E</span>
            <span>emyra</span>
          </Link>
          <span className="login-brand-caption">Thoughtful finds for home</span>
        </header>

        <div className="login-showcase-content">
          <div className="login-showcase-copy">
            <p className="login-eyebrow">Everyday living, made better</p>
            <h1>Find something lovely for your home.</h1>
            <p className="login-tagline">
              Discover useful, thoughtfully selected products for the little moments that make a house feel like yours.
            </p>
          </div>

          <article className="login-promo-card" aria-live="polite">
            <div className="login-promo-image">
              {currentPromo?.image ? (
                <img src={currentPromo.image} alt={currentPromo.title} />
              ) : (
                <div className="login-promo-placeholder" aria-hidden="true">
                  <FaBoxOpen />
                </div>
              )}
              <span className="login-promo-badge"><FaTag aria-hidden="true" /> {currentPromo?.label || "LATEST FROM EMYRA"}</span>
            </div>
            <div className="login-promo-details">
              <div>
                <p className="login-promo-kicker">
                  {promoLoading ? "CURATING THE LATEST" : currentPromo?.label || "THE EMYRA EDIT"}
                </p>
                <h2>{currentPromo?.title || "Thoughtful essentials for everyday living."}</h2>
                <p className="login-promo-description">
                  {currentPromo?.description || "Explore our latest products and find the right details for your home."}
                </p>
              </div>
              <div className="login-promo-footer">
                {formattedPromoPrice && <strong>{formattedPromoPrice}</strong>}
                <Link to="/products" className="login-shop-link">
                  Explore the collection <FaArrowRight aria-hidden="true" />
                </Link>
              </div>
              {promoSlides.length > 1 && (
                <div className="login-promo-controls" aria-label="Featured products and offers">
                  <button
                    type="button"
                    aria-label="Previous featured item"
                    onClick={() => setActivePromo((activePromo - 1 + promoSlides.length) % promoSlides.length)}
                  >
                    <FaChevronLeft aria-hidden="true" />
                  </button>
                  <div className="login-promo-dots">
                    {promoSlides.map((slide, index) => (
                      <button
                        type="button"
                        key={slide.key}
                        className={index === activePromo ? "is-active" : ""}
                        aria-label={`Show featured item ${index + 1}`}
                        aria-current={index === activePromo ? "true" : undefined}
                        onClick={() => setActivePromo(index)}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    aria-label="Next featured item"
                    onClick={() => setActivePromo((activePromo + 1) % promoSlides.length)}
                  >
                    <FaChevronRight aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </article>
        </div>

        <p className="login-showcase-footnote">A little more comfort. A little more you.</p>
      </section>

      <section className="login-right" aria-labelledby="login-title">
        <div className="login-card">
          <p className="login-form-eyebrow">YOUR EMYRA ACCOUNT</p>
          <h2 id="login-title">Welcome back</h2>
          <p className="sub-text">Sign in to pick up where you left off.</p>
          <form onSubmit={loginHandler}>
            <label className="login-field-label" htmlFor="login-identifier">Email or mobile number</label>
            <div className="input-group">
              <FaEnvelope className="input-icon" aria-hidden="true" />
              <input
                id="login-identifier"
                type="text"
                name="identifier"
                placeholder="you@example.com"
                value={formData.identifier}
                onChange={handleLoginChange}
                autoComplete="username"
                aria-label="Email address or mobile number"
                required
              />
            </div>

            <label className="login-field-label" htmlFor="login-password">Password</label>
            <div className="input-group">
              <FaLock className="input-icon" aria-hidden="true" />
              <input
                id="login-password"
                type="password"
                name="password"
                placeholder="Enter your password"
                value={formData.password}
                onChange={handleLoginChange}
                autoComplete="current-password"
                aria-label="Password"
                required
              />
            </div>

            <div className="options">
              <span>Welcome to a more thoughtful home.</span>
              <button type="button" className="text-link" onClick={() => openModal("forgot")}>
                Forgot password?
              </button>
            </div>

            <button type="submit" className="login-btn" disabled={loading}>
              {loading && <FaSpinner className="auth-button-spinner" aria-hidden="true" />}
              {loading ? "Signing you in..." : "Sign in"}
              {!loading && <FaArrowRight aria-hidden="true" />}
            </button>

            <p className="signup-text">
              New to Emyra?
              <button type="button" className="text-link" onClick={() => openModal("signup")}>
                Create an account
              </button>
            </p>
          </form>
          <Link to="/" className="login-home-link">Continue browsing as a guest</Link>
        </div>
      </section>

      {modal && (
        <div
          className="auth-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
        >
          <section className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-modal-title">
            <button type="button" className="auth-modal-close" onClick={closeModal} aria-label="Close">
              ×
            </button>

            {modal === "signup" ? (
              <>
                <h2 id="auth-modal-title">Create your account</h2>
                <p className="auth-modal-description">
                  {modalStep === "details"
                    ? "Enter your name and email or mobile number to get a verification code."
                    : `Enter the code sent to ${signup.contact} and create a password.`}
                </p>
                {modalStep === "details" ? (
                  <form onSubmit={sendSignupOtp}>
                    <label className="auth-field">
                      Full name
                      <input
                        type="text"
                        autoComplete="name"
                        value={signup.fullName}
                        onChange={(event) => setSignup((current) => ({ ...current, fullName: event.target.value }))}
                        required
                        maxLength={120}
                      />
                    </label>
                    <label className="auth-field">
                      Email or mobile number
                      <input
                        type="text"
                        autoComplete="email"
                        value={signup.contact}
                        onChange={(event) => setSignup((current) => ({ ...current, contact: event.target.value }))}
                        required
                      />
                    </label>
                    <button type="submit" className="login-btn" disabled={loading}>
                      {loading && <FaSpinner className="auth-button-spinner" aria-hidden="true" />}
                      {loading ? "Sending code..." : "Send verification code"}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={verifySignupOtp}>
                    <label className="auth-field">
                      Verification code
                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        value={signup.otp}
                        onChange={(event) => setSignup((current) => ({ ...current, otp: event.target.value }))}
                        required
                        maxLength={8}
                      />
                    </label>
                    <label className="auth-field">
                      Create password
                      <input
                        type="password"
                        autoComplete="new-password"
                        value={signup.password}
                        onChange={(event) => setSignup((current) => ({ ...current, password: event.target.value }))}
                        required
                        minLength={8}
                      />
                    </label>
                    <label className="auth-field">
                      Confirm password
                      <input
                        type="password"
                        autoComplete="new-password"
                        value={signup.confirmPassword}
                        onChange={(event) =>
                          setSignup((current) => ({ ...current, confirmPassword: event.target.value }))
                        }
                        required
                        minLength={8}
                      />
                    </label>
                    <button type="submit" className="login-btn" disabled={loading}>
                      {loading ? "Verifying..." : "Verify and create account"}
                    </button>
                    <button type="button" className="modal-secondary-action" onClick={resendOtp} disabled={loading}>
                      Resend code
                    </button>
                  </form>
                )}
              </>
            ) : (
              <>
                <h2 id="auth-modal-title">Reset your password</h2>
                <p className="auth-modal-description">
                  {modalStep === "details"
                    ? "We’ll send a one-time code to the email or mobile number on your account."
                    : `Enter the code sent to ${reset.identifier} and choose a new password.`}
                </p>
                {modalStep === "details" ? (
                  <form onSubmit={sendResetOtp}>
                    <label className="auth-field">
                      Email or mobile number
                      <input
                        type="text"
                        autoComplete="username"
                        value={reset.identifier}
                        onChange={(event) => setReset((current) => ({ ...current, identifier: event.target.value }))}
                        required
                      />
                    </label>
                    <button type="submit" className="login-btn" disabled={loading}>
                      {loading ? "Sending code..." : "Send reset code"}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={resetPassword}>
                    <label className="auth-field">
                      Verification code
                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        value={reset.otp}
                        onChange={(event) => setReset((current) => ({ ...current, otp: event.target.value }))}
                        required
                        maxLength={8}
                      />
                    </label>
                    <label className="auth-field">
                      New password
                      <input
                        type="password"
                        autoComplete="new-password"
                        value={reset.newPassword}
                        onChange={(event) => setReset((current) => ({ ...current, newPassword: event.target.value }))}
                        required
                        minLength={8}
                      />
                    </label>
                    <label className="auth-field">
                      Confirm new password
                      <input
                        type="password"
                        autoComplete="new-password"
                        value={reset.confirmPassword}
                        onChange={(event) => setReset((current) => ({ ...current, confirmPassword: event.target.value }))}
                        required
                        minLength={8}
                      />
                    </label>
                    <button type="submit" className="login-btn" disabled={loading}>
                      {loading ? "Updating password..." : "Create new password"}
                    </button>
                    <button type="button" className="modal-secondary-action" onClick={resendOtp} disabled={loading}>
                      Resend code
                    </button>
                  </form>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

export default Login;
