import "./login.css";

import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  FaArrowRight,
  FaEye,
  FaEyeSlash,
  FaLock,
  FaMobileAlt,
  FaShieldAlt,
  FaSpinner,
  FaTruck,
} from "react-icons/fa";
import { showError, showSuccess, showWarning } from "../../shared/utils/alert";
import authService from "./authservice";
import { loginSuccess } from "./authSlice";
import cartService from "../../services/cartService";
import storeDetails from "../../config/storeDetails";
import { BETA_OTP, isBetaOtp, isValidMobile, normalizeMobile } from "../../config/otp";

const STAFF_ROLES = ["Admin", "SuperAdmin", "Super Admin", "Manager"];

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
const otpOf = (result) => result?.otp ?? result?.Otp;
const betaOf = (result) => result?.isBeta ?? result?.IsBeta ?? isBetaOtp();

const readStoredRoles = () => {
  try {
    const roles = JSON.parse(localStorage.getItem("roles") || "[]");
    return Array.isArray(roles) ? roles : [];
  } catch {
    return [];
  }
};

function Login() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [method, setMethod] = useState("otp");
  const [formData, setFormData] = useState({ identifier: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);
  const [modal, setModal] = useState("");
  const [modalStep, setModalStep] = useState("details");
  const [signup, setSignup] = useState(emptySignup);
  const [reset, setReset] = useState(emptyReset);
  const [mobile, setMobile] = useState("");
  const [otp, setOtp] = useState("");
  const [otpStep, setOtpStep] = useState("mobile");
  const [challengeId, setChallengeId] = useState("");
  const [betaHint, setBetaHint] = useState("");

  const requestedRedirect = new URLSearchParams(location.search).get("redirect");
  const safeRedirect =
    requestedRedirect?.startsWith("/") &&
    !requestedRedirect.startsWith("//") &&
    requestedRedirect !== "/login"
      ? requestedRedirect
      : null;

  const goAfterLogin = (auth) => {
    const role = auth?.roles?.[0] || readStoredRoles()[0];
    if (safeRedirect) {
      navigate(safeRedirect, { replace: true });
      return;
    }
    if (STAFF_ROLES.includes(role)) {
      navigate("/dashboard", { replace: true });
      return;
    }
    navigate("/", { replace: true });
  };

  useEffect(() => {
    if (!localStorage.getItem("accessToken")) return;
    goAfterLogin({ roles: readStoredRoles() });
    // Redirect once if a session already exists.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLoginChange = (event) => {
    setFormError("");
    setFormData((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const loginHandler = async (event) => {
    event.preventDefault();
    const identifier = formData.identifier.trim();
    if (!identifier) {
      setFormError("Enter your email address or mobile number.");
      return;
    }
    if (!formData.password) {
      setFormError("Enter your password.");
      return;
    }

    setLoading(true);
    setFormError("");
    try {
      const auth = await authService.login({ identifier, password: formData.password });
      if (!auth?.accessToken || !auth?.user) {
        throw new Error("The login API response is missing the access token or user profile.");
      }

      dispatch(loginSuccess(auth));
      await cartService.mergeGuestCart();
      goAfterLogin(auth);
    } catch (error) {
      setFormError(responseMessage(error, "Please check your credentials and try again."));
    } finally {
      setLoading(false);
    }
  };

  const sendLoginOtp = async (event) => {
    event.preventDefault();
    if (!isValidMobile(mobile)) {
      setFormError("Enter a valid 10-digit mobile number.");
      return;
    }

    setLoading(true);
    setFormError("");
    try {
      const result = await authService.requestLoginOtp({ mobileNumber: normalizeMobile(mobile) });
      const id = challengeIdOf(result);
      setChallengeId(id);
      setOtpStep("otp");
      const showBeta = betaOf(result);
      const betaCode = otpOf(result) || (showBeta ? BETA_OTP : "");
      setBetaHint(showBeta && betaCode ? betaCode : "");
      if (showBeta && betaCode) setOtp(betaCode);
      else setOtp("");
    } catch (error) {
      setFormError(responseMessage(error, "Unable to send OTP."));
    } finally {
      setLoading(false);
    }
  };

  const verifyLoginOtp = async (event) => {
    event.preventDefault();
    if (!isValidOtp(otp)) {
      setFormError("Enter the OTP sent to your mobile number.");
      return;
    }

    setLoading(true);
    setFormError("");
    try {
      const auth = await authService.verifyLoginOtp({ challengeId, otp: otp.trim() });
      if (!auth?.accessToken || !auth?.user) {
        throw new Error("Login succeeded but the session details were missing.");
      }
      dispatch(loginSuccess(auth));
      await cartService.mergeGuestCart?.();
      goAfterLogin(auth);
    } catch (error) {
      setFormError(responseMessage(error, "The OTP is invalid or has expired."));
    } finally {
      setLoading(false);
    }
  };

  const resendLoginOtp = async () => {
    setLoading(true);
    setFormError("");
    try {
      const result = await authService.requestLoginOtp({ mobileNumber: normalizeMobile(mobile) });
      setChallengeId(challengeIdOf(result));
      const showBeta = betaOf(result);
      const betaCode = otpOf(result) || (showBeta ? BETA_OTP : "");
      setBetaHint(showBeta && betaCode ? betaCode : "");
      setOtp(showBeta && betaCode ? betaCode : "");
    } catch (error) {
      setFormError(responseMessage(error, "Unable to resend OTP."));
    } finally {
      setLoading(false);
    }
  };

  const switchMethod = (next) => {
    setMethod(next);
    setFormError("");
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
      setMethod("password");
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
      setMethod("password");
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
      const nextChallengeId = challengeIdOf(result);
      if (modal === "signup") {
        setSignup((current) => ({ ...current, challengeId: nextChallengeId, otp: "" }));
      } else {
        setReset((current) => ({ ...current, challengeId: nextChallengeId, otp: "" }));
      }
      await showSuccess("New code sent", "Use the latest verification code.");
    } catch (error) {
      showError("Unable to resend code", responseMessage(error, "Please try again."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <aside className="login-aside" aria-label={`${storeDetails.brand} account benefits`}>
        <Link to="/" className="login-brand" aria-label={`${storeDetails.brand} home`}>
          <span className="login-brand-mark" aria-hidden="true">
            <FaShieldAlt />
          </span>
          <span>{storeDetails.brand}</span>
        </Link>
        <div className="login-aside-copy">
          <p className="login-kicker">Customer account</p>
          <h1>Sign in to shop, track orders, and checkout faster.</h1>
          <p>
            Use your mobile number for OTP login. The same number signs you in the next time you shop.
          </p>
          <ul className="login-benefits">
            <li>
              <FaMobileAlt aria-hidden="true" />
              <span>OTP login with your mobile number</span>
            </li>
            <li>
              <FaTruck aria-hidden="true" />
              <span>Track delivery and manage your orders</span>
            </li>
            <li>
              <FaLock aria-hidden="true" />
              <span>GST invoice on every purchase</span>
            </li>
          </ul>
        </div>
        <p className="login-aside-foot">Need help? {storeDetails.phone} · {storeDetails.email}</p>
      </aside>

      <main className="login-main">
        <section className="login-card" aria-labelledby="login-title">
          <Link to="/" className="login-brand login-brand-mobile" aria-label={`${storeDetails.brand} home`}>
            <span className="login-brand-mark" aria-hidden="true">
              <FaShieldAlt />
            </span>
            <span>{storeDetails.brand}</span>
          </Link>

          <h2 id="login-title">Sign in</h2>
          <p className="login-lead">
            {method === "otp"
              ? otpStep === "otp"
                ? "Enter the OTP sent to your mobile number."
                : "Enter your mobile number to receive a one-time password."
              : "Use your email or mobile number and password."}
          </p>

          <div className="login-tabs" role="tablist" aria-label="Sign-in method">
            <button
              type="button"
              role="tab"
              id="login-tab-otp"
              aria-selected={method === "otp"}
              aria-controls="login-panel-otp"
              className={method === "otp" ? "is-active" : ""}
              onClick={() => switchMethod("otp")}
            >
              Mobile OTP
            </button>
            <button
              type="button"
              role="tab"
              id="login-tab-password"
              aria-selected={method === "password"}
              aria-controls="login-panel-password"
              className={method === "password" ? "is-active" : ""}
              onClick={() => switchMethod("password")}
            >
              Password
            </button>
          </div>

          {method === "otp" ? (
            <div id="login-panel-otp" role="tabpanel" aria-labelledby="login-tab-otp">
              {otpStep === "mobile" ? (
                <form onSubmit={sendLoginOtp}>
                  <label className="login-field-label" htmlFor="login-mobile">Mobile number</label>
                  <div className="input-group">
                    <span className="input-prefix">+91</span>
                    <input
                      id="login-mobile"
                      type="tel"
                      inputMode="numeric"
                      name="mobile"
                      placeholder="10-digit mobile number"
                      value={mobile}
                      onChange={(event) => {
                        setFormError("");
                        setMobile(event.target.value);
                      }}
                      autoComplete="tel"
                      maxLength={15}
                      required
                    />
                  </div>
                  {formError && <p className="login-error" role="alert">{formError}</p>}
                  <button type="submit" className="login-btn" disabled={loading}>
                    {loading && <FaSpinner className="auth-button-spinner" aria-hidden="true" />}
                    {loading ? "Sending OTP..." : "Get OTP"}
                    {!loading && <FaArrowRight aria-hidden="true" />}
                  </button>
                </form>
              ) : (
                <form onSubmit={verifyLoginOtp}>
                  <p className="login-otp-sent">OTP sent to +91 {normalizeMobile(mobile)}</p>
                  <label className="login-field-label" htmlFor="login-otp">Enter OTP</label>
                  <div className="input-group">
                    <input
                      id="login-otp"
                      className="input-plain"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      placeholder="6-digit OTP"
                      value={otp}
                      onChange={(event) => {
                        setFormError("");
                        setOtp(event.target.value);
                      }}
                      maxLength={8}
                      required
                    />
                  </div>
                  {betaHint && (
                    <p className="login-beta" role="status">
                      Beta OTP: <strong>{betaHint}</strong>
                    </p>
                  )}
                  {formError && <p className="login-error" role="alert">{formError}</p>}
                  <button type="submit" className="login-btn" disabled={loading}>
                    {loading && <FaSpinner className="auth-button-spinner" aria-hidden="true" />}
                    {loading ? "Verifying..." : "Verify and continue"}
                    {!loading && <FaArrowRight aria-hidden="true" />}
                  </button>
                  <div className="login-otp-actions">
                    <button
                      type="button"
                      className="text-link"
                      disabled={loading}
                      onClick={() => {
                        setOtpStep("mobile");
                        setOtp("");
                        setBetaHint("");
                        setFormError("");
                      }}
                    >
                      Change number
                    </button>
                    <button type="button" className="text-link" disabled={loading} onClick={resendLoginOtp}>
                      Resend OTP
                    </button>
                  </div>
                </form>
              )}
            </div>
          ) : (
            <div id="login-panel-password" role="tabpanel" aria-labelledby="login-tab-password">
              <form onSubmit={loginHandler}>
                <label className="login-field-label" htmlFor="login-identifier">Email or mobile number</label>
                <div className="input-group">
                  <input
                    id="login-identifier"
                    className="input-plain"
                    type="text"
                    name="identifier"
                    placeholder="Email or mobile number"
                    value={formData.identifier}
                    onChange={handleLoginChange}
                    autoComplete="username"
                    required
                  />
                </div>

                <label className="login-field-label" htmlFor="login-password">Password</label>
                <div className="input-group">
                  <input
                    id="login-password"
                    className="input-plain input-with-action"
                    type={showPassword ? "text" : "password"}
                    name="password"
                    placeholder="Enter your password"
                    value={formData.password}
                    onChange={handleLoginChange}
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword((current) => !current)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <FaEyeSlash aria-hidden="true" /> : <FaEye aria-hidden="true" />}
                  </button>
                </div>

                <div className="login-options">
                  <button type="button" className="text-link" onClick={() => openModal("forgot")}>
                    Forgot password?
                  </button>
                </div>

                {formError && <p className="login-error" role="alert">{formError}</p>}
                <button type="submit" className="login-btn" disabled={loading}>
                  {loading && <FaSpinner className="auth-button-spinner" aria-hidden="true" />}
                  {loading ? "Signing in..." : "Sign in"}
                  {!loading && <FaArrowRight aria-hidden="true" />}
                </button>
              </form>
            </div>
          )}

          <p className="signup-text">
            New to {storeDetails.brand}?
            <button type="button" className="text-link" onClick={() => openModal("signup")}>
              Create an account
            </button>
          </p>
          <Link to="/" className="login-home-link">Continue browsing as a guest</Link>
        </section>
      </main>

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
                      {isBetaOtp() && <small>Beta OTP: {BETA_OTP}</small>}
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
                      {isBetaOtp() && <small>Beta OTP: {BETA_OTP}</small>}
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
