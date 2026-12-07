import AccountPage from '../../../components/customer-auth/AccountPage';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'My orders', robots: { index: false, follow: false } };

export default function CustomerOrdersPage() {
  return <AccountPage nextPath="/account/orders" />;
}
