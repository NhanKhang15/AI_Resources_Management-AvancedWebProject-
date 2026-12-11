import { tr } from "@/i18n";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { LedgerlyLogo } from "../layout/Sidebar/LedgerlyLogo";
import { LanguageSwitcher } from "../layout/MainArea/Topbar/LanguageSwitcher";
import { SmoothScroll } from "../features/landing/SmoothScroll";
import { HeroLabels } from "../features/landing/HeroLabels";
import { ModulePlates } from "../features/landing/ModulePlates";
import { AssistantTranscript } from "../features/landing/AssistantTranscript";
import { useAuth } from "../auth/AuthContext";
import BlurText from "../components/bits/BlurText";
import Magnet from "../components/bits/Magnet";
import ScrollReveal from "../components/bits/ScrollReveal";
import "../components/bits/ScrollReveal.css";
import "../styles/landing.css";

/**
 * LandingPage
 * Public marketing page for Ledgerly at "/". Persuade surface: Lenis smooth
 * scroll and React Bits motion live here only, never in the app shell.
 */
export function LandingPage() {
  const { employee } = useAuth();
  const signedIn = Boolean(employee);
  const [scrolled, setScrolled] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.title = tr("Ledgerly · Run the whole company from one place");
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setScrolled(!entry.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div className="lp">
      <SmoothScroll />
      <div ref={sentinel} className="lp-sentinel" aria-hidden="true" />

      <header className={`lp-bar${scrolled ? " is-scrolled" : ""}`}>
        <div className="lp-wrap lp-bar-in">
          <Link to="/" className="lp-home" aria-label={tr("Ledgerly home")}>
            <LedgerlyLogo iconHeight={24} fontSize={19} />
          </Link>
          <nav className="lp-nav" aria-label={tr("Sections")}>
            <a href="#modules">{tr("Modules")}</a>
            <a href="#assistant">{tr("AI assistant")}</a>
            <a href="#start">{tr("How it works")}</a>
          </nav>
          <div className="lp-bar-actions">
            <LanguageSwitcher compact />
            {signedIn ? (
              <Link to="/assistant" className="lp-btn lp-btn-ink">{tr("Open workspace")}</Link>
            ) : (
              <>
                <Link to="/login" className="lp-link">{tr("Sign in")}</Link>
                <Link to="/register" className="lp-btn lp-btn-ink">{tr("Get started")}</Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        {/* ---------- First viewport ---------- */}
        <section className="lp-hero" aria-labelledby="lp-hero-title">
          <div className="lp-wrap lp-hero-grid">
            <div className="lp-hero-copy">
              <h1 id="lp-hero-title" className="lp-display">
                <BlurText text={tr("Every task, person and payslip,")} animateBy="words" delay={60} effect="blur" direction="bottom" className="lp-display-line" trigger="load" />
                <span className="lp-display-line">
                  <span className="lp-tape">{tr("labelled")}</span> {tr("and in order.")}
                </span>
              </h1>
              <p className="lp-lede">
                {tr("Ledgerly is one workspace for a small company's projects, people, attendance, payroll and clients. Its AI assistant looks up your tasks, projects, events and colleagues, and books the task or meeting you ask for.")}
              </p>
              <div className="lp-cta-row">
                <Magnet padding={60} magnetStrength={4} maxOffset={10}>
                  <Link to={signedIn ? "/assistant" : "/register"} className="lp-btn lp-btn-ink lp-btn-lg">
                    {signedIn ? tr("Open workspace") : tr("Get started")}
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                  </Link>
                </Magnet>
                {!signedIn && (
                  <Link to="/login" className="lp-btn lp-btn-line lp-btn-lg">{tr("Sign in")}</Link>
                )}
              </div>
              <ul className="lp-codes" aria-label={tr("Modules included")}>
                {[tr("TSK Tasks"), tr("PPL People"), tr("TIM Time"), tr("PAY Payroll"), tr("CLI Clients"), tr("CAL Calendar"), tr("OKR Goals"), tr("DOC Wiki")].map((c) => {
                  const [code, ...rest] = c.split(" ");
                  return (
                    <li key={code}><b>{code}</b>{rest.join(" ")}</li>
                  );
                })}
              </ul>
            </div>
            <HeroLabels />
          </div>
        </section>

        {/* ---------- Statement ---------- */}
        <section className="lp-statement" aria-label={tr("Why Ledgerly")}>
          <div className="lp-wrap">
            <ScrollReveal
              baseOpacity={0.12}
              enableBlur
              blurStrength={3}
              baseRotation={0}
              splitBy="words"
              mode="scrub"
              containerClassName="lp-statement-text"
            >
              {tr("Most small companies run on six tools and a group chat. Ledgerly puts the whole company on one shelf, every record labelled, with an assistant that knows where the work is.")}
            </ScrollReveal>
          </div>
        </section>

        {/* ---------- Module plates (signature interaction) ---------- */}
        <ModulePlates />

        {/* ---------- AI assistant ---------- */}
        <section id="assistant" className="lp-ai" aria-labelledby="lp-ai-title">
          <div className="lp-wrap lp-ai-grid">
            <div className="lp-ai-copy">
              <h2 id="lp-ai-title" className="lp-h2">{tr("Ask in plain words.")}{" "}<span className="lp-tape lp-tape-dark">{tr("It acts on the records.")}</span></h2>
              <p>
                {tr("The assistant works inside your company's data, with your permissions. It looks things up, sums up a project, and creates the task or meeting you asked for.")}
              </p>
              <ul className="lp-ai-list">
                <li><b>{tr("Reads")}</b> {tr("your tasks, projects, events and colleagues")}</li>
                <li><b>{tr("Acts")}</b> {tr("by creating tasks and meetings you can open and edit")}</li>
                <li><b>{tr("Stays inside")}</b> {tr("your company: other companies' data is never visible")}</li>
              </ul>
            </div>
            <AssistantTranscript />
          </div>
        </section>

        {/* ---------- How it starts ---------- */}
        <section id="start" className="lp-steps" aria-labelledby="lp-steps-title">
          <div className="lp-wrap">
            <h2 id="lp-steps-title" className="lp-h2">{tr("From sign-up to a running company in three steps.")}</h2>
            <ol className="lp-step-list">
              <li>
                <span className="lp-step-no">1</span>
                <div>
                  <h3>{tr("Create your company")}</h3>
                  <p>{tr("Add the company, its departments and folders. Sub-companies get their own space under the parent.")}</p>
                </div>
              </li>
              <li>
                <span className="lp-step-no">2</span>
                <div>
                  <h3>{tr("Invite your team")}</h3>
                  <p>{tr("Employees sign up with their work email; managers approve them and set roles and levels.")}</p>
                </div>
              </li>
              <li>
                <span className="lp-step-no">3</span>
                <div>
                  <h3>{tr("Run the day from one place")}</h3>
                  <p>{tr("Assign work, track time and leave, close payroll, follow up clients, and ask the assistant when you need an answer.")}</p>
                </div>
              </li>
            </ol>
          </div>
        </section>

        {/* ---------- Close ---------- */}
        <section className="lp-close" aria-labelledby="lp-close-title">
          <div className="lp-wrap lp-close-in">
            <h2 id="lp-close-title" className="lp-display lp-close-title">
              {tr("Put your company")}{" "}<span className="lp-tape">{tr("in order.")}</span>
            </h2>
            <div className="lp-cta-row">
              <Link to={signedIn ? "/assistant" : "/register"} className="lp-btn lp-btn-ink lp-btn-lg">
                {signedIn ? tr("Open workspace") : tr("Create your account")}
              </Link>
              {!signedIn && <Link to="/login" className="lp-btn lp-btn-line lp-btn-lg">{tr("I already have one")}</Link>}
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-foot">
        <div className="lp-wrap lp-foot-in">
          <LedgerlyLogo iconHeight={20} fontSize={16} />
          <span>{tr("Thesis and Advanced Web Development project · 2026")}</span>
          <span className="lp-foot-note">{tr("Screens on this page use sample data.")}</span>
        </div>
      </footer>
    </div>
  );
}
