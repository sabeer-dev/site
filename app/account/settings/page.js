import AccountPage from '../../../components/customer-auth/AccountPage';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Account settings', robots: { index: false, follow: false } };

export default function CustomerSettingsPage() {
  return <AccountPage nextPath="/account/settings" />;
}
