import { redirect } from 'next/navigation';
import { getAuthenticatedUser } from '@/lib/auth';
import { query } from '@/lib/db';
import type { CategoryItem, UserProfile } from '@/types/journal';

export async function requireDashboardContext(): Promise<{
  user: UserProfile;
  categories: CategoryItem[];
}> {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect('/login');
  }

  const catRes = await query<CategoryItem>(
    `SELECT id, user_id, name, slug, color_hex, is_default, created_at::text
     FROM categories
     WHERE user_id = $1::uuid
     ORDER BY is_default DESC, name ASC`,
    [user.id]
  );

  return {
    user,
    categories: catRes.rows,
  };
}
