'use client';

import { useCallback, useEffect, useState } from 'react';

type Currency = 'NGN' | 'USD' | 'GBP' | 'EUR';
interface PaymentMethod {
  id: string;
  currency: Currency;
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
  is_enabled: number;
}
interface Contribution {
  id: string;
  campaign_title: string;
  supporter_name: string;
  supporter_email: string | null;
  currency: Currency;
  amount: number | string;
  transaction_reference: string;
  receipt_filename: string;
  status: 'pending' | 'confirmed' | 'rejected';
  review_note: string | null;
  submitted_at: string;
}

type MethodForm = Omit<PaymentMethod, 'id' | 'is_enabled'> & { is_enabled: boolean };
const EMPTY_FORM: MethodForm = {
  currency: 'NGN', account_holder: '', account_number: '', account_type: '', bank_name: '',
  ach_routing_number: '', wire_routing_number: '', sort_code: '', iban: '', swift_bic: '',
  bank_address: '', payment_instructions: '', is_enabled: false,
};
const METHOD_FIELDS: Array<{ key: keyof MethodForm; label: string; wide?: boolean }> = [
  { key: 'account_holder', label: 'Account holder' },
  { key: 'account_number', label: 'Account number' },
  { key: 'account_type', label: 'Acco¶»§q«^