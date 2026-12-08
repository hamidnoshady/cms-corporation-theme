'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { AlertCircle, ArrowUpRight, CheckCircle2, Info, Loader2 } from 'lucide-react';
import type { FormField, Locale } from '@/lib/cms/types';
import { getDict } from '@/lib/i18n/dict';
import { fieldMaxLength, validateFields } from '@/lib/integrations/form-schema';
import { readAttribution } from '../analytics/Analytics';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export function DemoForm({
  locale,
  fields,
  ready,
  showcase = false,
  privacyHref,
  formId,
  submitLabel,
}: {
  locale: Locale;
  fields: FormField[];
  ready: boolean;
  showcase?: boolean;
  privacyHref: string;
  formId?: string;
  submitLabel?: string;
}) {
  const t = getDict(locale);
  const uid = useId();
  const resultRef = useRef<HTMLDivElement>(null);
  const [challenge, setChallenge] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'success'>('idle');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState('');
  const [selectValues, setSelectValues] = useState<Record<string, string>>({});
  const [checkboxValues, setCheckboxValues] = useState<Record<string, boolean>>({});
  const [consent, setConsent] = useState(false);

  const active = ready && !showcase;

  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const res = await fetch('/api/leads/challenge', {
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!res.ok) throw new Error('not_ready');
        const data = (await res.json()) as { token: string };
        await new Promise((resolve) => setTimeout(resolve, 1600));
        if (!controller.signal.aborted) setChallenge(data.token);
      } catch {
        if (!controller.signal.aborted) setNotice(t.sendFailed);
      }
    })();
    return () => controller.abort();
  }, [active, t.sendFailed]);

  useEffect(() => {
    if (state === 'success') resultRef.current?.focus();
  }, [state]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!active || !challenge || state === 'sending') return;
    const form = event.currentTarget;
    const fd = new FormData(form);
    const data = Object.fromEntries(
      fields
        .filter((f) => f.name)
        .map((f) => {
          const name = f.name!;
          if (f.blockType === 'checkbox') return [name, Boolean(checkboxValues[name])];
          if (f.blockType === 'select') return [name, selectValues[name] ?? ''];
          return [name, String(fd.get(name) ?? '')];
        }),
    );

    const validation = validateFields(data, fields);
    const nextErrors: Record<string, string> = Object.fromEntries(
      Object.entries(validation.errors).map(([k, v]) => [
        k,
        v === 'required' ? t.required : t.invalid,
      ]),
    );
    if (!consent) nextErrors.consent = t.required;
    setErrors(nextErrors);
    setNotice('');

    if (Object.keys(nextErrors).length) {
      const firstKey = Object.keys(nextErrors)[0];
      const target =
        document.getElementById(`${uid}-${firstKey}`) ??
        (form.elements.namedItem(firstKey) as HTMLElement | null);
      if (target instanceof HTMLElement) target.focus();
      return;
    }

    setState('sending');
    try {
      let analyticsConsent = false;
      try {
        analyticsConsent = localStorage.getItem('apex-analytics') === 'yes';
      } catch {}
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          data,
          consent: true,
          locale,
          formId,
          challenge,
          website: fd.get('website'),
          attribution: readAttribution(),
          analyticsConsent,
        }),
        signal: AbortSignal.timeout(15_000),
      });
      const body = (await res.json()) as {
        ok?: boolean;
        error?: string;
        errors?: Record<string, string>;
        challenge?: string;
      };
      if (res.ok && body.ok) {
        setState('success');
        return;
      }
      if (body.challenge) setChallenge(body.challenge);
      if (body.errors)
        setErrors(
          Object.fromEntries(
            Object.entries(body.errors).map(([k, v]) => [
              k,
              v === 'required' ? t.required : t.invalid,
            ]),
          ),
        );
      setNotice(
        res.status === 429
          ? t.rateLimit
          : res.status === 403 && body.error === 'showcase-read-only'
            ? t.showcaseNotice
            : body.error === 'not_configured'
              ? t.notConnected
              : t.sendFailed,
      );
    } catch {
      setNotice(t.sendFailed);
    }
    setState('idle');
  }

  if (state === 'success') {
    return (
      <Card ref={resultRef} tabIndex={-1} role="status">
        <CardContent className="p-8">
          <CheckCircle2
            size={28}
            strokeWidth={1.5}
            aria-hidden="true"
            className="text-[var(--foreground)]"
          />
          <h2 className="t-h2 mt-5">{t.sent}</h2>
          <p className="t-body mt-3 text-[var(--foreground-body)]">{t.sentBody}</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="p-6 md:p-8">
        <form onSubmit={submit} className="flex flex-col gap-6" noValidate>
          {showcase ? (
            <Alert role="status">
              <Info size={16} strokeWidth={1.5} aria-hidden="true" />
              <AlertDescription>{t.showcaseNotice}</AlertDescription>
            </Alert>
          ) : !ready ? (
            <Alert role="status">
              <Info size={16} strokeWidth={1.5} aria-hidden="true" />
              <AlertDescription>{t.notConnected}</AlertDescription>
            </Alert>
          ) : null}

          <div className="sr-only" aria-hidden="true">
            <label htmlFor={`${uid}-website`}>{t.honeypot}</label>
            <input id={`${uid}-website`} name="website" tabIndex={-1} autoComplete="off" />
          </div>

          {Object.keys(errors).length > 0 && (
            <Alert variant="destructive" role="alert">
              <AlertCircle size={16} strokeWidth={1.5} aria-hidden="true" />
              <AlertDescription>{t.review}</AlertDescription>
            </Alert>
          )}

          {notice && (
            <Alert variant="destructive" role="alert">
              <AlertCircle size={16} strokeWidth={1.5} aria-hidden="true" />
              <AlertDescription>{notice}</AlertDescription>
            </Alert>
          )}

          {active && notice && !challenge && (
            <Button
              type="button"
              variant="secondary"
              className="self-start"
              onClick={async () => {
                setNotice('');
                try {
                  const response = await fetch('/api/leads/challenge', {
                    cache: 'no-store',
                    signal: AbortSignal.timeout(5000),
                  });
                  if (!response.ok) throw new Error('not_ready');
                  const data = (await response.json()) as { token: string };
                  await new Promise((resolve) => setTimeout(resolve, 1600));
                  setChallenge(data.token);
                } catch {
                  setNotice(t.sendFailed);
                }
              }}
            >
              {t.retry}
            </Button>
          )}

          <div className="grid gap-5 sm:grid-cols-2">
            {fields.map((field) => {
              if (!field.name) return null;
              const name = field.name;
              const id = `${uid}-${name}`;
              const error = errors[name];
              const type = field.blockType;

              return (
                <div
                  key={name}
                  className={`flex flex-col gap-2 ${
                    type === 'textarea' || field.width === 100 ? 'sm:col-span-2' : ''
                  }`}
                >
                  {type === 'checkbox' ? (
                    <div className="flex min-h-11 items-start gap-3">
                      <Checkbox
                        id={id}
                        checked={Boolean(checkboxValues[name])}
                        onCheckedChange={(checked) =>
                          setCheckboxValues((prev) => ({ ...prev, [name]: checked === true }))
                        }
                        aria-invalid={!!error}
                        aria-describedby={error ? `${id}-error` : undefined}
                        className="mt-1"
                      />
                      <Label htmlFor={id} className="cursor-pointer font-normal leading-relaxed">
                        {field.label ?? name}
                      </Label>
                    </div>
                  ) : (
                    <>
                      <Label htmlFor={id}>
                        {field.label ?? name}
                        {field.required && <span aria-hidden="true"> *</span>}
                      </Label>
                      {type === 'textarea' ? (
                        <Textarea
                          id={id}
                          name={name}
                          required={field.required}
                          aria-invalid={!!error}
                          aria-describedby={error ? `${id}-error` : undefined}
                          maxLength={fieldMaxLength(field)}
                          rows={4}
                        />
                      ) : type === 'select' ? (
                        <Select
                          value={selectValues[name] ?? ''}
                          onValueChange={(value) =>
                            setSelectValues((prev) => ({ ...prev, [name]: value }))
                          }
                        >
                          <SelectTrigger
                            id={id}
                            aria-invalid={!!error}
                            aria-describedby={error ? `${id}-error` : undefined}
                          >
                            <SelectValue placeholder={t.choose} />
                          </SelectTrigger>
                          <SelectContent>
                            {field.options?.map((option) => (
                              <SelectItem key={option.value} value={option.value}>
                                {option.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <Input
                          id={id}
                          name={name}
                          required={field.required}
                          aria-invalid={!!error}
                          aria-describedby={error ? `${id}-error` : undefined}
                          maxLength={fieldMaxLength(field)}
                          type={type === 'email' ? 'email' : name === 'phone' ? 'tel' : 'text'}
                          inputMode={type === 'number' ? 'decimal' : undefined}
                          autoComplete={
                            name === 'name'
                              ? 'name'
                              : name === 'phone'
                                ? 'tel'
                                : name === 'email'
                                  ? 'email'
                                  : name === 'city'
                                    ? 'address-level2'
                                    : undefined
                          }
                          dir={name === 'phone' || type === 'email' ? 'ltr' : undefined}
                        />
                      )}
                    </>
                  )}
                  {error && (
                    <span className="error-msg" id={`${id}-error`}>
                      {error}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          <div className="space-y-1.5">
            <div className="flex min-h-11 items-start gap-3">
              <Checkbox
                id={`${uid}-consent`}
                checked={consent}
                onCheckedChange={(checked) => setConsent(checked === true)}
                aria-invalid={!!errors.consent}
                aria-describedby={errors.consent ? `${uid}-consent-error` : undefined}
                className="mt-1"
              />
              <Label
                htmlFor={`${uid}-consent`}
                className="cursor-pointer font-normal leading-relaxed text-[var(--foreground-body)]"
              >
                {t.consent}{' '}
                <Link
                  href={privacyHref}
                  className="text-[var(--foreground)] underline underline-offset-4 hover:text-[var(--accent)]"
                >
                  {t.privacy}
                </Link>
              </Label>
            </div>
            {errors.consent && (
              <p id={`${uid}-consent-error`} className="error-msg">
                {errors.consent}
              </p>
            )}
          </div>

          <Button
            type="submit"
            size="lg"
            disabled={!active || !challenge || state === 'sending'}
            className="w-full sm:w-auto sm:self-start"
          >
            {state === 'sending' ? (
              <>
                <Loader2 size={18} className="animate-spin" aria-hidden="true" />
                {t.sending}
              </>
            ) : active && !challenge ? (
              t.preparing
            ) : (
              <>
                {submitLabel ?? t.submit}
                <ArrowUpRight size={18} strokeWidth={1.5} aria-hidden="true" />
              </>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
