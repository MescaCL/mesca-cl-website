import Link from 'next/link';
import { ArrowRight, CalendarClock } from 'lucide-react';
import { getCtaBandConfig, getSetting } from '@/lib/data';
import type { Profile } from '@/types';

interface CtaBandProps {
  profile: Profile | null;
}

export async function CtaBand({ profile }: CtaBandProps) {
  const [ctaBand, configuredContactEmail, ctaLabel] = await Promise.all([
    getCtaBandConfig(),
    getSetting('contact_email'),
    getSetting('cta_band_button_label'),
  ]);
  const contactEmail = configuredContactEmail || profile?.email;
  if (!ctaBand.heading && !ctaBand.description) return null;

  return (
    <section className="container pb-20 pt-4 md:pb-28">
      <div className="relative overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/10 via-primary/5 to-transparent px-6 py-14 text-center md:py-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-primary/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-purple-500/10 blur-3xl"
        />

        <div className="relative">
          <span className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-background/60 px-3.5 py-1.5 text-xs font-medium text-primary backdrop-blur">
            <CalendarClock size={13} />{ctaBand.heading}
          </span>

          <h2 className="mx-auto mt-6 max-w-2xl font-display text-3xl font-bold tracking-tight sm:text-4xl">
            {ctaBand.heading}
          </h2>

          <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-muted-foreground">
            {ctaBand.description}
          </p>

          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            {ctaLabel && (
              <Link
                href="/contact"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-primary px-7 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/25 transition-all hover:-translate-y-0.5 hover:shadow-xl"
              >
                {ctaLabel}
                <ArrowRight size={16} />
              </Link>
            )}
            {contactEmail && (
              <a
                href={`mailto:${contactEmail}`}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-border bg-background/70 px-7 text-sm font-semibold text-foreground backdrop-blur transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:bg-accent"
              >
                {contactEmail}
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}