export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'night';

export type EntryMood =
  | 'tenang'
  | 'senang'
  | 'fokus'
  | 'lelah'
  | 'bersyukur'
  | 'biasa';

export type PreferredTheme = 'light' | 'dark' | 'system';

export type SyncMode = 'every_entry' | 'daily_summary';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  timezone: string;
  preferred_theme: PreferredTheme;
  session_timeout_hours: number;
  has_recovery_code: boolean;
  recovery_code_updated_at: string | null;
  password_recovered_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CategoryItem {
  id: string;
  user_id: string;
  name: string;
  slug: string;
  color_hex: string | null;
  is_default: boolean;
  created_at: string;
}

export interface EntryPhotoItem {
  id: string;
  entry_id: string;
  user_id: string;
  blob_url: string;
  blob_pathname: string;
  mime_type: string;
  file_size_bytes: number;
  sort_order: number;
  created_at: string;
}

export interface PendingPhotoUpload {
  id?: string;
  blob_url: string;
  blob_pathname: string;
  mime_type: string;
  file_size_bytes: number;
  sort_order: number;
}

export interface JournalEntryItem {
  id: string;
  user_id: string;
  category_id: string | null;
  category_name: string | null;
  category_slug: string | null;
  category_color: string | null;
  title: string | null;
  subtitle: string | null;
  body: string;
  entry_date: string; // YYYY-MM-DD
  entry_time: string | null; // HH:MM
  time_of_day: TimeOfDay;
  mood: EntryMood | null;
  location_label: string | null;
  highlight: string | null;
  is_favorite: boolean;
  google_event_id: string | null;
  created_at: string;
  updated_at: string;
  photos: EntryPhotoItem[];
}

export interface WritingStats {
  streakDays: number;
  monthCount: number;
  totalCount: number;
}

export interface CalendarIntegration {
  id: string;
  user_id: string;
  is_enabled: boolean;
  google_calendar_id: string | null;
  sync_mode: SyncMode;
  feed_token: string | null;
  last_synced_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExternalCalendarEvent {
  uid: string;
  summary: string;
  description: string | null;
  location: string | null;
  date: string; // YYYY-MM-DD
  startTime: string | null; // HH:MM
  endTime: string | null; // HH:MM
  isAllDay: boolean;
}
