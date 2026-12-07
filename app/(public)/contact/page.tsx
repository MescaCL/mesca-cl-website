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
    ...(meta.title.trim() ? { title: meta.title.trim() } : {}),
    ...(meta.description.trim() ? { description: meta.description.trim() } : {}),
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
    savedContactEmail,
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
    getSetting('public_contact_email'),
  ]);
  const contactEmail = savedContactEmail?.trim() || PUBLIC_CONTACT_EMAIL;

  const whatsappNumber = (profile?.whatsapp_number ?? '').replace(/[^\d]/g, '');

  return (
    <>
      <PageHeader
        eyebrow={meta.eyebrow}
        title={meta.title}
        description={meta.description}
      />

      <section className="container py-16 md:py-24">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-border/80 bg-card p-6 shadow-sm sm:p-8">
              {formHeading && <h2 className="font-display text-xl font-semibold tracking-tight">{formHeading}</h2>}

              {formDescription && <p className="mt-2 text-sm text-muted-foreground">{formDescription}</p>}
              <div className="mt-7">
                <ContactForm />
              </div>
            </div>
          </div>

          <aside className="lg:col-span-5">
            <div className="space-y-5">
              <div className="rounded-2xl border border-border/80 bg-card p-6 shadow-sm">
                {directHeading && (
                  <h2 className="font-display text-sm font-semibold uppercase tracking-[0.16em]">
                    {directHeading}
                  </h2>
                )}
                <ul className="mt-5 space-y-4 text-sm">
                  {contactEmail && (
                    <li className="flex items-start gap-3">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                        <Mail size={15} />
                      </span>
                      <div>
                        {emailLabel && <p className="text-xs text-muted-foreground">{emailLabel}</p>}
                        <a
                          href={`mailto:${contactEmail}`}
                          className="font-medium transition-colors hover:text-primary"
                        >
                          {contactEmail}
                        </a>
                      </div>
                    </li>
                  )}


                  {profile?.phone_number && (
                    <li className="flex items-start gap-3">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                        <Phone size={15} />
                      </span>
                      <div>
                        {phoneLabel && <p className="text-xs text-muted-foreground">{phoneLabel}</p>}
                        <a
                          href={`tel:${profile.phone_number.replace(/\s+/g, '')}`}
                          className="font-medium transition-colors hover:text-primary"
                        >
                          {profile.phone_number}
                        </a>
                      </div>
                    </li>
                  )}

                  {whatsappNumber && (
                    <li className="flex items-start gap-3">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#25D366]/12 text-[#25D366]">
                        <MessageCircle size={15} />
                      </span>
                      <div>
                        {whatsappLabel && <p className="text-xs text-muted-foreground">{whatsappLabel}</p>}
                        <a
                          href={`https://wa.me/${whatsappNumber}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium transition-colors hover:text-primary"
                        >
                          {profile?.whatsapp_number}
                        </a>
                      </div>
                    </li>
                  )}

                  {profile?.location && (
                    <li className="flex items-start gap-3">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                        <MapPin size={15} />
                      </span>
                      <div>
                        {locationLabel && <p className="text-xs text-muted-foreground">{locationLabel}</p>}
                        <p className="font-medium">{profile.location}</p>
                      </div>
                    </li>
                  )}

                  {responseTime && (
                    <li className="flex items-start gap-3">
                      <div>
                        {responseTimeLabel && <p className="text-xs text-muted-foreground">{responseTimeLabel}</p>}
                        <p className="font-medium">{responseTime}</p>
                      </div>
                    </li>
                  )}
                </ul>
              </div>

              {socialLinks.length > 0 && (
                <div className="rounded-2xl border border-border/80 bg-card p-6 shadow-sm">
                  <h2 className="font-display text-sm font-semibold uppercase tracking-[0.16em]">
                    Socials
                  </h2>
                  <div className="mt-5 flex flex-wrap gap-2">
                    {socialLinks.map((link) => (
                      <a
                        key={link.id}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:bg-accent hover:text-foreground"
                      >
                        <SocialIcon platform={link.icon || link.platform} className="h-3.5 w-3.5" />
                        {link.label || link.platform}
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}