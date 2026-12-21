import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { getPostBySlug } from '@/lib/data/content';
import { executePrimary } from '@/lib/db';
import { BookOrderForm } from '@/components/public/book-order-form';
import { isBookCommerceEnabled } from '@/lib/book-commerce-config';
import { BOOK_CURRENCIES, getCountryCurrency, getCountryName, getNgnExchangeRate, type BookCurrency } from '@/lib/book-currency';

export const dynamic = 'force-dynamic';

type PaymentMethod = {
  currency: BookCurrency;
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

export default async function BookOrderPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!isBookCommerceEnabled()) notFound();
  const book = await getPostBySlug(slug);
  if (!book || book.post_type !== 'book' || Number(book.soft_copy_enabled) !== 1 ||
      book.book_access_mode === 'free' || Number(book.soft_copy_price_ngn) <= 0 ||
      !book.soft_copy_pdf_url || Number(book.book_rights_confirmed) !== 1) notFound();

  const requestHeaders = await headers();
  const countryCode = requestHeaders.get('x-vercel-ip-country');
  const countryName = getCountryName(countryCode);
  const suggestedCurrency = getCountryCurrency(countryCode);

  const rows = await executePrimary(`
    SELECT currency, account_holder, account_number, account_type, bank_name,
      ach_routing_number, wire_routing_number, sort_code, iban, swift_bic,
      bank_address, payment_instructions
    FROM support_payment_methods WHERE is_enabled = 1 ORDER BY currency ASC
  `) as PaymentMethod[];

  const available = await Promise.all(rows.filter(row => BOOK_CURRENCIES.includes(row.currency)).map(async method => {
    try {
      const rate = await getNgnExchangeRate(method.currency);
      return { ...method, rate, amount: Number(book.soft_copy_price_ngn) * rate };
    } catch {
      return null;
    }
  }));
  const currencyOptions = available.filter((option): option is NonNullable<typeof option> => option !== null);
  const initialCurrency = currencyOptions.some(option => option.currency === suggestedCurrency)
    ? suggestedCurrency
    : currencyOptions.some(option => option.currency === 'NGN')
      ? 'NGN'
      : currencyOptions.some(option => option.currency === 'USD')
        ? 'USD'
        : currencyOptions[0]?.currency ?? 'NGN';

  return (
    <main className="container max-w-3xl py-10 md:py-16">
      <Link href={`/books/${book.slug}#book-preview`} className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground hover:text-primary"><ArrowLeft size={14}/>Back to the book</Link>
      <header className="my-8">
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">Complete your digital-book order</p>
        <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight sm:text-4xl">Make this book yours.</h1>
        <p className="mt-3 text-sm leading-7 text-muted-foreground">A few details, a simple bank transfer, and once your payment is verified, your complete book will be unlocked in your personal online reader.</p>
        <p className="mt-2 text-xs text-muted-foreground">Checkout location detected: {countryName}. You can choose from the currencies enabled for book payments.</p>
      </header>
      <BookOrderForm
        bookId={book.id}
        bookTitle={book.title}
        priceNgn={Number(book.soft_copy_price_ngn)}
        countryName={countryName}
        initialCurrency={initialCurrency}
        currencyOptions={currencyOptions}
      />
      <p className="mt-6 flex items-start justify-center gap-2 text-center text-xs leading-5 text-muted-foreground"><ShieldCheck size={15} className="mt-0.5 shrink-0"/>Your payment is checked manually. A receipt alone never unlocks a book.</p>
    </main>
  );
}
