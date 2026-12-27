import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  FaBoxOpen, FaCheck, FaChevronLeft, FaChevronRight, FaEnvelope, FaFileAlt, FaLock, FaMapMarkerAlt, FaPhoneAlt, FaShieldAlt, FaShoppingBag, FaTruck, FaUndoAlt,
} from "react-icons/fa";
import { descriptionLines } from "./landingPageModel";
import storeDetails from "../../../config/storeDetails";

// Design of the public campaign landing page: offer, product photo and Buy now stay together.
//   page         form-shaped page (landingPageModel.mapPageFromApi)
//   product      product with options: live data merged with the saved copy (landingPageModel.mergeProduct)
//   getBuyTo     (variant|null) => checkout URL
//   ratingSlot   node shown under the title
//   reviewsSlot  node shown in the reviews section

const BADGE_ICONS = [FaShieldAlt, FaUndoAlt, FaLock, FaTruck];

// which variant fields make up the choices for each variation type
const AXES = { Colour: ["colour"], ColourSize: ["colour", "size"], NumberOfItems: ["itemCount"], Style: ["style"] };
const AXIS_TITLE = { colour: "Finish.", size: "Size.", itemCount: "Pack.", style: "Style." };
const AXIS_SUB = { colour: "Pick your favourite.", size: "Choose the right fit.", itemCount: "How many do you need?", style: "Choose your style." };
const AXIS_LABEL = { colour: "Colour", size: "Size", itemCount: "Pack", style: "Style" };

