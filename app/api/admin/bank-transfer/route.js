import { createSupabaseServerClient } from '../../../../lib/supabase/server';
import { createSupabaseServiceClient } from '../../../../lib/supabase/service';

export const dynamic = 'force-dynamic';

async function requireAdmin() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: Response.json({ error: 'Supabase is not configured.' }, { status: 503 }) };
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return { error: Response.json({ error: 'Please sign in.' }, { status: 401 }) };
  const { data: admin } = await supabase
    .from('admin_users')
    .select('email')
    .eq('email', user.email)
    .maybeSingle();
  if (!admin) return { error: Response.json({ error: 'Only an administrator can manage bank transfers.' }, { status: 403 }) };
  return { supabase };
}

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { data, error } = await auth.supabase.rpc('admin_list_bank_transfer_submissions');
  if (error) return Response.json({ error: error.message }, { status: 400 });

  const service = createSupabaseServiceClient();
  const items = Array.isArray(data) ? data : [];
  for (const item of items) {
    if (item.receipt_path && service) {
      const { data: signed } = await service.storage
        .from('payment-receipts')
        .createSignedUrl(item.receipt_path, 3600);
      item.receipt_url = signed?.signedUrl || '';
    }
  }
  return Response.json({ submissions: items });
}

export async function POST(request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const body = await request.json().catch(() => ({}));
    const submissionId = String(body?.submission_id || '').trim();
    const action = String(body?.action || '').trim().toLowerCase();
    const note = String(body?.note || '').trim().slice(0, 1000);
    if (!/^[0-9a-f-]{36}$/i.test(submissionId) || !['verify', 'reject'].includes(action)) {
      return Response.json({ error: 'A valid submission and action are required.' }, { status: 400 });
    }
    const { data, error } = await auth.supabase.rpc('admin_review_bank_transfer', {
      p_submission_id: submissionId,
      p_action: action,
      p_note: note
    });
    if (error) return Response.json({ error: error.message }, { status: 400 });
    return Response.json({ result: data });
  } catch (error) {
    console.error('[Harvest Basket] Admin bank transfer review failed.', error.message);
    return Response.json({ error: error.message || 'Could not review this payment.' }, { status: 500 });
  }
}
