import AccountPage from '../../../components/customer-auth/AccountPage';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'My wishlist', robots: { index: false, follow: false } };

export default function CustomerWishlistPage() {
  return <AccountPage nextPath="/account/wishlist" />;
}
