import { tr } from "@/i18n";
import BlurText from "../components/bits/BlurText";
import { SmoothScroll } from "../features/landing/SmoothScroll";
import { Link } from "react-router-dom";
import { LedgerlyLogo } from "../layout/Sidebar/LedgerlyLogo";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useParams } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { getPublicJobPosting, applyToJobPosting, type PublicJobPosting } from "../api/recruitment";

const CV_ALLOWED_EXT = ".pdf,.doc,.docx,.jpg,.jpeg,.png";

/**
 * ApplyPage — trang ứng tuyển công khai (/apply/:token), không đăng nhập,
 * không dùng Sidebar/Topbar. Link được HR copy từ trang Tuyển dụng.
 */
export function ApplyPage() {
  const { token } = useParams<{ token: string }>();
  const [posting, setPosting] = useState<PublicJobPosting | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [coverLetter, setCoverLetter] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!token) return;
    getPublicJobPosting(token)
      .then(setPosting)
      .catch((err) => setLoadError(err instanceof Error ? err.message : tr("Couldn't load this job post")))
      .finally(() => setLoading(false));
  }, [token]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    if (!fullName.trim()) {
      setSubmitError(tr("Enter your full name."));
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    applyToJobPosting(token, {
      full_name: fullName.trim(),
      email: email.trim() || undefined,
      phone: phone.trim() || undefined,
      cover_letter: coverLetter.trim() || undefined,
      cv_file: fileRef.current?.files?.[0] || null,
    })
      .then(() => setSubmitted(true))
      .catch((err) => setSubmitError(err instanceof Error ? err.message : tr("Couldn't send your application")))
      .finally(() => setSubmitting(false));
  }

  return (
    <div className="login-body">
      <SmoothScroll />
      <div className="login-card" style={{ maxWidth: 560, width: "100%" }}>
        {loading ? (
          <p className="muted" style={{ textAlign: "center", padding: 24 }}>
            {tr("Loading job post…")}
          </p>
        ) : loadError || !posting ? (
          <div className="apply-missing">
            <div className="apply-missing-head">
              <LedgerlyLogo iconHeight={26} fontSize={20} />
              <span className="apply-missing-code">{tr("JOB · NOT FOUND")}</span>
            </div>
            <h1 className="login-title">{tr("This job post isn't available")}</h1>
            <p className="muted">
              {loadError && loadError !== tr("Job post not found") ? `${loadError}. ` : ""}
              {tr("The link may be mistyped, or the company has closed this position. Ask the person who shared it for a new link.")}
            </p>
            <Link to="/" className="btn btn-primary" style={{ alignSelf: "flex-start" }}>{tr("Go to Ledgerly")}</Link>
          </div>
        ) : submitted ? (
          <div style={{ textAlign: "center", padding: 24 }}>
            <h2 style={{ margin: "12px 0 6px" }}>{tr("Application sent")}</h2>
            <p className="muted">
              {tr("Thanks for applying for")}{" "}<b>{posting.title}</b> at <b>{posting.company_name}</b>{tr(". The hiring team will contact you by email or phone.")}
            </p>
          </div>
        ) : (
          <>
            <p className="muted" style={{ fontSize: 13, marginBottom: 4 }}>
              {posting.company_name} {tr("is hiring")}
            </p>
            <h1 className="login-title" style={{ margin: "0 0 4px" }}><BlurText text={posting.title} animateBy="words" delay={50} direction="bottom" trigger="load" /></h1>
            <p className="muted" style={{ fontSize: 13, marginBottom: 16 }}>
              {posting.department ? `${posting.department} · ` : ""}
              {posting.level || ""}
            </p>

            {posting.jd && (
              <pre
                style={{
                  whiteSpace: "pre-wrap",
                  fontSize: 13,
                  background: "var(--panel)",
                  padding: 12,
                  borderRadius: 8,
                  border: "1px solid var(--line)",
                  marginBottom: 20,
                  maxHeight: 260,
                  overflowY: "auto",
                }}
              >
                {posting.jd}
              </pre>
            )}

            <form onSubmit={handleSubmit} className="settings-form">
              <label>
                <span>{tr("Full name")}{" "}<span className="text-red-500">*</span></span>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    if (submitError) setSubmitError(null);
                  }}
                  placeholder={tr("Your name")}
                  style={{ borderColor: submitError && !fullName.trim() ? "#EF4444" : undefined }}
                />
              </label>
              <label>
                Email
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@email.com" />
              </label>
              <label>
                {tr("Phone number")}
                <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="09xx xxx xxx" />
              </label>
              <label>
                {tr("CV (PDF, DOC, DOCX or image, up to 10 MB)")}
                <input type="file" ref={fileRef} accept={CV_ALLOWED_EXT} />
              </label>
              <label>
                {tr("Cover letter (optional)")}
                <textarea rows={4} value={coverLetter} onChange={(e) => setCoverLetter(e.target.value)} placeholder={tr("A short introduction…")} />
              </label>

              {submitError && <p style={{ color: "#EF4444", fontSize: 13 }}>{submitError}</p>}

              <Button variant="primary" type="submit" disabled={submitting} style={{ alignSelf: "flex-start", marginTop: 8 }}>
                {submitting ? tr("Sending…") : tr("Send application")}
              </Button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
