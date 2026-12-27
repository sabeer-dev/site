
require('dotenv').config({ path: '.env.local' });

const { createClient } = require('@supabase/supabase-js');
const readline = require('readline');

const ADMIN_EMAIL = 'shehuusmanumar176@gmail.com';

if (!process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Missing Supabase environment variables.');
  process.exit(1);
}

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  }
);

async function resetAdmin() {
  // Find the exact admin account
  const { data, error } = await supabase.auth.admin.listUsers();

  if (error) {
    console.error('Supabase error details:', error);
    return;
  }

  const admin = data.users.find(
    user => user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );

  if (!admin) {
    console.log('Admin account not found. No changes made.');
    return;
  }

  console.log('Admin account found:', ADMIN_EMAIL);

  // Request new password
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  const password = await new Promise(resolve => {
    rl.question('Enter your new password: ', resolve);
  });

  rl.close();

  if (password.length < 12) {
    console.log('Password must contain at least 12 characters.');
    return;
  }

  // Update only the matching account
  const { error: updateError } =
    await supabase.auth.admin.updateUserById(admin.id, {
      password
    });

  if (updateError) {
    console.error('Password update error:', updateError);
    return;
  }

  console.log('SUCCESS: Admin password updated!');
  console.log('Account:', ADMIN_EMAIL);
}

resetAdmin().catch(error => {
  console.error('Unexpected error:', error.message);
});
