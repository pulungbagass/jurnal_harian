import { TimelineClient } from '@/components/TimelineClient';
import { requireDashboardContext } from '@/lib/dashboard-data';
import { fetchUserEntries } from '@/lib/entries-query';

export const dynamic = 'force-dynamic';

export default async function TimelinePage() {
  const { user, categories } = await requireDashboardContext();
  const { entries, total, hasMore } = await fetchUserEntries({
    userId: user.id,
    page: 1,
    limit: 20,
    sortMode: 'chronological_desc',
  });

  return (
    <TimelineClient
      user={user}
      initialCategories={categories}
      initialEntries={entries}
      initialTotal={total}
      initialHasMore={hasMore}
    />
  );
}
