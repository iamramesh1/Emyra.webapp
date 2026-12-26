// Place next to OrderManage.jsx. Shared by OrderManage, ShipmentPanel and DeliveryPartners.
import { useEffect } from "react";
import { FaCheckCircle, FaExclamationCircle } from "react-icons/fa";

export const inputStyle = {
  background: "var(--surface2)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  padding: "10px 12px",
  color: "var(--text)",
  fontSize: 14,
  outline: "none",
  width: "100%",
  boxSizing: "border-box",
  fontFamily: "inherit",
};

export const overlayStyle = {
  position: "fixed",
  inset: 0,
  background: "rgba(0,0,0,0.55)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  zIndex: 999,
  padding: 20,
};

export const primaryButtonStyle = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  padding: "11px 20px",
  background: "var(--accent)",
  color: "#fff",
  border: "none",
  borderRadius: 10,
  fontWeight: 600,
  fontSize: 14,
  cursor: "pointer",
};

export const secondaryButtonStyle = {
  padding: "11px 20px",
  background: "var(--surface2)",
  color: "var(--text)",
  border: "1px solid var(--border)",
  borderRadius: 10,
  fontWeight: 600,
  fontSize: 14,
  cursor: "pointer",
};

export const iconButtonStyle = {
  width: 34,
  height: 34,
  borderRadius: 8,
  border: "1px solid var(--border)",
  background: "var(--surface2)",
  color: "var(--text2)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
};

export const filterLabelStyle = {
  display: "block",
  fontSize: 11,
  color: "var(--text2)",
  fontWeight: 600,
  textTransform: "uppercase",
  letterSpacing: "0.5px",
  marginBottom: 6,
};

export const sectionHeadingStyle = {
  fontSize: 15,
  fontWeight: 700,
  marginBottom: 12,
};

const TONES = {
  good: { bg: "rgba(34,197,94,0.15)", fg: "var(--success)" },
  bad: { bg: "rgba(239,68,68,0.15)", fg: "#f87171" },
  warn: { bg: "rgba(234,179,8,0.15)", fg: "#eab308" },
  info: { bg: "rgba(59,130,246,0.15)", fg: "#3b82f6" },
  neutral: { bg: "rgba(148,163,184,0.15)", fg: "var(--text2)" },
};

export function Pill({ text, tone = "neutral" }) {
  const c = TONES[tone] || TONES.neutral;
  return (
    <span style={{ fontSize: 12, fontWeight: 600, padding: "4px 10px", borderRadius: 999, background: c.bg, color: c.fg, whiteSpace: "nowrap" }}>
      {text || "Unknown"}
    </span>
  );
}

export function Toast({ toast, onClose }) {
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(onClose, 3500);
    return () => clearTimeout(t);
  }, [toast, onClose]);

  if (!toast) return null;
  const isError = toast.type === "error";

  return (
    <div
      style={{
        position: "fixed",
        bottom: 28,
        right: 28,
        zIndex: 1000,
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "14px 18px",
        borderRadius: "var(--radius)",
        background: isError ? "#3b1414" : "#0f2e1f",
        border: `1px solid ${isError ? "#b91c1c" : "var(--success)"}`,
        color: "#fff",
        minWidth: 260,
        maxWidth: 420,
        boxShadow: "0 10px 30px rgba(0,0,0,0.35)",
      }}
    >
      {isError ? <FaExclamationCircle color="#f87171" /> : <FaCheckCircle color="var(--success)" />}
      <span style={{ fontSize: 14 }}>{toast.message}</span>
    </div>
  );
}