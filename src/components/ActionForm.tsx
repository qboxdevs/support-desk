"use client";

import { useActionState, type ReactNode } from "react";
import type { FormState } from "@/lib/actions";

type Props = {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  children: ReactNode;
  submitLabel: string;
  pendingLabel?: string;
  className?: string;
  danger?: boolean;
};

export function ActionForm({ action, children, submitLabel, pendingLabel, className, danger }: Props) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className={className ?? "form"}>
      {children}
      {state?.error && (
        <p className="notice notice-error" role="alert">
          {state.error}
        </p>
      )}
      {state?.ok && (
        <p className="notice notice-ok" role="status">
          {state.ok}
        </p>
      )}
      <div className="form-actions">
        <button type="submit" className={danger ? "button button-danger" : "button"} disabled={pending}>
          {pending ? (pendingLabel ?? "Saving…") : submitLabel}
        </button>
      </div>
    </form>
  );
}
