import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import storeDetails from "../../config/storeDetails";
import { policyService } from "../../services/faqPolicyService";

const contentStyle = {
  maxWidth: 900,
  margin: "0 auto",
  padding: "48px 24px 64px",
  lineHeight: 1.7,
  color: "var(--text)",
};

function PolicyDocument({ heading, matcher, fallback }) {
  const [policies, setPolicies] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    policyService.getPublic()
      .then(setPolicies)
      .catch(() => setPolicies([]))
      .finally(() => setLoaded(true));
  }, []);

  const matched = policies.filter((policy) => matcher(policy));

  return (
    <main style={contentStyle}>
      <p style={{ color: "var(--text2)" }}>Last updated from store policy master</p>
      <h1>{heading}</h1>
      {!loaded && <p>Loading policy…</p>}
      {loaded && matched.length > 0 ? matched.map((policy) => (
        <section key={policy.policyId} style={{ marginTop: 24 }}>
          <h2>{policy.policyName}</h2>
          <p style={{ whiteSpace: "pre-line" }}>{policy.description}</p>
        </section>
      )) : loaded ? fallback : null}
      <p><Link to="/" style={{ color: "var(--accent)", fontWeight: 700 }}>Return to the store</Link></p>
    </main>
  );
}

export function TermsAndConditions() {
  return (
    <PolicyDocument
      heading="Terms & Conditions"
      matcher={(policy) => /term/i.test(`${policy.policyType} ${policy.policyCode} ${policy.policyName}`)}
      fallback={(
        <>
          <p>These terms apply when you browse or place an order through {storeDetails.brand}. By using this website, you agree to these terms.</p>
          <h2>Products and orders</h2>
          <p>Product descriptions, images, prices, availability, and offers are provided for shopping information and may be updated. An order is subject to confirmation, stock availability, and successful payment or other accepted payment arrangements.</p>
          <h2>Payments, delivery, and returns</h2>
          <p>Applicable charges and delivery details are shown during checkout. Please refer to the information presented for your order and contact us promptly if an order or delivered product has an issue.</p>
          <h2>Contact</h2>
          <p>Questions about these terms? Email <a href={`mailto:${storeDetails.email}`}>{storeDetails.email}</a>.</p>
        </>
      )}
    />
  );
}

export function PrivacyPolicy() {
  return (
    <PolicyDocument
      heading="Privacy Policy"
      matcher={(policy) => /privacy/i.test(`${policy.policyType} ${policy.policyCode} ${policy.policyName}`)}
      fallback={(
        <>
          <p>This notice explains how {storeDetails.brand} may use information you provide when browsing, contacting us, or placing an order.</p>
          <h2>Information and purpose</h2>
          <p>Information such as contact, delivery, account, and order details may be used to respond to enquiries, process and deliver orders, provide customer support, and meet legal or accounting requirements.</p>
          <h2>Sharing and protection</h2>
          <p>Information may be shared with service providers involved in payment, delivery, website operation, or customer support when needed to provide those services, or where required by law.</p>
          <h2>Contact</h2>
          <p>For privacy questions, email <a href={`mailto:${storeDetails.email}`}>{storeDetails.email}</a>.</p>
        </>
      )}
    />
  );
}
