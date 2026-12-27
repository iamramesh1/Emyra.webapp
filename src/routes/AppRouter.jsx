import { Routes, Route, Navigate, useLocation, useNavigate } from "react-router-dom";

// Auth
import Login from "../modules/Auth/login";
import Profile from "../modules/Auth/Profile";
import ChangePassword from "../modules/Auth/ChangePassword";

// Admin
import Dashboard from "../modules/Dashboard/dashboard";
import Users from "../modules/Users/users";
import AmazonPush from "../modules/Admin/AmazonPush/AmazonPush";

// Layouts
import WebsiteLayout from "../layout/Website/WebsiteLayout";
import MainLayout from "../layout/Admin/MainLayout";

// Website
import Home from "../modules/Website/Home/Home";
import ProductDetails from "../modules/Website/ProductDetails/ProductDetails";
import ProductList from "../modules/Website/Product/ProductList";
import Cart from "../modules/Website/Cart/Cart";
import Checkout from "../modules/Website/Checkout/Checkout";
import Wishlist from "../modules/Website/Wishlist/Wishlist";
import { PrivacyPolicy, TermsAndConditions } from "../modules/Website/PolicyPages";
import FaqsPage from "../modules/Website/FaqsPage";

// Routing guards
import PrivateRoute from "./PrivateRoute";
import RoleRoute from "./RoleRoute";

// B2B
import B2BEnquiryManagement from "../modules/Website/b2b/B2BEnquiryManagement";
import B2BEnquiryDetails from "../modules/Website/b2b/B2BEnquiryDetails";
import B2BQuotation from "../modules/Website/b2b/B2BQuotation";
import B2BOrderTracking from "../modules/Website/b2b/B2BOrderTracking";
import MyBulkOrders from "../modules/Website/b2b/MyBulkOrders";
import Bulkorder from "../modules/Website/Order/Bulkorder";

// Orders (customer)
import MyOrders from "../modules/Website/Order/MyOrders";
import OrderTracking from "../modules/Website/Checkout/OrderTracking";

// Admin: products, categories, orders, landing pages
import ProductManagement from "../modules/Dashboard/Products/ProductManage";
import ProductAdd from "../modules/Dashboard/Products/ProductAdd";
import CategoryManagement from "../modules/Dashboard/Categories/CategoryManagement";
import OrderManage from "../modules/Dashboard/Order/Ordermanage";
import LandingPageAdmin from "../modules/Dashboard/LandingPages/LandingPageAdmin";
import LandingPageView from "../modules/Dashboard/LandingPages/LandingPageView";
import HomePageAdmin from "../modules/Dashboard/Homepage/HomePageAdmin";
import Faqpolicy from "../modules/Master/faqpolicy";
const ADMIN_ROLES = ["Admin", "SuperAdmin", "Super Admin"];
const STAFF_ROLES = [...ADMIN_ROLES, "Manager"];

// ---- product screens: the list and the add form are two separate URLs ----
const PRODUCT_LIST_PATH = "/ProductManagement";
const PRODUCT_ADD_PATH = "/ProductManagement/add";

function ProductListRoute() {
  const navigate = useNavigate();
  return <ProductManagement onAdd={() => navigate(PRODUCT_ADD_PATH)} />;
}

function ProductAddRoute() {
  const navigate = useNavigate();
  // "Cancel" and "Back to products" on the add page both return to the list
  return <ProductAdd onCancel={() => navigate(PRODUCT_LIST_PATH)} />;
}

function NormalizePathOrHome() {
  const location = useLocation();
  const pathname = location.pathname.replace(/\/{2,}/g, "/");
  if (pathname !== location.pathname) {
    return <Navigate to={{ pathname, search: location.search, hash: location.hash }} replace />;
  }
  return <Navigate to="/" replace />;
}

