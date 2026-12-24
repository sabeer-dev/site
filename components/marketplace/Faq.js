import Link from 'next/link';
import { Icon } from '../Icons';
import { getPublicContactChannels } from '../../lib/public-contact';

const faqs = [
  {
    question: 'How do I place an order on Harvest Basket?',
    answer:
      'Browse items, compare seller prices and add to your basket without an account. At checkout, sign in or create an account with your email and Nigerian phone number, enter your delivery details and submit the order request. You will receive an order number and a private receipt link.'
  },
  {
    question: 'Are the prices on the site current?',
    answer:
      'Prices are set by the sellers who list them. Each product shows the available seller listings and the time the price was last updated where that information is available. Always confirm the final price with the seller before paying.'
  },
  {
    question: 'Can I pay for my order online?',
    answer:
      'Yes. Payments are processed through Paystack (currently in test mode). After you place an order, each seller confirms availability, item price and delivery fee. You then see the item total, customer service fee, delivery fee and final total before paying through Paystack. An order is marked paid only after server-side verification and a signed Paystack webhook.'
  },
  {
    question: 'What fees does Harvest Basket charge?',
    answer:
      'Customers pay a flat customer service fee (default ₦200) per order. Sellers pay a commission on their item subtotal (default 5%). Paystack gateway charges are also accounted for. Your seller receives their item total minus commission plus their confirmed delivery fee; customers never provide bank details.'
  },
  {
    question: 'How does delivery work?',
    answer:
      'Each seller confirms availability and the delivery fee for their items before you pay. Delivery fees for orders with multiple sellers are added together and shown in your final Paystack total.'
  },
  {
    question: 'What happens if an order is cancelled or refunded?',
    answer:
      'If a seller cannot fulfil an item, the order is cancelled before payment and you are not charged. If a paid order is cancelled by an administrator, a refund is processed through Paystack and the order is marked refunded only after the refund is confirmed.'
  },
  {
    question: 'How do I become a seller?',
    answer:
      'Create an account with your email and Nigerian phone number and choose Seller, then complete your store profile with your shop name, location and the food categories you sell. New seller accounts are reviewed by the Harvest Basket team. Once approved, you can add products, verify your bank account and manage orders from your seller dashboard.'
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
