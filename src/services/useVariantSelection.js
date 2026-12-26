// src/modules/Website/ProductDetails/useVariantSelection.js
// Keeps the shopper's choice (colour, then size, ...) and works out which variation it is.
import { useEffect, useMemo, useState } from "react";
import { AXES } from "./productDetailsModel";

export default function useVariantSelection(variantType, variants, resetKey) {
  const axes = useMemo(() => AXES[variantType] ?? [], [variantType]);
  const usable = variants.length > 0 && axes.length > 0;
  const [sel, setSel] = useState({});

  // start on the first variation that is in stock
  useEffect(() => {
    if (!usable) { setSel({}); return; }
    const first = variants.find((v) => v.stock === null || v.stock > 0) ?? variants[0];
    setSel(Object.fromEntries(axes.map((a) => [a, first[a]])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey, usable, variants]);

  const current = usable ? (variants.find((v) => axes.every((a) => v[a] === sel[a])) ?? variants[0]) : null;

  // choices for axis i, limited to what exists for the earlier choices
  const optionsFor = (i) => {
    const pool = variants.filter((v) => axes.slice(0, i).every((a) => v[a] === sel[a]));
    const seen = new Map();
    pool.forEach((v) => {
      const value = v[axes[i]];
      const out = v.stock !== null && v.stock <= 0;
      const found = seen.get(value);
      if (!found) seen.set(value, { value, price: v.price, soldOut: out, image: v.images[0] || "" });
      else { found.price = Math.min(found.price, v.price); found.soldOut = found.soldOut && out; found.image = found.image || v.images[0] || ""; }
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
  };

  return { usable, axes, sel, current, optionsFor, pickOption };
}