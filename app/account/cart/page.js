import AccountPage from '../../../components/customer-auth/AccountPage';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'My cart', robots: { index: false, follow: false } };

export default function AccountCartPage() {
  return <AccountPage nextPath="/account/cart" />;
}
