import env from "./env";

export const BETA_OTP = "123456";

export const isBetaOtp = () => {
  const mode = String(import.meta.env.VITE_OTP_MODE || env.ENV || "").toLowerCase();
  return mode === "development" || mode === "beta" || mode === "dev";
};

export const isLoggedIn = () => Boolean(localStorage.getItem("accessToken"));

export const normalizeMobile = (value) => {
  const digits = String(value || "").replace(/\D/g, "");
  if (digits.length > 10 && digits.startsWith("91")) return digits.slice(-10);
  return digits;
};

export const isValidMobile = (value) => normalizeMobile(value).length === 10;

export const isValidEmail = (value) => {
  const email = String(value || "").trim();
  return !email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
};

const JUNK_COPY = /cloud worker|emyra\.webapp|ecom\.agentsolution|github account|nothing has been changed yet/i;

export const cleanStorefrontCopy = (value, fallback = "") => {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (!text || JUNK_COPY.test(text)) return fallback;
  const sentences = text.split(/(?<=\.)\s+/).filter(Boolean);
  if (sentences.length >= 3 && sentences.every((sentence) => sentence === sentences[0])) {
    return sentences[0];
  }
  return text;
};

export const betaChallenge = (result) => {
  const otp = result?.otp ?? result?.Otp ?? "";
  const flag = result?.isBeta ?? result?.IsBeta;
  const showBeta = Boolean(otp) || flag === true || (flag == null && isBetaOtp());
  return {
    showBeta,
    code: showBeta ? String(otp || BETA_OTP) : "",
  };
};
