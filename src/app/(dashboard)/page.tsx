import { TodayClient } from '@/components/TodayClient';
import { requireDashboardContext } from '@/lib/dashboard-data';
import { fetchUserEntries } from '@/lib/entries-query';
import { getLocalDateAndTime } from '@/lib/time';

export const dynamic = 'force-dynamic';

export default async function TodayPage() {
  const { user, categories } = await requireDashboardContext();
  const { date: todayDate } = getLocalDateAndTime(user.timezone);

  const { entries } = await fetchUserEntries({
    userId: user.id,
    date: todayDate,
    limit: 100,
    page: 1,
    sortMode: 'daily_asc',
  });

  return (
    <TodayClient
      user={user}
      initialCategories={categories}
      initialEntries={entries}
      todayDate={todayDate}
    />
  );
}
