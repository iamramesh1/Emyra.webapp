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
