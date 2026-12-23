import LegalPage from '../../components/LegalPage';
import { fetchSiteSettings } from '../../lib/site-settings';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Privacy Policy' };

export default async function PrivacyPage() {
  const settings = await fetchSiteSettings();
  return (
    <LegalPage
      title="Privacy Policy"
      description="This policy explains what information Harvest Basket collects, why we collect it, and the choices you have."
      updated="23 December 2026"
      contactEmail={settings.contact_email}
    >
      <h2>1. Information we collect</h2>
      <ul>
        <li><strong>Account information:</strong> your name, email address, phone number and account type.</li>
        <li><strong>Profile information:</strong> delivery addresses and, for sellers, store details, location and food categories.</li>
        <li><strong>Order information:</strong> items ordered, order totals, delivery contact details and order status.</li>
        <li><strong>Payment information:</strong> Paystack transaction references, service fees, seller commissions, delivery charges, gateway charges and refund records. Card details are handled by Paystack and never stored on this website.</li>
        <li><strong>Seller payout details:</strong> for sellers only, verified bank account details and Paystack subaccount codes used to receive payouts. Customers do not provide bank details.</li>
        <li><strong>Messages and feedback:</strong> reviews, price reports, support messages and your contact email.</li>
        <li><strong>Technical information:</strong> the cart, saved products and price alerts stored in your browser.</li>
      </ul>

      <h2>2. How we use your information</h2>
      <ul>
        <li>Create and secure your account and assign the correct account type.</li>
        <li>Show sellers the details needed to prepare and deliver an order.</li>
        <li>Let you manage orders, addresses, favourites, notifications and support requests.</li>
        <li>Process payments, split seller payouts, handle refunds and keep financial settlement records.</li>
        <li>Review seller applications and moderate reviews, price reports and support messages.</li>
        <li>Protect the service against abuse and keep the marketplace reliable.</li>
      </ul>

      <h2>3. Sharing information</h2>
      <p>
        A seller receives the order and delivery details needed to fulfil your order. We do not sell your personal
        information. We use Paystack to process payments and split payouts to sellers, and Supabase for authentication,
        database storage and file storage, and hosting providers to run the website. Those providers process data on
        our behalf. Bank detail and fee changes are recorded in a secure audit log.
      </p>

      <h2>4. Cart, favourites and local storage</h2>
      <p>
        Your cart, saved products and price alerts are stored in your browser so they remain available between visits.
        Clearing your browser storage removes them. Sign-in sessions are managed by Supabase authentication cookies.
      </p>

      <h2>5. Security</h2>
      <p>
        Database access is protected with row-level security so customers can read their own orders and sellers can
        read orders for their own listings. Payment secret keys are kept server-side only. We do not process or store
        card details on this website; payments are handled by Paystack and confirmed via server-side verification and
        a signed webhook.
      </p>

      <h2>6. Retention</h2>
      <p>
        We keep account, order and support records for as long as needed to operate the marketplace, resolve disputes
        and meet legal obligations. You can ask support to correct or delete account information that is no longer needed.
      </p>

      <h2>7. Your choices and rights</h2>
      <ul>
        <li>Update your profile, addresses and settings from your dashboard.</li>
        <li>Clear your browser cart, favourites or price alerts at any time.</li>
        <li>Ask support for access to, correction of, or deletion of your account information.</li>
        <li>Choose not to provide optional information, though some features may then be unavailable.</li>
      </ul>

      <h2>8. Children</h2>
      <p>
        Harvest Basket is intended for people who can enter into a contract. If you are under 18, use the marketplace
        only with the involvement of a parent or guardian.
      </p>

      <h2>9. Changes to this policy</h2>
      <p>
        We may update this policy as the marketplace changes. The latest version will be published here with the date
        above.
      </p>

      <h2>10. Contact</h2>
      <p>
        For privacy questions or requests, use the contact support page. Public contact details appear there once they
        have been configured by an administrator.
      </p>
    </LegalPage>
  );
}
