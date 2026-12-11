import { tr } from "@/i18n";
import BlurText from "../components/bits/BlurText";
import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { AuthLayout } from "../components/ui/AuthLayout";
import { AuthBrand } from "../features/auth/AuthBrand";
import { LoginForm } from "../features/auth/LoginForm";
import { useToast } from "../components/ui/Toast";
import { login } from "../api/auth";
import { setTokens } from "../auth/tokenStorage";
import { useAuth } from "../auth/AuthContext";

/**
 * LoginPage
 * Sign-in page (no sidebar/topbar).
 */
export function LoginPage() {
  const navigate = useNavigate();
  const { refetch } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { showToast } = useToast();

  async function handleSubmit() {
    if (submitting) return;
    setSubmitting(true);
    try {
      const { access, refresh } = await login(email, password);
      setTokens(access, refresh);
      await refetch();
      showToast(tr("Signed in"), "success");
      navigate("/assistant");
    } catch (err: any) {
      showToast(err.message || tr("Sign-in failed. Check your email and password."), "danger");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout>
      <AuthBrand />
      <h1 className="login-title"><BlurText text={tr("Sign in to your workspace")} animateBy="words" delay={60} direction="bottom" trigger="load" /></h1>
      <p className="login-tag">{tr("Use the work email your company registered you with.")}</p>
      <LoginForm
        email={email}
        password={password}
        submitting={submitting}
        onChangeEmail={setEmail}
        onChangePassword={setPassword}
        onSubmit={handleSubmit}
      />
      <div className="login-alt">
        {tr("New to Ledgerly?")}{" "}<Link to="/register">{tr("Create an account")}</Link>
      </div>
    </AuthLayout>
  );
}
