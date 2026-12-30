import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { faqService } from "../../services/faqPolicyService";

export default function FaqsPage() {
  const [faqs, setFaqs] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    faqService.getPublic()
      .then(setFaqs)
      .catch((err) => setError(err.response?.data?.message || err.message || "Unable to load FAQs."))
      .finally(() => setLoading(false));
  }, []);

  return (
    <main style={{ maxWidth: 860, margin: "0 auto", padding: "48px 24px 64px" }}>
      <p style={{ color: "var(--text2)" }}>Help centre</p>
      <h1>Frequently asked questions</h1>
      {loading && <p>Loading FAQs…</p>}
      {error && <p role="alert">{error}</p>}
      {!loading && !faqs.length && !error && <p>FAQs will appear here once they are published.</p>}
      <div style={{ display: "grid", gap: 12, marginTop: 24 }}>
        {faqs.map((faq) => (
          <details key={faq.id} style={{ padding: "14px 16px", border: "1px solid var(--border)", borderRadius: 12, background: "var(--surface)" }}>
            <summary style={{ cursor: "pointer", fontWeight: 700 }}>{faq.title}</summary>
            <p style={{ marginTop: 10, color: "var(--text2)", lineHeight: 1.6 }}>{faq.content}</p>
          </details>
        ))}
      </div>
      <p style={{ marginTop: 28 }}><Link to="/" style={{ color: "var(--accent)", fontWeight: 700 }}>Return to the store</Link></p>
    </main>
  );
}
