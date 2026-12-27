// import React from "react";
// import { Link } from "react-router-dom";

// const WebsiteFooter = () => (
//   <footer className="website-footer">
//     <div className="footer-grid">
//       <div className="footer-brand">
//         <span className="logo">⚡ amarud</span>
//         <p>Your premium destination for curated products. 
//           Discover the best deals with AI-powered recommendations.</p>
//           <p>Plot No. 240, Gali Number 7, Darshan Vihar, 
// Near Amrit vihar bus Stop, Delhi, 110084; 
// Email: Info@emyra.in · Phone: +91 73036 09280</p>

//       </div>
//       <div className="footer-col">
//         <h4>Shop</h4>
//         <ul>
//           <li><Link to="/products">All Products</Link></li>
//           <li><Link to="/products?category=Electronics">Electronics</Link></li>
//           <li><Link to="/products?category=Fashion">Fashion</Link></li>
//           <li><Link to="/products?category=Mobiles">Mobiles</Link></li>
//         </ul>
//       </div>
//       <div className="footer-col">
//         <h4>Account</h4>
//         <ul>
//           <li><Link to="/login">Login</Link></li>
//           <li><Link to="/wishlist">Wishlist</Link></li>
//           <li><Link to="/cart">Cart</Link></li>
//           <li><Link to="/checkout">Checkout</Link></li>
//         </ul>
//       </div>
//       <div className="footer-col">
//         <h4>Company</h4>
//         <ul>
//           <li><a href="#">About Us</a></li>
//           <li><a href="#">Privacy Policy</a></li>
//           <li><a href="#">Terms of Service</a></li>
//           <li><a href="#">Contact</a></li>
//         </ul>
//       </div>
//     </div>
//     <div className="footer-bottom">
//       <p>© 2026 amarud. All rights reserved.</p>
//       <p>Powered by R-ALPHA· Secured & Trusted</p>
//     </div>
//   </footer>
// );

// export default WebsiteFooter;


import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  FaArrowRight,
  FaBoxOpen,
  FaChevronRight,
  FaEnvelope,
  FaHeart,
  FaMapMarkerAlt,
  FaPhoneAlt,
  FaShieldAlt,
  FaShoppingCart,
  FaSignInAlt,
  FaUser,
} from "react-icons/fa";
import productService, { getProductCategories } from "../../services/productService";
import { categoryUrl } from "../../services/productUrl";
import storeDetails from "../../config/storeDetails";

function FooterLink({ to, icon: Icon, children }) {
  return (
    <li>
      <Link to={to}>
        <Icon aria-hidden="true" />
        <span>{children}</span>
        <FaChevronRight className="footer-link-arrow" aria-hidden="true" />
      </Link>
    </li>
  );
}

const WebsiteFooter = () => {
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    let active = true;
    productService.getProducts()
      .then((products) => {
        if (active) setCategories(getProductCategories(products));
      })
      .catch((error) => {
        console.error("Failed to load footer categories:", error);
      });
    return () => { active = false; };
  }, []);

  return (
    <footer className="website-footer">
      <div className="footer-shell">
        <div className="footer-grid">
          <div className="footer-brand">
            <Link to="/" className="footer-brand-lockup">
              <span className="footer-brand-icon"><FaShieldAlt aria-hidden="true" /></span>
              <span>
                <strong>{storeDetails.brand}</strong>
                <small>Everyday protection, thoughtfully made</small>
              </span>
            </Link>
            <p className="footer-brand-copy">
              Practical covers for air conditioners, washing machines and the appliances you rely on every day.
            </p>
            <div className="footer-contact-list">
              <div className="footer-contact-item">
                <span className="footer-contact-icon"><FaMapMarkerAlt aria-hidden="true" /></span>
                <span><small>Visit us</small>{storeDetails.address}</span>
              </div>
              <a className="footer-contact-item" href={`tel:${storeDetails.phone}`}>
                <span className="footer-contact-icon"><FaPhoneAlt aria-hidden="true" /></span>
                <span><small>Call our team</small>+91 {storeDetails.phone}</span>
              </a>
              <a className="footer-contact-item" href={`mailto:${storeDetails.email}`}>
                <span className="footer-contact-icon"><FaEnvelope aria-hidden="true" /></span>
                <span><small>Email support</small>{storeDetails.email}</span>
              </a>
            </div>
            <p className="footer-gst"><FaShieldAlt aria-hidden="true" /> GST No. {storeDetails.gstNumber}</p>
          </div>

          <div className="footer-col">
            <h4>Explore</h4>
            <ul>
              <FooterLink to="/products" icon={FaBoxOpen}>All products</FooterLink>
              {categories.map((category) => (
                <FooterLink key={category} to={categoryUrl(category)} icon={FaBoxOpen}>
                  {category}
                </FooterLink>
              ))}
            </ul>
          </div>

          <div className="footer-col">
            <h4>Your account</h4>
            <ul>
              <FooterLink to="/login" icon={FaSignInAlt}>Sign in</FooterLink>
              <FooterLink to="/wishlist" icon={FaHeart}>Wishlist</FooterLink>
              <FooterLink to="/cart" icon={FaShoppingCart}>Shopping cart</FooterLink>
              <FooterLink to="/orders" icon={FaUser}>My orders</FooterLink>
            </ul>
          </div>

          <div className="footer-col">
            <h4>Helpful links</h4>
            <ul>
              <FooterLink to="/#wholesale" icon={FaArrowRight}>Wholesale enquiry</FooterLink>
              <FooterLink to="/products" icon={FaBoxOpen}>Product range</FooterLink>
              <FooterLink to="/terms-and-conditions" icon={FaShieldAlt}>Terms &amp; conditions</FooterLink>
              <FooterLink to="/faqs" icon={FaShieldAlt}>FAQs</FooterLink>
              <FooterLink to="/privacy-policy" icon={FaShieldAlt}>Privacy policy</FooterLink>
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <p>© {new Date().getFullYear()} {storeDetails.brand}. All rights reserved.</p>
          <p>Developed by Ekoracart</p>
        </div>
      </div>
    </footer>
  );
};

export default WebsiteFooter;
