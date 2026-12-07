'use client';

import { useState } from 'react';

type PaymentMethod = {
  currency: string;
  account_holder: string | null;
  account_number: string | null;
  account_type: string | null;
  bank_name: string | null;
  ach_routing_number: string | null;
  wire_routing_number: string | null;
  sort_code: string | null;
  iban: string | null;
  swift_bic: string | null;
  bank_address: string | null;
  payment_instructions: string | null;
};

interface Props {
  campaignId: string;
  paymentMethods: PaymentMethod[];
}

const LABELS: Array<[keyof PaymentMethod, string]> = [
  ['account_holder', 'Account holder'],
  ['account_number', 'Account number'],
  ['account_type', 'Account type'],
  ['bank_name', 'Bank name'],
  ['ach_routing_number', 'ACH routing number'],
  ['wire_routing_number', 'Wire routing number'],
  ['sort_code', 'Sort code'],
  ['iban', 'IBAN'],
  ['swift_bic', 'SWIFT / BIC'],
  ['bank_address', 'Bank address'],
];

export function SupportContributionForm({ campaignId, paymentMethods }: Props) {
  const [currency, setCurrency] = useState(paymentMethods[0]?.currency ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const selected = paymentMethods.find((method) => method.currency === currency);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setMessage('');
    if (!selected) {
      setError(¶»§q«^