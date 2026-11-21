"use client";

import { createContext, useActionState, useContext, useEffect, useId, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { Loader2, X } from "lucide-react";
import clsx from "clsx";
import type { ActionResult } from "@/lib/auth";
import { buttonClass, type ButtonSize, type ButtonVariant } from "@/components/ui";

type Action = (prev: ActionResult | null, formData: FormData) => Promise<ActionResult>;

const ModalContext = createContext<{ close: () => void } | null>(null);

/** Dialog mit Auslöser-Schaltfläche. Der Inhalt wird erst beim Öffnen eingehängt. */
export function Modal({
  trigger,
  title,
  description,
  children,
  variant = "primary",
  size = "md",
  triggerClassName,
  wide = false,
  ariaLabel,
}: {
  trigger: React.ReactNode;
  title: string;
  description?: string;
  children: React.ReactNode;
  variant?: ButtonVariant | "bare";
  size?: ButtonSize;
  triggerClassName?: string;
  wide?: boolean;
  ariaLabel?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const close = () => setOpen(false);

  return (
    <>
      <button
        type="button"
        aria-label={ariaLabel}
        onClick={() => setOpen(true)}
        className={variant === "bare" ? triggerClassName : buttonClass(variant, size, triggerClassName)}
      >
        {trigger}
      </button>
      <dialog
        ref={ref}
        aria-labelledby={titleId}
        onClose={close}
        onClick={(e) => {
          if (e.target === ref.current) close();
        }}
        className={clsx(
          "m-auto w-[calc(100vw-1.5rem)] rounded-[1.75rem] bg-surface p-0 text-ink shadow-(--shadow-lift) backdrop:bg-navy-900/40",
          wide ? "max-w-2xl" : "max-w-lg",
        )}
      >
        {open && (
          <div className="max-h-[88dvh] overflow-y-auto p-6 sm:p-8">
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <h2 id={titleId} className="font-display text-2xl text-navy-800">
                  {title}
                </h2>
                {description && <p className="mt-1.5 text-sm leading-relaxed text-muted">{description}</p>}
              </div>
              <button
                type="button"
                onClick={close}
                aria-label="Schließen"
                className="-mt-1 -mr-2 flex size-9 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-sand-200 hover:text-navy-800"
              >
                <X className="size-5" />
              </button>
            </div>
            <ModalContext value={{ close }}>{children}</ModalContext>
          </div>
        )}
      </dialog>
    </>
  );
}

/** Formular für Server-Aktionen: zeigt Fehler an und schließt den umgebenden Dialog bei Erfolg. */
export function ActionForm({
  action,
  children,
  className,
  onSuccess,
  resetOnSuccess = false,
}: {
  action: Action;
  children: React.ReactNode;
  className?: string;
  onSuccess?: () => void;
  resetOnSuccess?: boolean;
}) {
  const [state, formAction] = useActionState(action, null);
  const modal = useContext(ModalContext);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) {
      if (resetOnSuccess) formRef.current?.reset();
      onSuccess?.();
      modal?.close();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className={className}>
      {children}
      {state && !state.ok && state.error && (
        <p role="alert" className="mt-4 rounded-2xl bg-bad-soft px-4 py-3 text-sm text-bad">
          {state.error}
        </p>
      )}
      {state?.ok && state.message && !modal && (
        <p role="status" className="mt-4 rounded-2xl bg-good-soft px-4 py-3 text-sm text-good">
          {state.message}
        </p>
      )}
    </form>
  );
}

export function SubmitButton({
  children,
  variant = "primary",
  size = "md",
  className,
  name,
  value,
  ariaLabel,
}: {
  children: React.ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  name?: string;
  value?: string;
  ariaLabel?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      name={name}
      value={value}
      aria-label={ariaLabel}
      disabled={pending}
      className={buttonClass(variant, size, className)}
    >
      {pending && <Loader2 className="size-4 animate-spin" />}
      {children}
    </button>
  );
}

export function FormActions({ children }: { children: React.ReactNode }) {
  const modal = useContext(ModalContext);
  return (
    <div className="mt-7 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
      {modal && (
        <button type="button" onClick={modal.close} className={buttonClass("ghost")}>
          Abbrechen
        </button>
      )}
      {children}
    </div>
  );
}
