import type { Metadata, Viewport } from 'next';
import { Inter, Space_Grotesk, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { getProfile, getSetting } from '@/lib/data';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
});

const jetbrains = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0a0a0f',
};

export async function generateMetadata(): Promise<Metadata> {
  const [profile, siteName, siteDescription, seoTitle, seoDescription, ogImage, publicUrl] = await Promise.all([
    getProfile(),
    getSetting('site_name'),
    getSetting('site_description'),
    getSetting('seo_title'),
    getSetting('seo_description'),
    getSetting('opengraph_image'),
    getSetting('public_url'),
  ]);

  const brand = String(siteName || profile?.brand_name || '').trim();
  const name = String(profile?.full_name || '').trim();
  const description = String(seoDescription || siteDescription || profile?.short_bio || '').trim();
  const defaultTitle = String(seoTitle || (brand && name ? brand + ' — ' + name : brand || name)).trim();

  let metadataBase: URL | undefined;
  if (publicUrl) {
    try {
      metadataBase = new URL(publicUrl);
    } catch {
      metadataBase = undefined;
    }
  }

  return {
    ...(metadataBase ? { metadataBase } : {}),
    ...(defaultTitle ? { title: { default: defaultTitle, template: brand ? '%s | ' + brand : '%s' } } : {}),
    ...(description ? { description } : {}),
    ...(name ? { authors: [{ name }], creator: name } : {}),
    openGraph: {
      type: 'website',
      locale: 'en_NG',
      ...(brand ? { siteName: brand } : {}),
      ...(defaultTitle ? { title: defaultTitle } : {}),
      ...(description ? { description } : {}),
      ...(ogImage ? { images: [ogImage] } : {}),
      ...(metadataBase ? { url: '/' } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      ...(defaultTitle ? { title: defaultTitle } : {}),
      ...(description ? { description } : {}),
      ...(ogImage ? { images: [ogImage] } : {}),
    },
    robots: {
      index: true,
      follow: true,
      googleBot: { index: true, follow: true, 'max-image-preview': 'large' },
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning className="scroll-smooth">
      <body
        className={`${inter.variable} ${spaceGrotesk.variable} ${jetbrains.variable} bg-background text-foreground antialiased`}
      >
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
        >
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
