import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { FaTimes } from "react-icons/fa";
import authService from "./authservice";
import { loginSuccess } from "./authSlice";
import cartService from "../../services/cartService";
import { betaChallenge, isValidEmail, isValidMobile, normalizeMobile } from "../../config/otp";
import "./mobileOtpLogin.css";

const challengeIdOf = (result) => result?.challengeId ?? result?.ChallengeId;

export default function MobileOtpLogin({ open, title = "Login to continue", onClose, onSuccess }) {
  const dispatch = useDispatch();
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [step, setStep] = useState("mobile");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [betaHint, setBetaHint] = useState("");
  const [liveHint, setLiveHint] = useState("");

  const resetAndClose = () => {
    if (busy) return;
    setStep("mobile");
    setOtp("");
    setChallengeId("");
    setError("");
    setBetaHint("");
    setLiveHint("");
    onClose?.();
  };

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape" && !busy) {
        setStep("mobile");
        setOtp("");
        setChallengeId("");
        setError("");
        setBetaHint("");
        setLiveHint("");
        onClose?.();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy, onClose]);

  if (!open) return null;

  const sendOtp = async (event) => {
    event.preventDefault();
    if (!isValidMobile(mobile)) {
      setError("Enter a valid 10-digit mobile number.");
      return;
    }
    if (!isValidEmail(email)) {
      setError("Enter a valid email address, or leave email blank.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const payload = { mobileNumber: normalizeMobile(mobile) };
      if (email.trim()) payload.email = email.trim().toLowerCase();
      const result = await authService.requestLoginOtp(payload);
      const id = challengeIdOf(result);
      if (!id) throw new Error("The login API did not return a verification challenge.");
      setChallengeId(id);
      setStep("otp");
      const beta = betaChallenge(result);
      setBetaHint(beta.code);
      setLiveHint(beta.showBeta ? "" : `OTP sent to +91 ${normalizeMobile(mobile)}. Enter the 6-digit code to continue.`);
      if (beta.code) setOtp(beta.code);
      else setOtp("");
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
            <label htmlFor="otp-email">Email (optional)</label>
            <input
              id="otp-email"
              type="email"
              autoComplete="email"
              placeholder="Optional email for an OTP copy"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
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
            {liveHint && <p className="otp-live" role="status">{liveHint}</p>}
            {email.trim() && (
              <p className="otp-live" role="status">Email entered: {email.trim()}. An OTP copy is sent to this address when email delivery is available.</p>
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
