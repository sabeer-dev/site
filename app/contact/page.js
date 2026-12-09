import Link from 'next/link';
import SupportForm from '../../components/SupportForm';
import { Icon } from '../../components/Icons';
import { fetchSiteSettings } from '../../lib/site-settings';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Contact support',
  description: 'Contact the Harvest Basket support team about an order, account or seller question.'
};

export default async function ContactPage() {
  const settings = await fetchSiteSettings();
  const details = [
    { icon: 'mail', label: 'Email', value: settings.contact_email, href: settings.contact_email ? `mailto:${settings.contact_email}` : '' },
    { icon: 'phone', label: 'Phone', value: settings.contact_phone, href: settings.contact_phone ? `tel:${settings.contact_phone.replace(/\s+/g, '')}` : '' },
    { icon: 'headset', label: 'WhatsApp', value: settings.whatsapp_number ? 'Chat on WhatsApp' : '', href: settings.whatsapp_number ? `https://wa.me/${settings.whatsapp_number.replace(/\D/g, '')}` : '' },
    { icon: 'map-pin', label: 'Address', value: settings.business_address, href: '' },
    { icon: 'clock', label: 'Support hours', value: settings.support_hours, href: '' }
  ].filter((item) => item.value);

  return (
    <main className="hb-support-page">
      <header className="hb-support-topbar">
        <Link className="hb-brand" href="/" aria-label="Harvest Basket home">
          <span className="hb-brand-mark"><Icon name="basket" /></span>
          <span className="hb-brand-text">
            <strong>Harvest<span>Basket</span></strong>
            <small>Nigeria&apos;s food marketplace</small>
          </span>
        </Link>
        <Link className="hb-btn hb-btn-outline" href="/">Back to shop</Link>
      </header>

      <div className="hb-container hb-support-layout">
        <section className="hb-support-copy">
          <span className="hb-kicker"><Icon name="headset" /> Customer support</span>
          <h1>We&apos;re here to help.</h1>
          <p>
            Send us a message about an order, your account, a product listing or becoming a seller.
            Include your order number when your question is about an order.
          </p>

          <div className="hb-support-details">
            {details.length ? details.map((item) => (
              <div key={item.label}>
                <span className="hb-support-detail-icon"><Icon name={item.icon} /></span>
                <span>
                  <small>{item.label}</small>
                  {item.href ? (
                    <a href={item.href} target={item.href.startsWith('http') ? '_blank' : undefined} rel={item.href.startsWith('http') ? 'noopener noreferrer' : undefined}>
                      {item.value}
                    </a>
                  ) : (
                    <strong>{item.value}</strong>
                  )}
                </span>
              </div>
            )) : (
              <p className="hb-support-empty">
                <Icon name="info" /> Public contact details have not been published yet. Use the form to reach the support team.
              </p>
            )}
          </div>

          <div className="hb-support-help">
            <h2>Before you write</h2>
            <ul>
              <li>Check the <Link href="/#faq">frequently asked questions</Link> for delivery, payment and seller answers.</li>
              <li>For order questions, have your order number and receipt link ready.</li>
              <li>Harvest Basket will never ask for your password or card details by email.</li>
            </ul>
          </div>
        </section>

        <section className="hb-support-card" aria-labelledby="hb-support-form-title">
          <h2 id="hb-support-form-title">Send a support message</h2>
          <p>Your message goes to the Harvest Basket support team for review.</p>
          <SupportForm />
        </section>
      </div>
    </main>
  );
}
