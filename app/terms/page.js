import LegalPage from '../../components/LegalPage';
import { fetchSiteSettings } from '../../lib/site-settings';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Terms and Conditions' };

export default async function TermsPage() {
  const settings = await fetchSiteSettings();
  return (
    <LegalPage
      title="Terms and Conditions"
      description="These terms explain how Harvest Basket works for buyers and sellers, and what you can expect when you use the marketplace."
      updated="23 December 2026"
      contactEmail={settings.contact_email}
    >
      <h2>1. Using Harvest Basket</h2>
      <p>
        Harvest Basket is a marketplace that helps customers discover foodstuffs listed by sellers in Nigeria.
        By creating an account or using the site, you agree to these terms and to our Privacy Policy.
      </p>

      <h2>2. Accounts and account types</h2>
      <p>
        You must provide accurate information when you register. Accounts are either buyer accounts or seller
        accounts. You may not create an account on behalf of someone else without their permission, and you are
        responsible for keeping your password secure.
      </p>
      <p>
        Seller accounts are reviewed before they are activated. Harvest Basket may approve, reject or suspend a
        seller account where information cannot be verified or these terms are not followed.
      </p>

      <h2>3. Marketplace role</h2>
      <p>
        Sellers are independent businesses. They are responsible for the products they list, the prices they set,
        product quality, stock availability and fulfilment. Harvest Basket provides the marketplace and account
        tools, but it does not manufacture or own the products listed by sellers.
      </p>

      <h2>4. Products, prices and availability</h2>
      <p>
        Product names, descriptions, images, prices and stock quantities are supplied by sellers. While sellers are
        expected to keep their listings accurate, information may change. Always review the listing and confirm the
        final price with the seller or support team before paying.
      </p>

      <h2>5. Orders and payment</h2>
      <p>
        Placing an order creates an order request. No payment is taken at that point. Each seller then confirms
        availability, item price and the delivery fee for their items. Once all sellers have confirmed, the final
        total is displayed on your order page and you can pay securely through Paystack. Payments are currently in
        Paystack test mode.
      </p>
      <p>
        Your final total is the sum of your item subtotal, the customer service fee (default â‚¦200, set by the
        administrator) and all seller-confirmed delivery fees. An order is marked paid only after Paystack verifies
        the transaction on our server and sends a signed webhook. Harvest Basket does not store card details.
      </p>
      <p>
        An order number and private receipt link are provided so you can review the order. Do not share your receipt
        link publicly because it contains your order details.
      </p>

      <h2>6. Seller commissions, payouts and refunds</h2>
      <p>
        Sellers provide verified bank details and a Paystack subaccount before receiving payouts. A seller commission
        (default 5%, set by the administrator) is deducted from each seller&apos;s item subtotal, and their confirmed
        delivery fee is added to their payout. For orders with multiple sellers, Paystack splits each seller&apos;s
        share separately. Paystack gateway charges are accounted for in settlement records; customers do not provide
        bank details.
      </p>
      <p>
        If a seller cannot fulfil an order, it is cancelled before payment. Paid orders may be refunded through
        Paystack by an administrator; an order is marked refunded only after the refund is processed. Bank detail and
        fee changes are logged for security.
      </p>

      <h2>7. Delivery</h2>
      <p>
        Delivery arrangements and fees depend on your location and the seller. Each seller confirms their delivery
        charge before you pay. For multi-seller orders, delivery charges are combined into your final total.
      </p>

      <h2>8. Seller responsibilities</h2>
      <ul>
        <li>List only foodstuffs you are able to supply lawfully and safely.</li>
        <li>Keep prices, descriptions, images and stock quantities accurate.</li>
        <li>Respond to order requests and prepare items as agreed with the customer.</li>
        <li>Do not misuse customer delivery information or contact customers for unrelated marketing.</li>
      </ul>

      <h2>9. Acceptable use</h2>
      <p>
        You may not use Harvest Basket to submit false information, impersonate another person, upload unlawful or
        harmful content, interfere with the service, scrape private data, or attempt to access another customer&apos;s
        account or order.
      </p>

      <h2>10. Reviews and feedback</h2>
      <p>
        Reviews and price reports are moderated. We publish only genuine submissions and may remove content that is
        abusive, misleading or unrelated to the marketplace. Submitting a review does not guarantee publication.
      </p>

      <h2>11. Suspension and termination</h2>
      <p>
        We may limit or suspend access where an account breaches these terms, creates a security risk, or repeatedly
        provides inaccurate information. You may stop using the service at any time and ask support to close your account.
      </p>

      <h2>12. Limitation of liability</h2>
      <p>
        Harvest Basket is provided on an &quot;as available&quot; basis. To the extent permitted by law, we are not
        liable for indirect losses arising from a seller&apos;s products, pricing, stock or delivery arrangements.
        Nothing in these terms removes rights you have under applicable Nigerian consumer law.
      </p>

      <h2>13. Changes to these terms</h2>
      <p>
        We may update these terms as the marketplace develops. The latest version will be published on this page with
        the date above. Continued use after an update means you accept the revised terms.
      </p>

      <h2>14. Contact</h2>
      <p>
        For questions about these terms, use the contact support page. Public contact details appear there once they
        have been configured by an administrator.
      </p>
    </LegalPage>
  );
}

