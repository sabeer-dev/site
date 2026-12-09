import AccountPage from '../../../components/customer-auth/AccountPage';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Notifications', robots: { index: false, follow: false } };

export default function AccountNotificationsPage() {
  return <AccountPage nextPath="/account/notifications" />;
}
