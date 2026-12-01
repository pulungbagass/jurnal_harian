'use client';

import { Moon, Sun, Sunrise, Sunset } from 'lucide-react';
import type { TimeOfDay } from '@/types/journal';

export function TimeOfDayIcon({
  timeOfDay,
  className = 'w-4 h-4',
}: {
  timeOfDay: TimeOfDay;
  className?: string;
}) {
  switch (timeOfDay) {
    case 'morning':
      return <Sunrise className={`${className} text-amber-600 dark:text-amber-400`} />;
    case 'afternoon':
      return <Sun className={`${className} text-sky-600 dark:text-sky-400`} />;
    case 'evening':
      return <Sunset className={`${className} text-orange-600 dark:text-orange-400`} />;
    case 'night':
      return <Moon className={`${className} text-indigo-600 dark:text-indigo-400`} />;
  }
}
