import { FavoritesClient } from '@/components/FavoritesClient';
import { requireDashboardContext } from '@/lib/dashboard-data';
import { fetchUserEntries } from '@/lib/entries-query';

export const dynamic = 'force-dynamic';

export default async function FavoritesPage() {
  const { user, categories } = await requireDashboardContext();
  const { entries } = await fetchUserEntries({
    userId: user.id,
    favorite: true,
    page: 1,
    limit: 100,
    sortMode: 'chronological_desc',
  });

  return (
    <FavoritesClient
      user={user}
      initialCategories={categories}
      initialEntries={entries}
    />
  );
}
