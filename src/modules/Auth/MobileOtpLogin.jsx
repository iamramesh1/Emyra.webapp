import { useState } from "react";
import { useDispatch } from "react-redux";
import { FaTimes } from "react-icons/fa";
import authService from "./authservice";
import { loginSuccess } from "./authSlice";
import cartService from "../../services/cartService";
import { BETA_OTP, isBetaOtp, isValidMobile, normalizeMobile } from "../../config/otp";
import "./mobileOtpLogin.css";

const challengeIdOf = (result) => result?.challengeId ?? result?.ChallengeId;
const otpOf = (result) => result?.otp ?? result?.Otp;
const betaOf = (result) => result?.isBeta ?? result?.IsBeta ?? isBetaOtp();

export default function MobileOtpLogin({ open, title = "Login to continue", onClose, onSuccess }) {
  const dispatch = useDispatch();
  const [mobile, setMobile] = useState("");
  const [otp, setOtp] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [step, setStep] = useState("mobile");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [betaHint, setBetaHint] = useState("");

  if (!open) return null;

  const resetAndClose = () => {
    if (busy) return;
    setStep("mobile");
    setOtp("");
    setChallengeId("");
    setError("");
    setBetaHint("");
    onClose?.();
  };

  const sendOtp = async (event) => {
    event.preventDefault();
    if (!isValidMobile(mobile)) {
      setError("Enter a valid 10-digit mobile number.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await authService.requestLoginOtp({ mobileNumber: normalizeMobile(mobile) });
      const id = challengeIdOf(result);
      if (!id) throw new Error("The login API did not return a verification challenge.");
      setChallengeId(id);
      setStep("otp");
      const showBeta = betaOf(result);
      const betaCode = otpOf(result) || (showBeta ? BETA_OTP : "");
      setBetaHint(showBeta && betaCode ? betaCode : "");
      if (showBeta && betaCode) setOtp(betaCode);
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Unable to send OTP.");
    } finally {
      setBusy(false);
    }
  };

  const verifyOtp = async (event) => {
    event.preventDefault();
    if (!/^\d{4,8}$/.test(otp.trim())) {
      setError("Enter the OTP sent to your mobile number.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const auth = await authService.verifyLoginOtp({ challengeId, otp: otp.trim() });
      if (!auth?.accessToken || !auth?.user) {
        throw new Error("Login succeeded but the session details were missing.");
      }
      dispatch(loginSuccess(auth));
      await cartService.mergeGuestCart?.();
      onSuccess?.(auth);
    } catch (err) {
      setError(err.response?.data?.message || err.message || "The OTP is invalid or has expired.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="otp-overlay" role="presentation" onClick={resetAndClose}>
      <section className="otp-dialog" role="dialog" aria-modal="true" aria-labelledby="otp-title" onClick={(event) => event.stopPropagation()}>
        <button type="button" className="otp-close" onClick={resetAndClose} aria-label="Close login">
          <FaTimes />
        </button>
        <p className="otp-kicker">Secure checkout</p>
        <h2 id="otp-title">{title}</h2>
        <p className="otp-copy">Enter your mobile number to receive an OTP. You can use the same number to login next time.</p>

        {step === "mobile" ? (
          <form onSubmit={sendOtp}>
            <label htmlFor="otp-mobile">Mobile number</label>
            <input
              id="otp-mobile"
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              placeholder="10-digit mobile number"
              value={mobile}
              onChange={(event) => setMobile(event.target.value)}
            />
            {error && <p className="otp-error" role="alert">{error}</p>}
            <button type="submit" disabled={busy}>{busy ? "Sending OTP…" : "Get OTP"}</button>
          </form>
        ) : (
          <form onSubmit={verifyOtp}>
            <label htmlFor="otp-code">Enter OTP</label>
            <input
              id="otp-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="6-digit OTP"
              value={otp}
              onChange={(event) => setOtp(event.target.value)}
            />
            {betaHint && (
              <p className="otp-beta" role="status">Beta OTP: <strong>{betaHint}</strong></p>
            )}
            {error && <p className="otp-error" role="alert">{error}</p>}
            <button type="submit" disabled={busy}>{busy ? "Verifying…" : "Verify and continue"}</button>
            <button type="button" className="otp-link" disabled={busy} onClick={() => { setStep("mobile"); setOtp(""); setError(""); }}>
              Change mobile number
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
