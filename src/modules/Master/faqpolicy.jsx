import { useCallback, useEffect, useState } from "react";
import { faqService, policyService } from "../../services/faqPolicyService";

const TABS = {
  faqs: {
    label: "FAQs", one: "FAQ", service: faqService, key: "id", name: "title",
    empty: { id: 0, title: "", content: "" },
    fields: [["title", "Question"], ["content", "Answer", "textarea"]],
  },
  policies: {
    label: "Policies", one: "policy", service: policyService, key: "policyId", name: "policyName",
    empty: { policyId: "", policyCode: "", policyName: "", policyType: "", description: "", effectiveFrom: "", effectiveTo: "", isActive: true },
    fields: [
      ["policyCode", "Policy code"], ["policyName", "Policy name"], ["policyType", "Policy type"],
      ["description", "Description", "textarea"],
      ["effectiveFrom", "Effective from", "date"], ["effectiveTo", "Effective to", "date"],
      ["isActive", "Active", "checkbox"],
    ],
  },
};
const OPTIONAL = ["effectiveFrom", "effectiveTo", "isActive"];

function Master({ config }) {
  const { service, key, name, one, empty, fields } = config;
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState(empty);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const fail = (e) => setMsg(e.response?.data?.message || e.response?.data?.title || "Request failed. Try again.");
  const load = useCallback(() => service.getAll().then(setRows).catch(fail), [service]);
  useEffect(() => { load(); }, [load]);

  const edit = (row) => {
    setMsg("");
    setForm({
      ...empty, ...row,
      ...("effectiveFrom" in empty && {
        effectiveFrom: row.effectiveFrom?.slice(0, 10) || "",
        effectiveTo: row.effectiveTo?.slice(0, 10) || "",
      }),
    });
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      const body = { ...form };
      if ("effectiveFrom" in body) {
        body.effectiveFrom ||= null;
        body.effectiveTo ||= null;
      }
      await service.save(body);
      setForm(empty);
      setMsg("Saved.");
      await load();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (row) => {
    const verb = key === "policyId" ? "Deactivate" : "Delete";
    if (!window.confirm(`${verb} "${row[name]}"?`)) return;
    try {
      await service.remove(row[key]);
      if (form[key] === row[key]) setForm(empty);
      await load();
    } catch (err) {
      fail(err);
    }
  };

  const shown = rows.filter((r) => String(r[name] || "").toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="fp-grid">
      <form className="fp-form" onSubmit={submit}>
        <h2>{form[key] ? `Edit ${one}` : `Add ${one}`}</h2>
        {fields.map(([field, label, type = "text"]) => (
          <label key={field} className={type === "checkbox" ? "fp-check" : ""}>
            {label}
            {type === "textarea" ? (
              <textarea rows={6} required value={form[field] || ""} onChange={(e) => setForm({ ...form, [field]: e.target.value })} />
            ) : type === "checkbox" ? (
              <input type="checkbox" checked={!!form[field]} onChange={(e) => setForm({ ...form, [field]: e.target.checked })} />
            ) : (
              <input type={type} required={!OPTIONAL.includes(field)} value={form[field] || ""} onChange={(e) => setForm({ ...form, [field]: e.target.value })} />
            )}
          </label>
        ))}
        <div className="fp-actions">
          <button className="primary" disabled={busy}>{busy ? "Saving..." : "Save"}</button>
          <button type="button" onClick={() => { setForm(empty); setMsg(""); }}>Clear</button>
        </div>
        {msg && <p role="status">{msg}</p>}
      </form>

      <div>
        <input aria-label="Search" placeholder={`Search ${config.label}`} value={search} onChange={(e) => setSearch(e.target.value)} />
        {shown.length === 0 && <p>Nothing to show. Use the form to add a {one}.</p>}
        <ul>
          {shown.map((r) => (
            <li key={r[key]}>
              <span>{r[name]}{r.isActive === false && <em> (inactive)</em>}</span>
              <div className="fp-actions">
                <button type="button" onClick={() => edit(r)}>Edit</button>
                {r.isActive !== false && (
                  <button type="button" onClick={() => remove(r)}>{key === "policyId" ? "Deactivate" : "Delete"}</button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default function FaqPolicyMaster() {
  const [tab, setTab] = useState("faqs");
  return (
    <main className="fp">
      <style>{css}</style>
      <h1>FAQ and Privacy master</h1>
      <p>Create, edit, and remove store FAQs and privacy / policy documents.</p>
      <div className="fp-actions">
        {Object.entries(TABS).map(([id, t]) => (
          <button key={id} type="button" aria-pressed={tab === id} className={tab === id ? "primary" : ""} onClick={() => setTab(id)}>{t.label}</button>
        ))}
      </div>
      <Master key={tab} config={TABS[tab]} />
    </main>
  );
}

const css = `
.fp{max-width:1100px;margin:0 auto;padding:24px 16px;color:#1d1d1f}
.fp *{box-sizing:border-box}
.fp-grid{display:grid;grid-template-columns:1fr 1.2fr;gap:32px;margin-top:20px;align-items:start}
.fp-form{display:grid;gap:12px}.fp-form h2{margin:0}
.fp label{display:grid;gap:4px;font-size:14px}
.fp .fp-check{display:flex;flex-direction:row-reverse;justify-content:flex-end;gap:8px}
.fp input:not([type=checkbox]),.fp textarea{width:100%;padding:9px 12px;border:1px solid #c9ccd1;border-radius:8px;font:inherit;background:#fff;color:inherit}
.fp button{padding:8px 16px;border:1px solid #c9ccd1;border-radius:8px;background:#fff;color:inherit;font:inherit;cursor:pointer}
.fp button.primary{background:#0071e3;border-color:#0071e3;color:#fff}
.fp ul{list-style:none;padding:0}
.fp li{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 0;border-bottom:1px solid #e3e5e8}
.fp-actions{display:flex;gap:8px}
@media(max-width:760px){.fp-grid{grid-template-columns:1fr}}
`;