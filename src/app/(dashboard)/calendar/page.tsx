import { CalendarClient } from '@/components/CalendarClient';
import { requireDashboardContext } from '@/lib/dashboard-data';
import { fetchUserEntries } from '@/lib/entries-query';
import { getLocalDateAndTime } from '@/lib/time';

export const dynamic = 'force-dynamic';

export default async function CalendarPage() {
  const { user, categories } = await requireDashboardContext();
  const { date: todayDate } = getLocalDateAndTime(user.timezone);
  const currentMonth = todayDate.slice(0, 7);

  const { entries } = await fetchUserEntries({
    userId: user.id,
    month: currentMonth,
    limit: 200,
    page: 1,
    sortMode: 'daily_asc',
  });

  return (
    <CalendarClient
      user={user}
      initialCategories={categories}
      initialMonth={currentMonth}
      initialToday={todayDate}
      initialEntries={entries}
    />
  );
}
