# Private book PDF storage setup

The Books editor uses a dedicated Cloudflare R2 bucket for original PDFs. Do not point this at the public media bucket.

## Required Vercel environment variables

Set these for Preview and Production:

- `R2_ACCOUNT_ID`
- `R2_ACCESS_KEY_ID`
- `R2_SECRET_ACCESS_KEY`
- `R2_PRIVATE_BUCKET_NAME` — the name of a dedicated R2 bucket with **Public Development URL disabled** and no public custom domain.

The access key should have Object Read and Object Write permissions scoped only to this private bucket. Do not expose these values in client-side variables.

## Bucket CORS

In Cloudflare Dashboard → R2 → the private bucket → Settings → CORS Policy, add a policy that allows browser uploads from the website. Replace the example origins with the exact production and preview origins you use:

```json
[
  {
    "AllowedOrigins": [
      "https://mesca-cl-website.vercel.app",
      "http://localhost:3000"
    ],
    "AllowedMethods": ["PUT"],
    "AllowedHeaders": ["Content-Type"],
    "ExposeHeaders": [],
    "MaxAgeSeconds": 3600
  }
]
```

If you use a Vercel preview domain, add its exact origin as another allowed origin. Do not use a wildcard origin for a bucket containing paid books.

## Upload behaviour

- The admin API requires a valid admin session and same-origin CSRF checks before signing an upload.
- The browser uploads directly to R2 using a short-lived (10-minute) single-object PUT URL, avoiding Vercel's small server request-body limit.
- The server verifies the object exists, its byte size matches, and its stored content type is `application/pdf`.
- The editor stores only the opaque object key in the book record. It never stores a public PDF URL.
- The complete PDF is not yet served to customers. Secure page-limited previews, paid entitlements, protected downloads, and order fulfilment are separate follow-on work and must be completed before enabling paid book sales.

## Important

Never enable public access on this bucket. A public R2 bucket or public custom domain defeats the privacy boundary even if the application hides the object key.
