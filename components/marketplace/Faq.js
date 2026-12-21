import Link from 'next/link';
import { Icon } from '../Icons';
import { getPublicContactChannels } from '../../lib/public-contact';

const faqs = [
  {
    question: 'How do I place an order on Harvest Basket?',
    answer:
      'Search for a food item or browse a category, choose a seller listing, add the item to your basket, then continue to checkout. Enter your delivery details and submit the order request. You will receive an order number and a private receipt link.'
  },
  {
    question: 'Are the prices on the site current?',
    answer:
      'Prices are set by the sellers who list them. Each product shows the available seller listings and the time the price was last updated where that information is available. Always confirm the final price with the seller before paying.'
  },
  {
    question: 'Can I pay for my order online?',
    answer:
      'Online payment is not enabled yet. Harvest Basket records your order request and the seller or support team will confirm availability, delivery and payment directly with you. No payment is taken by this website.'
  },
  {
    question: 'How does delivery work?',
    answer:
      'Delivery is arranged after your order is confirmed, because costs depend on your location and the seller. The checkout total covers the listed items only; any delivery fee is confirmed separately before fulfilment.'
  },
  {
    question: 'How do I become a seller?',
    answer:
      'Create an account and choose Seller, then complete your store profile with your shop name, location, phone number and the food categories you sell. New seller accounts are reviewed by the Harvest Basket team. Once approved, you can add products and manage orders from your seller dashboard.'
  },
  {
    question: 'How do I get help with an order or my account?',
    answer:
      'Use the contact support page to send a message to the Harvest Basket team. Include your order number if your question is about an order.'
  }
];

export default function Faq({ settings }) {
  const contactChannels = getPublicContactChannels(settings);

  return (
    <section className="hb-section hb-faq" id="faq">
      <div className="hb-container hb-faq-grid">
        <div className="hb-faq-copy" data-reveal>
          <span className="hb-kicker"><Icon name="help" /> Questions</span>
          <h2>Frequently asked questions</h2>
          <p>
            Everything you need to know about shopping, delivery and selling on Harvest Basket.
            Still need help? Send a support message or use the contact details below.
          </p>
          <Link className="hb-link-btn" href="/contact">
            Contact support <Icon name="arrow-right" />
          </Link>
          {contactChannels.length ? (
            <ul className="hb-faq-contact-list" aria-label="Harvest Basket contact details">
              {contactChannels.map((channel) => (
                <li key={channel.label}>
                  <Icon name={channel.icon} />
                  <a
                    href={channel.href}
                    target={channel.href.startsWith('http') ? '_blank' : undefined}
                    rel={channel.href.startsWith('http') ? 'noopener noreferrer' : undefined}
                  >
                    {channel.label}: {channel.value}
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="hb-faq-contact-empty">
              Direct phone, WhatsApp and email details are not published yet. Please use the support form.
            </p>
          )}
        </div>
        <div className="hb-faq-list" data-reveal>
          {faqs.map((item, index) => (
            <details className="hb-faq-item" key={item.question} open={index === 0}>
              <summary>
                <span>{item.question}</span>
                <Icon name="chevron-down" />
              </summary>
              <p>{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
