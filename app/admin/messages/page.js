import { redirect } from 'next/navigation';
import AdminMessagesClient from '../../../components/admin/AdminMessagesClient';
import { isSupabaseConfigured } from '../../../lib/supabase/config';
import { createSupabaseServerClient } from '../../../lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Admin Support Inbox', robots: { index: false, follow: false } };

export default async function AdminMessagesPage() {
  if (!isSupabaseConfigured) redirect('/admin/login');
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/admin/login');

  const { data: admin } = await supabase
    .from('admin_users')
    .select('email')
    .eq('email', user.email)
    .maybeSingle();
  if (!admin) redirect('/admin/login');

  return <AdminMessagesClient adminUserId={user.id} />;
}