const money = (n) => `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
const optionLabel = (axis, value) => (axis === "itemCount" ? `Pack of ${value}` : value);
const cssColour = (name) => String(name).toLowerCase().replace(/\s+/g, "");
const isCssColour = (name) => typeof CSS !== "undefined" && Boolean(name) && CSS.supports?.("color", cssColour(name));

// black or white text, whichever reads better on the given #rrggbb colour
function readableOn(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || "").trim());
  if (!m) return "#ffffff";
  const n = parseInt(m[1], 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? "#111111" : "#ffffff";
}

// Apple-style section heading: bold first sentence, grey second sentence
function Heading({ a, b }) {
  return <h2 className="lx-h2" data-reveal><b>{a}</b>{b ? <span> {b}</span> : null}</h2>;
}

// The page sits inside the site layout. If the site header is fixed or sticky, the bar below it must stick under that header.
function useStickyOffset(rootRef) {
  const [top, setTop] = useState(0);
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      let bottom = 0;
      document.querySelectorAll("header, nav, [role='banner']").forEach((el) => {
        if (rootRef.current?.contains(el)) return;
        const position = getComputedStyle(el).position;
        if (position !== "fixed" && position !== "sticky") return;
        const r = el.getBoundingClientRect();
        if (r.height > 0 && r.top <= 1 && r.bottom > 0) bottom = Math.max(bottom, r.bottom);
      });
      setTop(Math.round(bottom));
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [rootRef]);
  return top;
}

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
.lx { --lx-top: 0px; isolation: isolate; font-family: Inter, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  font-size: 16px; line-height: 1.6; letter-spacing: 0; background:
    radial-gradient(ellipse at 12% -10%, color-mix(in srgb, var(--lx-accent) 18%, transparent), transparent 28rem),
    radial-gradient(ellipse at 90% 8%, color-mix(in srgb, #f4c56d 22%, transparent), transparent 22rem),
    var(--lx-bg); color: var(--lx-fg); -webkit-font-smoothing: antialiased; overflow-x: clip; }
.lx *, .lx *::before, .lx *::after { box-sizing: border-box; }
.lx img, .lx video { max-width: 100%; display: block; }
.lx h1, .lx h2, .lx h3, .lx p, .lx ul { margin: 0; }
.lx h1, .lx h2 { text-wrap: balance; }
.lx p, .lx h1, .lx h2, .lx li, .lx dd, .lx dt, .lx summary, .lx b, .lx span { overflow-wrap: break-word; word-break: normal; hyphens: manual; }
.lx-wrap { width: min(1160px, calc(100% - 40px)); margin: 0 auto; }
.lx-section { padding: clamp(48px, 7vw, 88px) 0; scroll-margin-top: calc(var(--lx-top) + 96px); }
.lx-alt { background: var(--lx-alt); }

/* ---------- type ---------- */
.lx-h1 { font-size: clamp(1.875rem, 3.8vw, 3rem); font-weight: 700; letter-spacing: -.02em; line-height: 1.15; }
.lx-h2 { font-size: clamp(1.75rem, 3.4vw, 2.5rem); font-weight: 700; letter-spacing: -.015em; line-height: 1.2; margin-bottom: 28px; }
.lx-h2 span { color: var(--lx-muted); }
.lx-lead { font-size: 1.1875rem; color: var(--lx-muted); line-height: 1.42; white-space: pre-line; max-width: 62ch; }
.lx-eyebrow { display: block; font-size: .8125rem; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; color: var(--lx-accent); margin-bottom: 8px; }
.lx-small { font-size: .8125rem; color: var(--lx-muted); }

/* ---------- bar that sticks under the site header ---------- */
.lx-nav { position: sticky; top: var(--lx-top); z-index: 40; background: color-mix(in srgb, var(--lx-bg) 92%, transparent); -webkit-backdrop-filter: saturate(160%) blur(18px); backdrop-filter: saturate(160%) blur(18px); border-bottom: 1px solid var(--lx-line); box-shadow: 0 8px 26px color-mix(in srgb, var(--lx-fg) 4%, transparent); }
.lx-nav-row { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 64px; }
.lx-brand { display: inline-flex; align-items: center; gap: 10px; color: var(--lx-fg); text-decoration: none; font-weight: 800; letter-spacing: .08em; }
.lx-brand span { display: grid; width: 34px; height: 34px; place-items: center; border-radius: 10px; background: var(--lx-accent); color: var(--lx-on-accent); }
.lx-nav-name { font-size: 1.05rem; font-weight: 600; letter-spacing: -.02em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
.lx-offer { display: inline-flex; align-items: center; gap: 8px; width: fit-content; margin-bottom: 4px; padding: 6px 12px; border-radius: 999px; background: #123f3a; color: #f4faf8; font-size: .78rem; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
.lx-points { display: grid; gap: 10px; margin: 16px 0 0; padding: 0; list-style: none; }
.lx-points li { display: flex; gap: 10px; align-items: flex-start; color: var(--lx-fg); font-size: .98rem; line-height: 1.45; }
.lx-points svg { flex: none; margin-top: 4px; color: var(--lx-accent); }
.lx-trust { display: flex; flex-wrap: wrap; gap: 10px 16px; margin-top: 18px; color: var(--lx-muted); font-size: .875rem; }
.lx-trust span { display: inline-flex; align-items: center; gap: 7px; }
.lx-nav-right { display: flex; align-items: center; gap: 14px; flex: none; }
.lx-nav-price { font-size: .9375rem; font-weight: 600; white-space: nowrap; }
.lx-nav-buy { opacity: 1; }
.lx-nav-sub { display: none; border-top: 1px solid var(--lx-line); }
.lx-nav-sub ul { list-style: none; padding: 0; display: flex; justify-content: flex-end; align-items: center; min-height: 44px; font-size: .875rem; }
.lx-nav-sub li { display: flex; align-items: center; gap: 8px; padding: 0 22px; }
.lx-nav-sub li + li { border-left: 1px solid var(--lx-line); }
.lx-nav-sub li:last-child { padding-right: 0; }
.lx-nav-sub svg { font-size: 1.2rem; }
@media (min-width: 960px) { .lx-nav-sub { display: block; } }
@media (max-width: 599px) { .lx-nav-price { display: none; } .lx-nav-name { font-size: 1.125rem; } }

/* ---------- buttons ---------- */
.lx-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: .85rem 1.7rem; border: 0; border-radius: 999px;
  background: var(--lx-accent); color: var(--lx-on-accent); font: inherit; font-size: 1rem; font-weight: 600; letter-spacing: -.01em; cursor: pointer; text-decoration: none;
  box-shadow: 0 10px 24px color-mix(in srgb, var(--lx-accent) 22%, transparent); transition: transform .2s, filter .2s, box-shadow .2s; }
.lx-btn:hover { filter: brightness(1.08); transform: translateY(-2px); box-shadow: 0 14px 30px color-mix(in srgb, var(--lx-accent) 30%, transparent); }
.lx-btn:focus-visible, .lx-opt:focus-visible, .lx-swatch:focus-visible, .lx-thumb:focus-visible, .lx-arrow:focus-visible, .lx-rail-btn:focus-visible, .lx summary:focus-visible, .lx-pill:focus-visible {
  outline: 3px solid color-mix(in srgb, var(--lx-accent) 60%, transparent); outline-offset: 3px; }
.lx-btn.sm { padding: .42rem 1rem; font-size: .875rem; }
.lx-btn.block { width: 100%; padding: 1rem 1.7rem; }
.lx-btn.light { background: var(--lx-bg); color: var(--lx-fg); }
.lx-btn:disabled { opacity: .5; cursor: not-allowed; transform: none; filter: none; }

/* ---------- title + buy ---------- */
.lx-buy { position: relative; padding: clamp(22px, 4vw, 40px) 0 clamp(36px, 5vw, 64px); background: radial-gradient(ellipse at 78% 24%, color-mix(in srgb, var(--lx-accent) 10%, transparent), transparent 34rem); }
.lx-hero { display: grid; gap: 22px; align-items: start; }
.lx-hero > * { min-width: 0; }
.lx-hero-copy, .lx-hero-more { display: grid; gap: 12px; }
.lx-hero-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-top: 6px; }
.lx-hero-actions .lx-btn { min-width: 180px; }
.lx-save { font-size: .95rem; font-weight: 700; color: var(--lx-accent); }
@media (min-width: 960px) {
  .lx-hero { grid-template-columns: minmax(0, 1.02fr) minmax(320px, .98fr); gap: 18px 48px; align-items: center; }
  .lx-hero-copy { grid-column: 1; grid-row: 1; }
  .lx-gallery { grid-column: 2; grid-row: 1 / span 2; }
  .lx-hero-more { grid-column: 1; grid-row: 2; }
}
.lx-top { display: grid; gap: 20px; align-items: start; margin-bottom: clamp(30px, 4vw, 50px); }
.lx-top > * { min-width: 0; }
@media (min-width: 960px) { .lx-top { grid-template-columns: minmax(0, 1fr) auto; gap: 40px; } }
.lx-top > div:first-child { max-width: 760px; }
.lx-eyebrow { width: fit-content; padding: 7px 12px; border: 1px solid color-mix(in srgb, var(--lx-accent) 22%, transparent); border-radius: 999px; background: color-mix(in srgb, var(--lx-accent) 8%, var(--lx-bg)); }
.lx-h1 { max-width: min(18em, 100%); font-weight: 800; letter-spacing: -.03em; line-height: 1.15; }
.lx-full-title { margin-top: 10px; color: var(--lx-muted); font-size: 1rem; line-height: 1.45; }
.lx-from { margin-top: 14px; font-size: 1.5rem; }
.lx-from b { font-weight: 800; }
.lx-from s { margin: 0 8px 0 10px; color: var(--lx-muted); font-size: 1.0625rem; }
.lx-from em { font-style: normal; font-weight: 600; color: var(--lx-accent); font-size: 1.0625rem; }
.lx-top .lx-lead { margin-top: 14px; font-size: 1.0625rem; }
.lx-pills { display: flex; flex-direction: column; align-items: flex-start; gap: 12px; }
@media (min-width: 960px) { .lx-pills { align-items: flex-end; } }
.lx-pill { display: inline-flex; align-items: center; gap: 8px; padding: .7rem 1.2rem; border-radius: 999px; background: var(--lx-alt); color: var(--lx-fg); font-size: .875rem; text-decoration: none; }
.lx-pill:hover { background: color-mix(in srgb, var(--lx-fg) 10%, var(--lx-bg)); }

.lx-buy-grid { display: grid; gap: 32px; align-items: start; }
.lx-buy-grid > * { min-width: 0; }
@media (min-width: 960px) { .lx-buy-grid { grid-template-columns: minmax(0, 7fr) minmax(0, 4fr); gap: 72px; } .lx-gallery { position: sticky; top: calc(var(--lx-top) + 140px); } }
.lx-buy-grid.no-image { grid-template-columns: minmax(0, 1fr); }
.lx-buy-grid.no-image .lx-config { width: min(100%, 760px); margin: 0 auto; }
.lx-stage { position: relative; isolation: isolate; background: radial-gradient(ellipse at 50% 30%, color-mix(in srgb, var(--lx-accent) 12%, var(--lx-bg)), var(--lx-alt) 70%); border: 1px solid var(--lx-line); border-radius: 32px; overflow: hidden; box-shadow: 0 28px 80px color-mix(in srgb, var(--lx-fg) 12%, transparent); cursor: zoom-in; }
.lx-stage img { width: 100%; aspect-ratio: 1 / 1; max-height: min(58vh, 540px); object-fit: contain; background: #fff; animation: lx-fade .4s ease; transition: transform .65s cubic-bezier(.2,.7,.2,1); }
@media (hover: hover) and (prefers-reduced-motion: no-preference) { .lx-stage:hover img { transform: scale(1.12); } }
@keyframes lx-fade { from { opacity: 0; } to { opacity: 1; } }
.lx-arrow { position: absolute; top: 50%; transform: translateY(-50%); width: 56px; height: 56px; border-radius: 50%; border: 0; display: grid; place-items: center; cursor: pointer;
  background: color-mix(in srgb, var(--lx-bg) 76%, transparent); color: var(--lx-fg); -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px);
  box-shadow: 0 4px 16px color-mix(in srgb, var(--lx-fg) 14%, transparent); transition: background .2s, transform .2s, box-shadow .2s; }
.lx-arrow:hover { background: var(--lx-bg); box-shadow: 0 8px 24px color-mix(in srgb, var(--lx-fg) 20%, transparent); }
.lx-arrow.prev { left: 16px; } .lx-arrow.next { right: 16px; }
.lx-stage-count { position: absolute; right: 18px; bottom: 18px; padding: 7px 12px; border: 1px solid color-mix(in srgb, var(--lx-bg) 45%, transparent); border-radius: 999px;
  background: color-mix(in srgb, var(--lx-bg) 76%, transparent); color: var(--lx-fg); -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px); font-size: .8125rem; font-weight: 600; }
@media (max-width: 599px) {
  .lx-arrow { width: 42px; height: 42px; }
  .lx-stage img { max-height: 320px; }
  .lx-hero-actions .lx-btn { width: 100%; }
}
.lx-thumbs { display: flex; gap: 10px; margin-top: 14px; overflow-x: auto; padding: 2px 2px 6px; scrollbar-width: thin; scrollbar-color: color-mix(in srgb, var(--lx-fg) 24%, transparent) transparent; }
.lx-thumb { flex: 0 0 72px; height: 72px; padding: 0; border: 2px solid transparent; border-radius: 14px; overflow: hidden; background: var(--lx-alt); cursor: pointer; opacity: .7; transition: opacity .2s, border-color .2s, transform .2s, box-shadow .2s; }
.lx-thumb:hover { opacity: 1; transform: translateY(-2px); }
.lx-thumb.on { border-color: var(--lx-accent); }
.lx-thumb.on { opacity: 1; box-shadow: 0 4px 14px color-mix(in srgb, var(--lx-accent) 24%, transparent); }
.lx-thumb img { width: 100%; height: 100%; object-fit: cover; }

.lx-config { padding: clamp(22px, 3vw, 34px); border: 1px solid var(--lx-line); border-radius: 28px; background: color-mix(in srgb, var(--lx-bg) 86%, var(--lx-alt)); box-shadow: 0 24px 70px color-mix(in srgb, var(--lx-fg) 9%, transparent); }
.lx-config > * + * { margin-top: 28px; }
.lx-group { border: 0; padding: 0; margin: 0; min-width: 0; }
.lx-group legend { padding: 0; margin-bottom: 20px; font-size: 1.5rem; font-weight: 600; letter-spacing: -.025em; line-height: 1.15; }
.lx-group legend span { color: var(--lx-muted); }
.lx-label { font-size: 1.0625rem; font-weight: 600; margin-bottom: 14px; }
.lx-label span { font-weight: 400; color: var(--lx-muted); }
.lx-swatches { display: flex; flex-wrap: wrap; gap: 16px; }
.lx-swatch { width: 36px; height: 36px; padding: 0; border-radius: 50%; border: 1px solid var(--lx-line); cursor: pointer; position: relative;
  box-shadow: inset 0 0 0 2px color-mix(in srgb, #fff 35%, transparent); transition: box-shadow .2s; }
.lx-swatch.on { box-shadow: 0 0 0 3px var(--lx-bg), 0 0 0 5px var(--lx-accent); }
.lx-swatch.sold { opacity: .4; }
.lx-swatch.sold::after { content: ""; position: absolute; left: 50%; top: -3px; bottom: -3px; width: 2px; background: var(--lx-fg); transform: rotate(45deg); }
.lx-options { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 10px; }
.lx-opt { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; text-align: left; padding: 14px 16px; border-radius: 14px; border: 1.5px solid var(--lx-line);
  background: var(--lx-bg); color: var(--lx-fg); font: inherit; cursor: pointer; transition: border-color .2s; }
.lx-opt:hover { border-color: color-mix(in srgb, var(--lx-fg) 40%, transparent); }
.lx-opt.on { border-color: var(--lx-accent); box-shadow: 0 0 0 1px var(--lx-accent); }
.lx-opt b { font-size: 1rem; font-weight: 600; }
.lx-opt small { font-size: .8125rem; color: var(--lx-muted); }
.lx-opt.sold { opacity: .55; }
.lx-box { padding: 16px 18px; border-radius: 16px; background: var(--lx-alt); }
.lx-box b { display: block; margin-bottom: 4px; }
.lx-box li { margin-left: 18px; color: var(--lx-muted); font-size: .9375rem; }
.lx-perks { list-style: none; padding: 0; display: grid; gap: 10px; }
.lx-perks li { display: flex; align-items: center; gap: 10px; font-size: .9375rem; color: var(--lx-muted); }
.lx-perks svg { color: var(--lx-accent); flex: none; }
@media (min-width: 960px) { .lx-perks { display: none; } }

/* ---------- content sections ---------- */
.lx-statement { font-size: clamp(1.4rem, 3vw, 2.1rem); font-weight: 600; letter-spacing: -.025em; line-height: 1.28; max-width: 30em; white-space: pre-line; text-wrap: balance; }
.lx-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 16px; }
.lx-card { background: linear-gradient(145deg, color-mix(in srgb, var(--lx-accent) 7%, var(--lx-bg)), var(--lx-alt)); border: 1px solid var(--lx-line); border-radius: 22px; padding: 26px; display: flex; gap: 14px; align-items: flex-start; font-weight: 500; min-width: 0; box-shadow: 0 12px 32px color-mix(in srgb, var(--lx-fg) 4%, transparent); transition: transform .25s ease, box-shadow .25s ease; }
.lx-card:hover { transform: translateY(-4px); box-shadow: 0 20px 42px color-mix(in srgb, var(--lx-fg) 9%, transparent); }
.lx-card svg { flex: none; margin-top: 5px; color: var(--lx-accent); }
.lx-card b { display: block; font-size: 1.02rem; letter-spacing: -.015em; }
.lx-card span { display: block; margin-top: 4px; color: var(--lx-muted); font-weight: 400; font-size: .95rem; line-height: 1.45; }
.lx-chapter { display: grid; gap: 36px; align-items: center; }
.lx-chapter > * { min-width: 0; }
.lx-chapter img { width: 100%; border: 1px solid var(--lx-line); border-radius: 28px; box-shadow: 0 24px 64px color-mix(in srgb, var(--lx-fg) 12%, transparent); }
.lx-chapter h2 { margin-bottom: 0; }
.lx-chapter p { color: var(--lx-muted); margin-top: 16px; white-space: pre-line; max-width: 46ch; font-size: 1.125rem; }
@media (min-width: 900px) { .lx-chapter { grid-template-columns: 1fr 1fr; gap: 72px; } .lx-chapter.rev > :first-child { order: 2; } }
.lx-rail { display: flex; gap: 16px; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none;
  padding: 4px max(20px, calc((100% - 1160px) / 2)) 24px; scroll-padding: 0 max(20px, calc((100% - 1160px) / 2)); }
.lx-rail::-webkit-scrollbar { display: none; }
.lx-rail > * { flex: 0 0 min(86vw, 700px); scroll-snap-align: start; margin: 0; }
.lx-rail img { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; border-radius: 28px; }
.lx-rail-nav { display: flex; gap: 12px; }
.lx-rail-btn { width: 46px; height: 46px; border-radius: 50%; border: 0; display: grid; place-items: center; cursor: pointer; color: var(--lx-fg);
  background: color-mix(in srgb, var(--lx-fg) 10%, transparent); transition: background .2s; }
.lx-rail-btn:hover { background: color-mix(in srgb, var(--lx-fg) 18%, transparent); }
.lx-video { width: min(960px, 100%); margin-top: 40px; border-radius: 28px; overflow: hidden; background: #000; }
.lx-video video { width: 100%; }
.lx-specs { display: grid; grid-template-columns: 1fr; column-gap: 64px; }
@media (min-width: 800px) { .lx-specs { grid-template-columns: 1fr 1fr; } }
.lx-spec { display: flex; justify-content: space-between; gap: 20px; padding: 16px 0; border-bottom: 1px solid var(--lx-line); }
.lx-spec dt { color: var(--lx-muted); min-width: 0; }
.lx-spec dd { margin: 0; font-weight: 500; text-align: right; min-width: 0; }
.lx-banner { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); }
.lx-banner div { background: linear-gradient(145deg, color-mix(in srgb, var(--lx-accent) 8%, var(--lx-bg)), var(--lx-alt)); border: 1px solid var(--lx-line); border-radius: 24px; padding: 28px; min-width: 0; transition: transform .25s ease, box-shadow .25s ease; }
.lx-banner div:hover { transform: translateY(-3px); box-shadow: 0 16px 38px color-mix(in srgb, var(--lx-fg) 8%, transparent); }
.lx-banner svg { font-size: 1.6rem; color: var(--lx-accent); margin-bottom: 14px; }
.lx-banner b { display: block; font-size: 1.125rem; font-weight: 600; letter-spacing: -.015em; }
.lx-banner span { display: block; margin-top: 4px; color: var(--lx-muted); font-size: .9375rem; }

/* FAQ and policies, with chevrons like Apple */
.lx-acc { border-top: 1px solid var(--lx-line); }
.lx-acc details { border-bottom: 1px solid var(--lx-line); }
.lx-acc summary { list-style: none; cursor: pointer; padding: 20px 0; display: flex; justify-content: space-between; align-items: flex-start; gap: 24px; font-weight: 600; font-size: 1.0625rem; letter-spacing: -.015em; }
.lx-acc summary::-webkit-details-marker { display: none; }
.lx-acc summary::after { content: ""; flex: none; width: 9px; height: 9px; margin-top: 7px; border-right: 2px solid currentColor; border-bottom: 2px solid currentColor;
  transform: rotate(45deg); opacity: .5; transition: transform .25s; }
.lx-acc details[open] summary::after { transform: rotate(-135deg); margin-top: 11px; }
.lx-acc p { color: var(--lx-muted); padding: 0 0 22px; white-space: pre-line; max-width: 72ch; font-size: 1rem; }

/* closing band, footnotes */
.lx-cta { background: radial-gradient(ellipse at 80% 10%, color-mix(in srgb, var(--lx-accent) 28%, transparent), transparent 34rem), linear-gradient(130deg, var(--lx-fg), color-mix(in srgb, var(--lx-fg) 86%, var(--lx-accent))); color: var(--lx-bg); }
.lx-cta .lx-h2 { margin-bottom: 14px; }
.lx-cta .lx-h2 span { color: color-mix(in srgb, var(--lx-bg) 65%, transparent); }
.lx-cta .lx-lead { color: color-mix(in srgb, var(--lx-bg) 70%, transparent); }
.lx-cta .lx-actions { margin-top: 26px; }
.lx-foot { position: relative; overflow: hidden; padding: 38px 0 calc(38px + 72px); font-size: .8125rem; color: var(--lx-muted); border-top: 1px solid var(--lx-line); background: linear-gradient(180deg, color-mix(in srgb, var(--lx-accent) 4%, var(--lx-bg)), var(--lx-bg)); }
.lx-foot-main { display: flex; justify-content: space-between; gap: 28px; align-items: center; padding-bottom: 24px; border-bottom: 1px solid var(--lx-line); }
.lx-foot-brand { display: flex; align-items: center; gap: 12px; }
.lx-foot-brand > span:first-child { display: grid; width: 44px; height: 44px; place-items: center; border-radius: 14px; color: var(--lx-accent); background: color-mix(in srgb, var(--lx-accent) 12%, var(--lx-bg)); font-size: 19px; }
.lx-foot-brand b { display: block; color: var(--lx-fg); font: 700 1rem/1.2 "Inter", "Segoe UI", sans-serif; letter-spacing: .08em; }
.lx-foot-brand small { display: block; margin-top: 4px; font-size: .7rem; letter-spacing: .08em; text-transform: uppercase; }
.lx-foot-contact { display: flex; flex-wrap: wrap; gap: 12px 24px; }
.lx-foot-contact a, .lx-foot-contact > span { display: inline-flex; align-items: center; gap: 8px; color: var(--lx-muted); text-decoration: none; transition: color .2s; }
.lx-foot-contact a:hover, .lx-foot-links a:hover { color: var(--lx-accent); }
.lx-foot-contact svg, .lx-foot-links svg { color: var(--lx-accent); }
.lx-foot-notes { display: flex; flex-wrap: wrap; gap: 8px 22px; padding-top: 18px; }
.lx-foot-links { display: flex; justify-content: space-between; gap: 16px; flex-wrap: wrap; margin-top: 18px; }
.lx-foot-links > span:last-child { display: flex; flex-wrap: wrap; gap: 18px; }
.lx-foot a { color: inherit; transition: color .2s; text-decoration: none; }
.lx-foot-links a { display: inline-flex; align-items: center; gap: 7px; }
@media (max-width: 700px) { .lx-foot-main { align-items: flex-start; flex-direction: column; } .lx-foot-contact { flex-direction: column; gap: 10px; } }
@media (min-width: 960px) { .lx-foot { padding-bottom: 38px; } }

/* mobile buy bar */
.lx-mbar { position: fixed; left: 0; right: 0; bottom: 0; z-index: 45; display: flex; align-items: center; gap: 12px; padding: 10px 16px calc(10px + env(safe-area-inset-bottom));
  background: color-mix(in srgb, var(--lx-bg) 90%, transparent); -webkit-backdrop-filter: saturate(180%) blur(20px); backdrop-filter: saturate(180%) blur(20px);
  border-top: 1px solid var(--lx-line); transform: translateY(110%); transition: transform .35s; }
.lx-mbar.on { transform: none; }
.lx-mbar div { flex: 1; min-width: 0; }
.lx-mbar b { display: block; font-size: .9rem; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.lx-mbar span { font-size: .8125rem; color: var(--lx-muted); }
@media (min-width: 960px) { .lx-mbar { display: none; } }

/* scroll reveal */
.lx [data-reveal] { opacity: 0; transform: translateY(20px); transition: opacity .7s cubic-bezier(.2,.7,.2,1), transform .7s cubic-bezier(.2,.7,.2,1); }
.lx [data-reveal].in { opacity: 1; transform: none; }
@media (prefers-reduced-motion: reduce) {
  .lx [data-reveal] { opacity: 1; transform: none; transition: none; }
  .lx-btn, .lx-nav-buy, .lx-mbar, .lx-stage img, .lx-card, .lx-banner div, .lx-thumb { transition: none; animation: none; }
}
`;

