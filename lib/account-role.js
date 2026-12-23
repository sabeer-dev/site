export const ACCOUNT_ROLE_DESTINATIONS = {
  customer: '/customer/dashboard',
  seller: '/seller/dashboard'
};

export function destinationForRole(role, context = {}) {
  if (role === 'seller') return ACCOUNT_ROLE_DESTINATIONS.seller;
  if (role === 'customer') return ACCOUNT_ROLE_DESTINATIONS.customer;
  if (context.suggestedRole === 'seller') return '/account/setup/seller';
  if (context.suggestedRole === 'customer') return '/account/setup/customer';
  return '/account/select-role';
}

function isMissingTable(error) {
  return Boolean(error && ['PGRST205', '42P01'].includes(error.code));
}

export async function getAccountRoleContext(supabase, userId, options = {}) {
  if (!supabase || !userId) {
    return {
      role: null,
      suggestedRole: null,
      sellerProfile: null,
      hasCustomerProfile: false,
      roleTableMissing: false
    };
  }

  const [roleResult, customerResult, sellerResult] = await Promise.all([
    supabase
      .from('account_roles')
      .select('role')
      .eq('user_id', userId)
      .maybeSingle(),
    supabase
      .from('customer_profiles')
      .select('user_id')
      .eq('user_id', userId)
      .maybeSingle(),
    supabase
      .from('seller_profiles')
      .select('user_id, business_name, seller_full_name, phone, email, state, city, market_address, food_categories, business_description, status')
      .eq('user_id', userId)
      .maybeSingle()
  ]);

  const roleTableMissing = isMissingTable(roleResult.error);
  const sellerTableMissing = isMissingTable(sellerResult.error);

  let role = roleResult.data?.role || null;

  // Preserve existing customer accounts when role migration has not run yet.
  if (!role && customerResult.data?.user_id) role = 'customer';
  // If a seller profile exists, treat as seller.
  if (!role && sellerResult.data?.user_id) role = 'seller';

  if (role !== 'customer' && role !== 'seller') role = null;

  const requestedRole = options.requestedRole;
  const suggestedRole = !role && (requestedRole === 'seller' || requestedRole === 'customer')
    ? requestedRole
    : null;

  return {
    role,
    suggestedRole,
    sellerProfile: sellerTableMissing ? null : (sellerResult.data || null),
    hasCustomerProfile: Boolean(customerResult.data?.user_id),
    roleTableMissing,
    sellerTableMissing,
    roleError: roleResult.error && !roleTableMissing ? roleResult.error : null
  };
}
