import { redirect } from 'next/navigation';
import { isSupabaseConfigured } from '@/lib/env';
import { createClient } from '@/lib/supabase/server';
import { AppShell } from '@/components/AppShell';
import type { UserProfile } from '@/lib/types';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!isSupabaseConfigured()) {
    redirect('/login');
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const metadata = user.user_metadata ?? {};
  const profile: UserProfile = {
    id: user.id,
    email: user.email ?? null,
    name:
      (typeof metadata.full_name === 'string' && metadata.full_name) ||
      (typeof metadata.name === 'string' && metadata.name) ||
      (typeof metadata.user_name === 'string' && metadata.user_name) ||
      user.email?.split('@')[0] ||
      'Pengurus',
    avatarUrl: typeof metadata.avatar_url === 'string' ? metadata.avatar_url : null,
  };

  return <AppShell user={profile}>{children}</AppShell>;
}
