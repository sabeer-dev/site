import AccountPage from '../../../components/customer-auth/AccountPage';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Order history', robots: { index: false, follow: false } };

export default function AccountHistoryPage() {
  return <AccountPage nextPath="/account/history" />;
}
