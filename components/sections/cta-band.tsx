import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { getCtaBandConfig, getSetting } from '@/lib/data';
import type { Profile } from '@/types';
import { PUBLIC_CONTACT_EMAIL } from '@/lib/site-config';

interface CtaBandProps {
  profile: Profile | null;
}

export async function CtaBand({ profile }: CtaBandProps) {
  const [ctaBand, ctaLabel] = await Promise.all([
    getCtaBandConfig(),
    getSetting('cta_band_button_label'),
  ]);
  const contactEmail = PUBLIC_CONTACT_EMAIL;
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
          <h2 className="mx-auto mt-6 max-w-2xl font-display text-3xl font-bold tracking-tight sm:text-4xl">
            {ctaBand.heading}
          </h2>

          <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-muted-foreground">
            {ctaBand.description}
          </p>

¶»§q«^