import { TodayClient } from '@/components/TodayClient';
import { requireDashboardContext } from '@/lib/dashboard-data';
import {
  fetchOnThisDayEntries,
  fetchUserEntries,
  fetchWritingStats,
} from '@/lib/entries-query';
import { getLocalDateAndTime } from '@/lib/time';

export const dynamic = 'force-dynamic';

export default async function TodayPage() {
  const { user, categories } = await requireDashboardContext();
  const { date: todayDate } = getLocalDateAndTime(user.timezone);

  const [{ entries }, onThisDayEntries, writingStats] = await Promise.all([
    fetchUserEntries({
      userId: user.id,
      date: todayDate,
      limit: 100,
      page: 1,
      sortMode: 'daily_asc',
    }),
    fetchOnThisDayEntries(user.id, todayDate),
    fetchWritingStats(user.id, todayDate),
  ]);

  return (
    <TodayClient
      user={user}
      initialCategories={categories}
      initialEntries={entries}
      initialOnThisDayEntries={onThisDayEntries}
      initialWritingStats={writingStats}
      todayDate={todayDate}
    />
  );
}
