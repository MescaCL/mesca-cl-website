'use client';

import { useRef, useState } from 'react';
import { FileText, Loader2, UploadCloud } from 'lucide-react';

interface Props {
  value: string;
  onChange: (value: string) => void;
}

const MAX_PDF_BYTES = 100 * 1024 * 1024;

export function PrivatePdfPicker({ value, onChange }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const upload = async (file: File) => {
    setError('');
    if (file.type !== 'application/pdf' || !file.name.toLowerCase().endsWith('.pdf')) {
      setError('Choose a PDF file.');
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      setError('This PDF is larger than the 100 MB upload limit.');
      return;
    }
    const signature = await file.slice(0, 5).text();
    if (signature !== '%PDF-') {
      setError('This file does not appear to be a valid PDF.');
      return;
    }

    setBusy(true);
    try {
      const signResponse = await fetch('/api/admin/books/private-upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'sign', filename: file.name, size: file.size, contentType: 'application/pdf' }),
      });
      const signed = await signResponse.json();
      if (!signResponse.ok) throw new Error(signed.message ?? 'Could not prepare a secure upload.');

      const uploadResponse = await fetch(signed.uploadUrl, {
        method: 'PUT',
        headers: signed.headers,
        body: file,
      });
      if (!uploadResponse.ok) {
        throw new Error('The private storage upload failed. Check the private storage connection and try again.');
      }

      const verifyResponse = await fetch('/api/admin/books/private-upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify', objectKey: signed.objectKey, size: file.size }),
      });
      const verified = await verifyResponse.json();
      if (!verifyResponse.ok) throw new Error(verified.message ?? 'The uploaded PDF could not be verified.');

      onChange(verified.objectKey);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'PDF upload failed.');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void upload(file);
        }}
      />
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-muted/20 p-4">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
          {busy ? <Loader2 size={19} className="animate-spin" /> : <FileText size={19} />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground">{busy ? 'Uploading securely…' : value ? 'Private PDF attached' : 'No private PDF uploaded'}</p>
          <p className="mt-1 break-all text-xs text-muted-foreground">{value || 'The original PDF is stored in a dedicated private Blob store, not the public media library.'}</p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-50"
        >
          <UploadCloud size={15} />
          {busy ? 'Please wait' : value ? 'Replace PDF' : 'Upload PDF'}
        </button>
        {value && !busy && <button type="button" onClick={() => onChange('')} className="text-xs text-destructive hover:underline">Remove</button>}
      </div>
      {error && <p className="text-xs text-destructive" role="alert">{error}</p>}
      <p className="text-xs leading-relaxed text-muted-foreground">Maximum 100 MB. Upload uses a short-lived, single-object URL. The complete book is not made publicly accessible by this upload.</p>
    </div>
  );
}
