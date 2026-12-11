import { tr } from "@/i18n";
import type { FormEvent } from "react";
import { Button } from "../../components/ui/Button";

/**
 * LoginForm
 * Work email + password.
 */
export interface LoginFormProps {
  email: string;
  password: string;
  submitting?: boolean;
  onChangeEmail: (v: string) => void;
  onChangePassword: (v: string) => void;
  onSubmit: () => void;
}

export function LoginForm({ email, password, submitting, onChangeEmail, onChangePassword, onSubmit }: LoginFormProps) {
  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    onSubmit();
  }

  return (
    <form className="login-form" onSubmit={handleSubmit}>
      <label>
        {tr("Work email")}
        <input
          type="email"
          name="email"
          required
          autoFocus
          autoComplete="email"
          placeholder="you@company.com"
          value={email}
          onChange={(e) => onChangeEmail(e.target.value)}
        />
      </label>
      <label>
        {tr("Password")}
        <input
          type="password"
          name="password"
          required
          autoComplete="current-password"
          placeholder={tr("Your password")}
          value={password}
          onChange={(e) => onChangePassword(e.target.value)}
        />
      </label>
      <Button variant="primary" block type="submit" disabled={submitting}>
        {submitting ? tr("Signing in…") : tr("Sign in")}
      </Button>
    </form>
  );
}
