import { tr } from "@/i18n";
import type { FormEvent } from "react";
import { Button } from "../../components/ui/Button";

/**
 * RegisterForm
 * Full name, work email, password.
 */
export interface RegisterFormValues {
  name: string;
  email: string;
  password: string;
}

export interface RegisterFormProps {
  values: RegisterFormValues;
  submitting?: boolean;
  onChange: (values: RegisterFormValues) => void;
  onSubmit: () => void;
}

export function RegisterForm({ values, submitting, onChange, onSubmit }: RegisterFormProps) {
  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    onSubmit();
  }

  return (
    <form className="login-form" onSubmit={handleSubmit}>
      <label>
        {tr("Full name")}
        <input
          type="text"
          name="name"
          required
          autoFocus
          autoComplete="name"
          placeholder={tr("e.g. Lan Nguyen")}
          value={values.name}
          onChange={(e) => onChange({ ...values, name: e.target.value })}
        />
      </label>
      <label>
        {tr("Work email")}
        <input
          type="email"
          name="email"
          required
          autoComplete="email"
          placeholder="you@company.com"
          value={values.email}
          onChange={(e) => onChange({ ...values, email: e.target.value })}
        />
      </label>
      <label>
        <span>
          {tr("Password")}{" "}<span className="login-hint">{tr("at least 6 characters")}</span>
        </span>
        <input
          type="password"
          name="password"
          required
          minLength={6}
          autoComplete="new-password"
          placeholder={tr("Choose a password")}
          value={values.password}
          onChange={(e) => onChange({ ...values, password: e.target.value })}
        />
      </label>
      <Button variant="primary" block type="submit" disabled={submitting}>
        {submitting ? tr("Creating account…") : tr("Create account")}
      </Button>
    </form>
  );
}
