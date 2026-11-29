import { redirect } from 'next/navigation';
import AdminDashboard from '../../components/AdminDashboard';
import { Icon } from '../../components/Icons';
import { isSupabaseConfigured } from '../../lib/supabase/config';
import { createSupabaseServerClient } from '../../lib/supabase/server';

export const dynamic = 'force-dynamic';

function SetupNotice() {
  return (
    <main className="admin-auth">
      <div className="admin-auth-card">
        <a className="admin-back" href="/"><Icon name="arrow-right" /> Back to site</a>
        <span className="section-tag"><Icon name="shield" /> Admin</span>
        <h1>Supabase is not configured</h1>
        <p>Add your Supabase environment variables and run <code>supabase/admin.sql</code> to enable the admin area.</p>
      </div>
    </main>
  );
}

export default async function AdminPage() {
  if (!isSupabaseConfigured) return <SetupNotice />;

  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect('/admin/login');

  const { data: adminRecord } = await supabase
    .from('admin_users')
    .select('email')
    .eq('email', user.email)
    .maybeSingle();

  if (!adminRecord) redirect('/admin/login');

  const [categoryResult, productResult, sellerResult, testimonialResult] = await Promise.all([
    supabase.from('categories').select('*').order('sort_order', { ascending: true }),
    supabase.from('products').select('*').order('sort_order', { ascending: true }),
    supabase.from('sellers').select('*').order('sort_order', { ascending: true }),
    supabase.from('testimonials').select('id', { count: 'exact', head: true })
  ]);

  const hasError = [categoryResult, productResult, sellerResult, testimonialResult].some(
    (result) => result.error
  );

  if (hasError) {
    return (
      <main className="admin-auth">
        <div className="admin-auth-card">
          <a className="admin-back" href="/"><Icon name="arrow-right" /> Back to site</a>
          <h1>Unable to load the catalogue</h1>
          <p>Check that <code>supabase/schema.sql</code> and <code>supabase/admin.sql</code> have both been run in your Supabase project.</p>
        </div>
      </main>
    );
  }

  const sellers = sellerResult.data || [];
  const products = (productResult.data || []).map((product) => ({
    ...product,
    sellers: sellers
      .filter((seller) => seller.product_id === product.id)
      .map((seller) => ({ ...seller, price: Number(seller.price) }))
  }));

  return (
    <AdminDashboard
      userEmail={user.email}
      categories={categoryResult.data || []}
      initialProducts={products}
      testimonialCount={testimonialResult.count || 0}
    />
  );
}
