import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy - Mesca CL',
  description: 'Privacy policy for Mesca CL personal website.',
};

export default async function PrivacyPage() {
  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4">
      <div className="max-w-3xl mx-auto">
        <h1 className="font-display text-3xl font-bold tracking-tight mb-8">Privacy Policy</h1>
        
        <div className="prose max-w-none">
          <h2 className="font-display text-2xl font-semibold tracking-tight mb-4">Information We Collect</h2>
          <p>We collect information that you provide voluntarily through our website forms, including but not limited to:</p>
          <ul>
            <li>Name and email address when contacting us</li>
            <li>Email address when subscribing to the newsletter</li>
            <li>Name, email address and comment content when leaving an article comment</li>
            <li>Profile information including name, bio, and profile image</li>
            <li>Phone and WhatsApp numbers for contact features</li>
            <li>Location information (optional)</li>
          </ul>

          <h2 className="font-display text-2xl font-semibold tracking-tight mb-4">How We Use Your Information</h2>
          <p>We use the information we collect for the following purposes:</p>
          <ul>
            <li>To provide and maintain the website functionality</li>
            <li>To improve user experience and content</li>
            <li>To respond to your inquiries and requests</li>
            <li>To send newsletter updates to people who subscribe</li>
            <li>To review and moderate submitted comments</li>
            <li>To display your profile information publicly on the website</li>
            <li>To administer the website and analyze aggregate page usage</li>
          </ul>

          <h2 className="font-display text-2xl font-semibold tracking-tight mb-4">Analytics and Data Storage</h2>
          <p>We record aggregate page-view counts to understand which public pages are useful. This analytics tracking stores the page path only; it does not retain your IP address or browser user-agent string.</p>
          <p>When someone submits a comment, we also retain the request IP address and browser user-agent for moderation and abuse prevention. These details are private to the site administrator; only approved comment names and comment text are displayed publicly. Newsletter email addresses are used for occasional updates and can be removed from the subscriber list on request.</p>
          <p>Your data is stored securely and accessed only by authorized personnel. We implement appropriate technical and organizational measures to protect your information.</p>
          <p>Profile data, project information and website content are stored in the website database. Financial contribution data is handled securely through appropriate payment processors.</p>

          <h2 className="font-display text-2xl font-semibold tracking-tight mb-4">Your Rights</h2>
          <p>You have the right to:</p>
          <ul>
            <li>Access your personal data</li>
            <li>Request correction of inaccurate data</li>
            <li>Request deletion of your data</li>
            <li>Opt-out of certain data processing activities</li>
          </ul>

          <h2 className="font-display text-2xl font-semibold tracking-tight mb-4">Changes to This Policy</h2>
          <p>We may update this privacy policy from time to time. We will notify users of any changes by posting the new privacy policy on this page.</p>
        </div>
      </div>
    </div>
  );
}