const AppRouter = () => {
  return (
    <Routes>
      {/* =====================================================
          PUBLIC WEBSITE ROUTES
      ===================================================== */}
      <Route path="/" element={<WebsiteLayout />}>
        <Route index element={<Home />} />
        <Route path="product/:id" element={<ProductDetails />} />
        <Route path="products/:categorySlug/:parentSlug/:subcategorySlug/:productSlugAndId" element={<ProductDetails />} />
        <Route path="products/:categorySlug/:parentSlug/:subcategorySlug/:productSlug/:id" element={<ProductDetails />} />
        <Route path="products" element={<ProductList />} />
        <Route path="products/:categorySlug/:parentSlug/:subcategorySlug" element={<ProductList />} />
        <Route path="products/:categorySlug/:parentSlug" element={<ProductList />} />
        <Route path="products/:categorySlug" element={<ProductList />} />
        <Route path="cart" element={<Cart />} />
        <Route path="checkout" element={<Checkout />} />
        <Route path="wishlist" element={<Wishlist />} />
        <Route path="p/:slug" element={<LandingPageView />} />
        <Route path="terms-and-conditions" element={<TermsAndConditions />} />
        <Route path="privacy-policy" element={<PrivacyPolicy />} />
        <Route path="faqs" element={<FaqsPage />} />
        <Route path="faqs-and-policies" element={<FaqsPage />} />
      </Route>

      {/* =====================================================
          CUSTOMER ORDERS (require login)
      ===================================================== */}
      <Route element={<PrivateRoute />}>
        <Route path="/" element={<WebsiteLayout />}>
          <Route path="orders" element={<MyOrders />} />
          <Route path="orders/:id" element={<OrderTracking />} />

          {/* B2B / bulk order - customer facing */}
          <Route path="bulk-order/new" element={<Bulkorder />} />
          <Route path="my-bulk-orders" element={<MyBulkOrders />} />
          <Route path="my-bulk-orders/:id" element={<B2BOrderTracking />} />
        </Route>
      </Route>

      {/* =====================================================
          LOGIN
      ===================================================== */}
      <Route path="/login" element={<Login />} />

      {/* =====================================================
          ALL PRIVATE ROUTES
      ===================================================== */}
      <Route element={<PrivateRoute />}>
        <Route path="/profile" element={<Profile />} />
        <Route path="/change-password" element={<ChangePassword />} />

        {/* ===============================================
            ADMIN LAYOUT (sidebar + header)
        =============================================== */}
        <Route element={<RoleRoute roles={STAFF_ROLES}><MainLayout /></RoleRoute>}>
          <Route path="/dashboard" element={<RoleRoute roles={STAFF_ROLES}><Dashboard /></RoleRoute>} />
          <Route path="/users" element={<RoleRoute roles={ADMIN_ROLES}><Users /></RoleRoute>} />
          <Route path="/LandingPages" element={<RoleRoute roles={ADMIN_ROLES}><LandingPageAdmin /></RoleRoute>} />
          <Route path="/HomepageCampaigns" element={<RoleRoute roles={ADMIN_ROLES}><HomePageAdmin /></RoleRoute>} />
          <Route path="/CategoryManagement" element={<RoleRoute roles={STAFF_ROLES}><CategoryManagement /></RoleRoute>} />
          <Route path="/FaqPolicy" element={<RoleRoute roles={STAFF_ROLES}><Faqpolicy /></RoleRoute>} />
          <Route path="/amazon-push" element={<RoleRoute roles={STAFF_ROLES}><AmazonPush /></RoleRoute>} />

          {/* Products: list, then Add Product button -> add form */}
          <Route path={PRODUCT_LIST_PATH} element={<RoleRoute roles={STAFF_ROLES}><ProductListRoute /></RoleRoute>} />
          <Route path={PRODUCT_ADD_PATH} element={<RoleRoute roles={STAFF_ROLES}><ProductAddRoute /></RoleRoute>} />

          <Route path="/Ordermanage" element={<RoleRoute roles={STAFF_ROLES}><OrderManage /></RoleRoute>} />

          {/* B2B admin */}
          <Route path="/admin/b2b/enquiries" element={<RoleRoute roles={STAFF_ROLES}><B2BEnquiryManagement /></RoleRoute>} />
          <Route path="/admin/b2b/enquiries/:id" element={<RoleRoute roles={STAFF_ROLES}><B2BEnquiryDetails /></RoleRoute>} />
          <Route path="/admin/b2b/enquiries/:id/quotation" element={<RoleRoute roles={STAFF_ROLES}><B2BQuotation /></RoleRoute>} />
          <Route path="/admin/b2b/enquiries/:id/tracking" element={<RoleRoute roles={STAFF_ROLES}><B2BOrderTracking /></RoleRoute>} />
        </Route>
      </Route>

      {/* =====================================================
          FALLBACK
      ===================================================== */}
      <Route path="*" element={<NormalizePathOrHome />} />
    </Routes>
  );
};

export default AppRouter;