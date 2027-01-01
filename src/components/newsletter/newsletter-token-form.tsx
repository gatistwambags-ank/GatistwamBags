"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  confirmNewsletterAction,
  unsubscribeNewsletterAction,
} from "@/lib/newsletter/actions";

export interface NewsletterTokenFormProps {
  mode: "confirm" | "unsubscribe";
  token: string;
}

export function NewsletterTokenForm({ mode, token }: NewsletterTokenFormProps) {
  const [isPending, startTransition] = React.useTransition();
  const [result, setResult] = React.useState<{ ok: boolean; text: string } | null>(null);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    startTransition(async () => {
      const res =
        mode === "confirm"
          ? await confirmNewsletterAction(token)
          : await unsubscribeNewsletterAction(token);
      if (res.ok) {
        setResult({ ok: true, text: res.message ?? "Done." });
      } else {
        setResult({ ok: false, text: res.error ?? "Could not complete request." });
      }
    });
  };

  if (result?.ok) {
    return (
      <div role="status" className="space-y-4 text-center">
        <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-secondary text-success">
          <CheckCircle2 className="size-6" aria-hidden="true" />
        </div>
        <p className="text-sm font-medium text-foreground">{result.text}</p>
        <Button asChild variant="outline">
          <Link href="/">Back to shop</Link>
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {result && !result.ok && (
        <p
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/5 px-3.5 py-2.5 text-sm font-medium text-destructive"
        >
          {result.text}
        </p>
      )}
      <Button
        type="submit"
        variant={mode === "unsubscribe" ? "destructive" : "default"}
        className="w-full"
        loading={isPending}
      >
        {mode === "confirm" ? "Confirm subscription" : "Unsubscribe"}
      </Button>
    </form>
  );
}
