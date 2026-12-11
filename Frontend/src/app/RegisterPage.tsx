import { tr } from "@/i18n";
import BlurText from "../components/bits/BlurText";
import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { AuthLayout } from "../components/ui/AuthLayout";
import { AuthBrand } from "../features/auth/AuthBrand";
import { RegisterForm, type RegisterFormValues } from "../features/auth/RegisterForm";
import { useToast } from "../components/ui/Toast";
import { register } from "../api/auth";

const EMPTY_VALUES: RegisterFormValues = { name: "", email: "", password: "" };

/**
 * RegisterPage
 * New account sign-up (no sidebar/topbar). New accounts wait for a manager's
 * approval (see employees.auth_views.register_view), so on success we only
 * confirm and return to sign-in.
 */
export function RegisterPage() {
  const navigate = useNavigate();
  const [values, setValues] = useState<RegisterFormValues>(EMPTY_VALUES);
  const [submitting, setSubmitting] = useState(false);
  const { showToast } = useToast();

  async function handleSubmit() {
    if (submitting) return;
    setSubmitting(true);
    try {
      const { detail } = await register(values.name, values.email, values.password);
      showToast(detail, "success");
      setValues(EMPTY_VALUES);
      navigate("/login");
    } catch (err: any) {
      showToast(err.message || tr("Sign-up failed. Please try again."), "danger");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout>
      <AuthBrand />
      <h1 className="login-title"><BlurText text={tr("Create your account")} animateBy="words" delay={60} direction="bottom" trigger="load" /></h1>
      <p className="login-tag">{tr("A manager approves new accounts before the first sign-in.")}</p>
      <RegisterForm values={values} submitting={submitting} onChange={setValues} onSubmit={handleSubmit} />
      <div className="login-alt">
        {tr("Already have an account?")}{" "}<Link to="/login">{tr("Sign in")}</Link>
      </div>
    </AuthLayout>
  );
}
