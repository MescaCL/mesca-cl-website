'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { LockKeyhole, ShieldCheck } from 'lucide-react';

interface BookUnlockGateProps {
  heading: string;
  message: string;
  buttonLabel: string;
  href: string;
  checkoutAvailable: boolean;
}

export function BookUnlockGate({ heading, message, buttonLabel, href, checkoutAvailable }: BookUnlockGateProps) {
  return (
    <motion.section
      aria-labelledby="book-unlock-heading"
      initial={{ opacity: 0, y: 34 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.18 }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      className="relative mx-auto -mt-1 max-w-3xl overflow-hidden rounded-b-3xl border border-t-0 border-primary/20 bg-[#090611] px-6 py-9 text-center text-white shadow-[0_24px_80px_-28px_rgba(0,0,0,0.65)] sm:px-10"
    >
      <div className="pointer-events-none absolute inset-x-0 -top-20 h-40 bg-gradient-to-b from-transparent via-violet-950/30 to-[#090611]"/>
      <div className="relative">
        <div className="mx-auto grid h-11 w-11 place-items-center rounded-2xl border border-violet-300/20 bg-violet-400/10 text-violet-200">
          <LockKeyhole size={19}/>
        </div>
        <p className="mt-4 text-[10px] font-semibold uppercase tracking-[0.2em] text-violet-200">Preview complete</p>
        <h2 id="book-unlock-heading" className="mt-2 font-display text-2xl font-semibold sm:text-3xl">{heading}</h2>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-white/65">{message}</p>
        <Link href={href} className="mt-7 inline-flex min-h-16 w-full max-w-xl items-center justify-center gap-3 rounded-2xl bg-violet-300 px-8 py-5 text-sm font-extrabold uppercase tracking-[0.12em] text-[#10091a] shadow-xl shadow-violet-950/40 transition hover:-translate-y-0.5 hover:bg-violet-200 sm:text-base">
          {buttonLabel}<span aria-hidden="true">→</span>
        </Link>
        <p className="mt-4 flex items-center justify-center gap-2 text-[11px] text-white/50">
          <ShieldCheck size={13}/> {checkoutAvailable ? 'Secure order · payment verified before access' : 'Contact Mesca CL about the complete edition'}
        </p>
      </div>
    </motion.section>
  );
}
