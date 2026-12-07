import type { Metadata, Viewport } from 'next';
import './globals.css';
import { getProfile, getSetting } from '@/lib/data';

export const dynamic = 'force-dynamic';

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
  const defaultTitle = String(seoTitle || (brand && name ? brand + ' â€” ' + name : brand || name)).trim();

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
      locale: 'en_¶»§q«^