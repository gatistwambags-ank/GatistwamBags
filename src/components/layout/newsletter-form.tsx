"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { TurnstileWidget } from "@/components/checkout/turnstile-widget";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { subscribeNewsletterAction } from "@/lib/newsletter/actions";

const newsletterSchema = z.object({
  email: z.email("Please enter a valid email address"),
});

type NewsletterValues = z.infer<typeof newsletterSchema>;

export interface NewsletterFormProps {
  turnstileSiteKey?: string | null;
}

export function NewsletterForm({ turnstileSiteKey = null }: NewsletterFormProps) {
  const [isPending, startTransition] = React.useTransition();
  const [turnstileToken, setTurnstileToken] = React.useState("");
  const [turnstileResetSignal, setTurnstileResetSignal] = React.useState(0);
  const [statusMessage, setStatusMessage] = React.useState<{ ok: boolean; text: string } | null>(
    null,
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<NewsletterValues>({
    resolver: zodResolver(newsletterSchema),
    defaultValues: { email: "" },
  });

  const handleTurnstileToken = React.useCallback((token: string) => setTurnstileToken(token), []);
  const handleTurnstileClear = React.useCallback(() => setTurnstileToken(""), []);

  const onSubmit = (values: NewsletterValues) => {
    setStatusMessage(null);
    startTransition(async () => {
      const result = await subscribeNewsletterAction({
        email: values.email,
        ...(turnstileToken ? { turnstileToken } : {}),
      });

      if (!result.ok) {
        setStatusMessage({
          ok: false,
          text: result.error ?? "Could not subscribe right now. Please try again.",
        });
        if (turnstileSiteKey) {
          setTurnstileToken("");
          setTurnstileResetSignal((count) => count + 1);
        }
        return;
      }

      setStatusMessage({
        ok: true,
        text:
          result.message ??
          "If this email can be subscribed, we've sent a confirmation link. Please check your inbox.",
      });
      reset();
      if (turnstileSiteKey) {
        setTurnstileToken("");
        setTurnstileResetSignal((count) => count + 1);
      }
    });
  };

  const canSubmit = !isPending && (!turnstileSiteKey || turnstileToken.length > 0);

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-3">
      <FormField
        label="Email address"
        htmlFor="newsletter-email"
        error={errors.email?.message}
        required
      >
        {(controlProps) => (
          <Input
            {...controlProps}
            {...register("email")}
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
          />
        )}
      </FormField>

      {turnstileSiteKey && (
        <TurnstileWidget
          siteKey={turnstileSiteKey}
          onToken={handleTurnstileToken}
          onClear={handleTurnstileClear}
          resetSignal={turnstileResetSignal}
        />
      )}

      {statusMessage && (
        <p
          role={statusMessage.ok ? "status" : "alert"}
          className={
            statusMessage.ok
              ? "text-xs font-medium text-foreground"
              : "text-xs font-medium text-destructive"
          }
        >
          {statusMessage.text}
        </p>
      )}

      <Button type="submit" loading={isPending} disabled={!canSubmit} className="w-full sm:w-fit">
        Subscribe
      </Button>
    </form>
  );
}
