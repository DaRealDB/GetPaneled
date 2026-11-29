import { DESKTOP } from "@/lib/desktop";
import { AuthForm } from "../auth-form";
import { login } from "../auth-actions";

export default function LoginPage() {
  if (DESKTOP) return <p className="card mx-auto max-w-md text-center text-sm text-muted">Open GetPaneled from its desktop app window.</p>;
  return <AuthForm mode="login" action={login} />;
}