export default function LandingPageRenderer({ page, product, getBuyTo, onBuy, ratingSlot, reviewsSlot }) {
  const rootRef = useRef(null);
  const navRef = useRef(null);
  const titleRef = useRef(null);
  const railRef = useRef(null);
  const [past, setPast] = useState(false);
  const [sel, setSel] = useState({});
  const [active, setActive] = useState(0);
  const stickyTop = useStickyOffset(rootRef);

  const hero = page.slides[0];
  const chapters = page.slides.slice(1);
  const name = product?.name || hero?.title || page.title;
  const nameParts = String(name).split("|").map((part) => part.trim()).filter(Boolean);
  const headline = nameParts[0] || name;
  const subhead = nameParts.slice(1).join(" · ");
  const leadLines = descriptionLines(hero?.description || page.description)
    .filter((line) => (/\s/.test(line) || line.length < 70) && !/^short bullet points$/i.test(line));
  const leadPoints = leadLines.slice(0, 5);
  const splitBenefit = (line) => {
    const cut = line.indexOf(":");
    if (cut > 8 && cut < 52) return { title: line.slice(0, cut).trim(), body: line.slice(cut + 1).trim() };
    return { title: line, body: "" };
  };

  // ----- options (colour / size / pack / style) -----
  const variants = useMemo(() => product?.variants ?? [], [product]);
  const axes = AXES[product?.variantType] ?? [];
  const usable = variants.length > 0 && axes.length > 0;

  useEffect(() => {
    if (!usable) return;
    const first = variants.find((v) => v.stock === null || v.stock > 0) ?? variants[0];
    setSel(Object.fromEntries(axes.map((a) => [a, first[a]])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.id, usable, variants]);

  const current = usable ? (variants.find((v) => axes.every((a) => v[a] === sel[a])) ?? variants[0]) : null;

  const optionsFor = (i) => {
    const pool = variants.filter((v) => axes.slice(0, i).every((a) => v[a] === sel[a]));
    const seen = new Map();
    pool.forEach((v) => {
      const value = v[axes[i]];
      const out = v.stock !== null && v.stock <= 0;
      const e = seen.get(value);
      if (!e) seen.set(value, { value, price: v.price, soldOut: out });
      else { e.price = Math.min(e.price, v.price); e.soldOut = e.soldOut && out; }
    });
    return [...seen.values()];
  };

  const pickOption = (i, value) => {
    const next = { ...sel, [axes[i]]: value };
    for (let j = i + 1; j < axes.length; j += 1) {
      const earlier = variants.filter((v) => axes.slice(0, j).every((a) => v[a] === next[a]));
      if (!earlier.some((v) => v[axes[j]] === next[axes[j]])) next[axes[j]] = earlier[0]?.[axes[j]] ?? "";
    }
    setSel(next);
    setActive(0);
  };

  // ----- price, stock, photos -----
  const price = (current?.price > 0 ? current.price : product?.price) || 0;
  const mrpRaw = (current?.mrp > 0 ? current.mrp : product?.mrp) || 0;
  const mrp = mrpRaw > price ? mrpRaw : 0;
  const off = price && mrp ? Math.round((1 - price / mrp) * 100) : 0;
  const stock = current ? current.stock : product?.stock ?? null;
  const soldOut = stock !== null && stock !== undefined && stock <= 0;
  const buyLabel = hero?.buttonLabel || "Buy now";
  const buyTo = getBuyTo?.(current) ?? "#";

  const fallbackImages = page.gallery.length
    ? page.gallery
    : [...new Set([hero?.imageUrl, ...(product?.imageUrls ?? [])].filter(Boolean))];
  const images = current?.images?.length ? current.images : fallbackImages;
  const imageIndex = Math.min(active, Math.max(images.length - 1, 0));
  const stageImage = images[imageIndex] || "";
  const step = (dir) => setActive((imageIndex + dir + images.length) % images.length);

  // ----- which sections exist -----
  const hasHighlights = page.highlights.length > 0;
  const hasGallery = page.gallery.length > 1 || Boolean(page.videoUrl);
  const hasSpecs = page.specs.length > 0;
  const hasPolicies = page.policies.length > 0;
  const hasFaqs = page.faqs.length > 0;

  const style = {
    "--lx-top": `${stickyTop}px`,
    "--lx-bg": page.backgroundColor,
    "--lx-fg": page.textColor,
    "--lx-accent": page.buttonColor,
    "--lx-on-accent": readableOn(page.buttonColor),
    "--lx-alt": `color-mix(in srgb, ${page.textColor} 5%, ${page.backgroundColor})`,
    "--lx-muted": `color-mix(in srgb, ${page.textColor} 62%, ${page.backgroundColor})`,
    "--lx-line": `color-mix(in srgb, ${page.textColor} 15%, transparent)`,
    // the review form styles (LandingPageView.css) use these names
    "--lp-bg": page.backgroundColor,
    "--lp-fg": page.textColor,
    "--lp-btn": page.buttonColor,
    "--lp-soft": `color-mix(in srgb, ${page.textColor} 6%, ${page.backgroundColor})`,
    "--lp-line": `color-mix(in srgb, ${page.textColor} 15%, transparent)`,
  };

  // the Buy button appears in the bar once the title has scrolled away
  useEffect(() => {
    if (!titleRef.current || !("IntersectionObserver" in window)) return undefined;
    const offset = Math.round(stickyTop + (navRef.current?.offsetHeight ?? 52));
    const io = new IntersectionObserver(
      ([entry]) => setPast(!entry.isIntersecting && entry.boundingClientRect.top < 0),
      { rootMargin: `-${offset}px 0px 0px 0px` }
    );
    io.observe(titleRef.current);
    return () => io.disconnect();
  }, [stickyTop]);

  useEffect(() => {
    const html = document.documentElement;
    const previous = html.style.scrollBehavior;
    html.style.scrollBehavior = "smooth";
    return () => { html.style.scrollBehavior = previous; };
  }, []);

  useEffect(() => {
    const els = rootRef.current?.querySelectorAll("[data-reveal]") ?? [];
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce || !("IntersectionObserver" in window)) { els.forEach((el) => el.classList.add("in")); return undefined; }
    const io = new IntersectionObserver(
      (entries) => entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } }),
      { threshold: 0.1, rootMargin: "0px 0px -6% 0px" }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [page, product, reviewsSlot]);

  const scrollRail = (dir) => {
    const el = railRef.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  };

  const buyButton = (className = "") =>
    soldOut ? (
      <button type="button" className={`lx-btn ${className}`} disabled>Out of stock</button>
    ) : onBuy ? (
      <button type="button" className={`lx-btn ${className}`} onClick={() => onBuy(current)}><FaShoppingBag /> {buyLabel}</button>
    ) : (
      <Link className={`lx-btn ${className}`} to={buyTo}><FaShoppingBag /> {buyLabel}</Link>
    );

  const renderGroup = (axis, i) => {
    const options = optionsFor(i);
    const asSwatches = axis === "colour" && options.length > 0 && options.every((o) => isCssColour(o.value));
    return (
      <fieldset className="lx-group" key={axis}>
        <legend><b>{AXIS_TITLE[axis]}</b> <span>{AXIS_SUB[axis]}</span></legend>
        <p className="lx-label">{AXIS_LABEL[axis]} <span>{optionLabel(axis, sel[axis] ?? "")}{current ? ` · ${money(current.price)}` : ""}</span></p>
        {asSwatches ? (
          <div className="lx-swatches" role="radiogroup" aria-label={AXIS_LABEL[axis]}>
            {options.map((o) => {
              const on = sel[axis] === o.value;
              return (
                <button key={o.value} type="button" role="radio" aria-checked={on} aria-label={`${o.value}${o.soldOut ? ", out of stock" : ""}`} title={o.value}
                  className={`lx-swatch${on ? " on" : ""}${o.soldOut ? " sold" : ""}`} style={{ background: cssColour(o.value) }} onClick={() => pickOption(i, o.value)} />
              );
            })}
          </div>
        ) : (
          <div className="lx-options" role="radiogroup" aria-label={AXIS_LABEL[axis]}>
            {options.map((o) => {
              const on = sel[axis] === o.value;
              return (
                <button key={o.value} type="button" role="radio" aria-checked={on} className={`lx-opt${on ? " on" : ""}${o.soldOut ? " sold" : ""}`} onClick={() => pickOption(i, o.value)}>
                  <b>{optionLabel(axis, o.value)}</b>
                  <small>{o.soldOut ? "Out of stock" : money(o.price)}</small>
                </button>
              );
            })}
          </div>
        )}
      </fieldset>
    );
  };

  return (
    <div className="lx" style={style} ref={rootRef}>
      <style>{CSS}</style>

      {/* ---------- bar: stays in the page and sticks under the site header ---------- */}
      <header className={`lx-nav${past ? " past" : ""}`} ref={navRef}>
        <div className="lx-wrap lx-nav-row">
          <Link to="/" className="lx-brand" aria-label={`${storeDetails.brand} home`}>
            <span><FaShieldAlt aria-hidden="true" /></span>
            {storeDetails.brand}
          </Link>
          <span className="lx-nav-name">{headline}</span>
          <div className="lx-nav-right">
            {price > 0 && <span className="lx-nav-price">{money(price)}</span>}
            <span className="lx-nav-buy">{buyButton("sm")}</span>
          </div>
        </div>
        {page.badges.length > 0 && (
          <div className="lx-nav-sub">
            <div className="lx-wrap">
              <ul>
                {page.badges.slice(0, 2).map((b, i) => {
                  const Icon = BADGE_ICONS[i % BADGE_ICONS.length];
                  return <li key={`${b.title}-${i}`}><Icon aria-hidden="true" />{b.title}</li>;
                })}
              </ul>
            </div>
          </div>
        )}
      </header>

      <main>
        {/* ---------- title, photos, options, price ---------- */}
        <section className="lx-buy" id="overview">
          <div className="lx-wrap">
            <div className={`lx-hero${stageImage ? "" : " no-image"}`}>
              <div className="lx-hero-copy">
                {off > 0 ? <span className="lx-offer">Limited offer · {off}% off</span> : hero?.eyebrow && <span className="lx-eyebrow">{hero.eyebrow}</span>}
                <h1 className="lx-h1" ref={titleRef}>{headline}</h1>
                {(subhead || name !== headline) && <p className="lx-full-title">{subhead || name}</p>}
                {price > 0 && (
                  <p className="lx-from">
                    <b>{money(price)}</b>{mrp > 0 && <s>{money(mrp)}</s>}{off > 0 && <em>{off}% off</em>}
                  </p>
                )}
                <div className="lx-hero-actions">
                  {buyButton()}
                  {off > 0 && mrp > 0 && <span className="lx-save">You save {money(mrp - price)}</span>}
                </div>
                {ratingSlot}
                <p className="lx-small">{soldOut ? "This option is currently out of stock." : price > 0 ? "Inclusive of all taxes. Cash on delivery available." : ""}</p>
              </div>

              {stageImage && <div className="lx-gallery">
                <div className="lx-stage">
                  <img key={stageImage} src={stageImage} alt={`${name} photo ${imageIndex + 1}`}
                    draggable="false" style={{ objectFit: current?.images?.length ? "contain" : hero?.imageFit || "contain" }} />
                  {images.length > 1 && (
                    <>
                      <button type="button" className="lx-arrow prev" aria-label="Previous photo" onClick={() => step(-1)}><FaChevronLeft /></button>
                      <button type="button" className="lx-arrow next" aria-label="Next photo" onClick={() => step(1)}><FaChevronRight /></button>
                      <span className="lx-stage-count" aria-live="polite">{imageIndex + 1} / {images.length}</span>
                    </>
                  )}
                </div>
                {images.length > 1 && (
                  <div className="lx-thumbs">
                    {images.map((url, i) => (
                      <button key={`${url}-${i}`} type="button" className={`lx-thumb${i === imageIndex ? " on" : ""}`} aria-label={`Show photo ${i + 1}`} aria-current={i === imageIndex} onClick={() => setActive(i)}>
                        <img src={url} alt="" />
                      </button>
                    ))}
                  </div>
                )}
              </div>}

              <div className="lx-hero-more">
                {leadPoints.length > 0 && (
                  <ul className="lx-points">
                    {leadPoints.map((point) => <li key={point}><FaCheck aria-hidden="true" /><span>{point}</span></li>)}
                  </ul>
                )}
                <div className="lx-trust">
                  <span><FaTruck aria-hidden="true" /> Tracked delivery</span>
                  <span><FaShieldAlt aria-hidden="true" /> GST invoice</span>
                  <span><FaUndoAlt aria-hidden="true" /> 7-day support</span>
                </div>
                {hasFaqs && <a className="lx-pill" href="#faq">Questions? Read the FAQ</a>}
              </div>
            </div>

            {(usable || product?.comboItems?.length > 0) && (
              <div className="lx-config" style={{ marginTop: 28 }}>
                {usable && axes.map((axis, i) => renderGroup(axis, i))}
                {product?.comboItems?.length > 0 && (
                  <div className="lx-box">
                    <b>What is included</b>
                    <ul>{product.comboItems.map((c, i) => <li key={`${c.name}-${i}`}>{c.quantity > 1 ? `${c.quantity} × ` : ""}{c.name}</li>)}</ul>
                  </div>
                )}
                {buyButton("block")}
              </div>
            )}
          </div>
        </section>

        {/* ---------- statement ---------- */}
        {page.detailDescription && (
          <section className="lx-section lx-alt">
            <div className="lx-wrap"><p className="lx-statement" data-reveal>{page.detailDescription}</p></div>
          </section>
        )}

        {/* ---------- highlights ---------- */}
        {hasHighlights && (
          <section className="lx-section" id="highlights">
            <div className="lx-wrap">
              <Heading a="Highlights." b="What makes it special." />
              <div className="lx-grid">
                {page.highlights.map((item, i) => {
                  const benefit = splitBenefit(item);
                  return (
                    <div className="lx-card" key={`${item}-${i}`} data-reveal>
                      <FaCheck aria-hidden="true" />
                      <div><b>{benefit.title}</b>{benefit.body && <span>{benefit.body}</span>}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* ---------- extra slides as story chapters ---------- */}
        {chapters.map((slide, i) => (
          <section className={`lx-section${i % 2 === 0 ? " lx-alt" : ""}`} key={`chapter-${i}`}>
            <div className="lx-wrap">
              <div className={`lx-chapter${i % 2 === 0 ? "" : " rev"}`}>
                <div data-reveal>
                  {slide.eyebrow && <span className="lx-eyebrow">{slide.eyebrow}</span>}
                  <h2 className="lx-h2">{slide.title}</h2>
                  {slide.description && <p>{slide.description}</p>}
                </div>
                {slide.imageUrl && (
                  <div data-reveal>
                    <img src={slide.imageUrl} alt={slide.imageAlt || slide.title} loading="lazy"
                      style={{ height: `clamp(240px, 52vw, ${Math.min(slide.imageHeight || 520, 620)}px)`, objectFit: slide.imageFit || "cover" }} />
                  </div>
                )}
              </div>
            </div>
          </section>
        ))}

        {/* ---------- gallery + video ---------- */}
        {hasGallery && (
          <section className="lx-section lx-alt" id="gallery">
            <div className="lx-wrap"><Heading a="Gallery." b="Take a closer look." /></div>
            {page.gallery.length > 1 && (
              <>
                <div className="lx-rail" ref={railRef} data-reveal>
                  {page.gallery.map((url, i) => (
                    <figure key={`${url}-${i}`}><img src={url} alt={`${name} photo ${i + 1}`} loading="lazy" /></figure>
                  ))}
                </div>
                <div className="lx-wrap lx-rail-nav">
                  <button type="button" className="lx-rail-btn" aria-label="Previous photo" onClick={() => scrollRail(-1)}><FaChevronLeft /></button>
                  <button type="button" className="lx-rail-btn" aria-label="Next photo" onClick={() => scrollRail(1)}><FaChevronRight /></button>
                </div>
              </>
            )}
            {page.videoUrl && (
              <div className="lx-wrap">
                <div className="lx-video" data-reveal>
                  <video src={page.videoUrl} controls playsInline preload="metadata" poster={hero?.imageUrl || undefined} aria-label={`${name} video`} />
                </div>
              </div>
            )}
          </section>
        )}

        {/* ---------- feature stories ---------- */}
        {page.features.map((feature, i) => (
          <section className={`lx-section${i % 2 === 0 ? "" : " lx-alt"}`} key={`feature-${i}`}>
            <div className="lx-wrap">
              <div className={`lx-chapter${i % 2 === 0 ? "" : " rev"}`}>
                <div data-reveal>
                  <h2 className="lx-h2">{feature.title}</h2>
                  {feature.content && <p>{feature.content}</p>}
                </div>
                {feature.imageUrl && (
                  <div data-reveal><img src={feature.imageUrl} alt={feature.title} loading="lazy" style={{ aspectRatio: "4 / 3", objectFit: "cover" }} /></div>
                )}
              </div>
            </div>
          </section>
        ))}

        {/* ---------- specifications ---------- */}
        {hasSpecs && (
          <section className="lx-section lx-alt" id="specs">
            <div className="lx-wrap">
              <Heading a="Product details." b="Everything you need to know." />
              <dl className="lx-specs" data-reveal>
                {page.specs.map((spec, i) => (
                  <div className="lx-spec" key={`${spec.title}-${i}`}><dt>{spec.title}</dt><dd>{spec.content}</dd></div>
                ))}
              </dl>
            </div>
          </section>
        )}

        {/* ---------- every order includes ---------- */}
        {page.badges.length > 0 && (
          <section className="lx-section">
            <div className="lx-wrap">
              <Heading a="Every order." b="Comes with more." />
              <div className="lx-banner" data-reveal>
                {page.badges.map((b, i) => {
                  const Icon = BADGE_ICONS[i % BADGE_ICONS.length];
                  return <div key={`${b.title}-${i}`}><Icon aria-hidden="true" /><b>{b.title}</b><span>{b.content}</span></div>;
                })}
              </div>
            </div>
          </section>
        )}

        {/* ---------- FAQ ---------- */}
        {hasFaqs && (
          <section className="lx-section lx-alt" id="faq">
            <div className="lx-wrap">
              <Heading a="Frequently Asked Questions" />
              <div className="lx-acc" data-reveal>
                {page.faqs.map((faq, i) => (
                  <details key={`${faq.title}-${i}`}><summary>{faq.title}</summary><p>{faq.content}</p></details>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ---------- policies ---------- */}
        {hasPolicies && (
          <section className="lx-section" id="policies">
            <div className="lx-wrap">
              <Heading a="Shipping, returns and warranty." b="Know before you buy." />
              <div className="lx-acc" data-reveal>
                {page.policies.map((policy, i) => (
                  <details key={`${policy.title}-${i}`}><summary>{policy.title}</summary><p>{policy.content}</p></details>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ---------- reviews (supplied by the page) ---------- */}
        {reviewsSlot && (
          <section className="lx-section lx-alt" id="reviews">
            <div className="lx-wrap">{reviewsSlot}</div>
          </section>
        )}

        {/* ---------- closing call to action ---------- */}
        <section className="lx-section lx-cta">
          <div className="lx-wrap">
            <Heading a="Make everyday protection yours." />
            {price > 0 && <p className="lx-lead" data-reveal>{money(price)}{mrp > 0 ? `  ·  MRP ${money(mrp)}` : ""}</p>}
            <div className="lx-actions" data-reveal>{buyButton("light")}</div>
          </div>
        </section>
      </main>

      {/* ---------- footnotes ---------- */}
      <footer className="lx-foot">
        <div className="lx-wrap">
          <div className="lx-foot-main">
            <div className="lx-foot-brand">
              <span><FaShieldAlt aria-hidden="true" /></span>
              <div><b>{storeDetails.brand}</b><small>Appliance care, made simple</small></div>
            </div>
            <div className="lx-foot-contact">
              <a href={`tel:${storeDetails.phone}`}><FaPhoneAlt aria-hidden="true" /> +91 {storeDetails.phone}</a>
              <a href={`mailto:${storeDetails.email}`}><FaEnvelope aria-hidden="true" /> {storeDetails.email}</a>
              <span><FaMapMarkerAlt aria-hidden="true" /> New Delhi, India</span>
            </div>
          </div>
          <div className="lx-foot-notes">
            {price > 0 && <p>Listed pricing is the Maximum Retail Price, inclusive of all taxes.</p>}
            <p>Product images are for illustration. Colours may vary slightly by screen.</p>
          </div>
          <div className="lx-foot-links">
            <span>© {new Date().getFullYear()} {storeDetails.brand} · Developed by Ekoracart</span>
            <span>
              <Link to="/products"><FaBoxOpen aria-hidden="true" /> Shop all products</Link>
              <Link to="/terms-and-conditions"><FaFileAlt aria-hidden="true" /> Terms and conditions</Link>
              <Link to="/privacy-policy"><FaShieldAlt aria-hidden="true" /> Privacy policy</Link>
            </span>
          </div>
        </div>
      </footer>

      {/* mobile buy bar */}
      <div className={`lx-mbar${past ? " on" : ""}`} aria-hidden={!past}>
        <div><b>{headline}</b>{price > 0 && <span>{money(price)}</span>}</div>
        {buyButton("sm")}
      </div>
    </div>
  );
}