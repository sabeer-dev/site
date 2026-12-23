import AccountPage from '../../../components/customer-auth/AccountPage';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Customer dashboard', robots: { index: false, follow: false } };

export default function CustomerDashboardPage() {
  return <AccountPage nextPath="/customer/dashboard" />;
}
