import { DESKTOP } from "@/lib/desktop";
import { AuthForm } from "../auth-form";
import { signup } from "../auth-actions";

export default function SignupPage() {
  if (DESKTOP) return <p className="card mx-auto max-w-md text-center text-sm text-muted">Open GetPaneled from its desktop app window.</p>;
  return <AuthForm mode="signup" action={signup} />;
}
