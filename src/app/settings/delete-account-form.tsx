"use client";
import { useActionState } from "react";
import { deleteAccount } from "../auth-actions";

export function DeleteAccountForm() {
  const [state, action, pending] = useActionState(deleteAccount, undefined);
  return (
    <form action={action} onSubmit={(e) => { if (!confirm("Delete your account and all your data permanently?")) e.preventDefault(); }} className="mt-4 space-y-3">
      <label htmlFor="password" className="label">Confirm with your password</label>
      <input id="password" name="password" type="password" required autoComplete="current-password" className="input max-w-sm" />
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <button className="btn-danger" disabled={pending}>{pending ? "Deleting…" : "Delete my account"}</button>
    </form>
  );
}
