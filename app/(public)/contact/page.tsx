import type { Metadata } from 'next';
import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { ContactForm } from '@/components/contact/contact-form';
import { SocialIcon } from '@/components/shared/social-icon';
import { getProfile, getSocialLinks, getContactResponseTime, getSetting } from '@/lib/data';
import { PUBLIC_CONTACT_EMAIL } from '@/lib/site-config';
import { getPageMetadata } from '@/lib/data';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const meta = await getPageMetadata('contact');
  return {
    title: meta.title,
    description: meta.description,
  };
}

export default async function ContactPage() {
  const [
    profile,
    socialLinks,
    responseTime,
    meta,
    formHeading,
    formDescription,
    directHeading,
    emailLabel,
    phoneLabel,
    whatsappLabel,
    locationLabel,
    responseTimeLabel,
  ] = await Promise.all([
    getProfile(),
    getSocialLinks(true),
    getContactResponseTime(),
    getPageMetadata('contact'),
    getSetting('contact_form_heading'),
    getSetting('contact_form_description'),
    getSetting('contact_direct_heading'),
    getSetting('contact_email_label'),
    getSetting('contact_phone_label'),
    getSetting('contact_whatsapp_label'),
    getSetting('contact_location_label'),
    getSetting('contact_response_time_label'),
  ]);
  const contactEmail = PUBLIC_CONTACT_EMAI¶»§q«^