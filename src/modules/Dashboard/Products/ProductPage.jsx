import { useState, useCallback } from "react";
import ProductManage from "./ProductManage";
import ProductAdd from "./ProductPage";
const MIN_IMAGE_PX = 1000;   // Amazon: longest side >= 1000px enables zoom. Lower to 500 if you must.
// Point the sidebar "Products" item at this component.
//   list  -> ProductManage (table, filters, Add Product button)
//   add   -> ProductAdd    (create form)
// Leaving "add" unmounts it, so coming back to the list always reloads fresh data.
function ProductsPage({ companyId }) {
  const [view, setView] = useState("list");

  const show = useCallback((next) => {
    setView(next);
    window.scrollTo({ top: 0 });
  }, []);

  if (view === "add") {
    return (
      <ProductAdd
        companyId={companyId}
        onCancel={() => show("list")}   // Cancel button, and "Back to products" after a successful save
      />
    );
  }

  return <ProductManage onAdd={() => show("add")} />;
}

export default ProductsPage;