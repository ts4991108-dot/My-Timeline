export type AccessRole = 'owner' | 'contributor' | 'viewer';
export type AccessStatus = 'pending' | 'accepted' | 'revoked';
export type MediaType = 'photo' | 'video';

// Note: these are declared with `type` (not `interface`) so they get an
// implicit index signature — required for the `Database` shape below to
// structurally satisfy supabase-js's `GenericSchema` constraint.
export type User = {
  id: string;
  auth_id: string;
  display_name: string | null;
  email: string | null;
  avatar_url: string | null;
  created_at: string;
};

export type Timeline = {
  id: string;
  owner_id: string;
  title: string;
  created_at: string;
};

export type TimelineAccess = {
  id: string;
  timeline_id: string;
  user_id: string | null;
  role: AccessRole;
  invite_email: string | null;
  invited_by: string | null;
  status: AccessStatus;
  created_at: string;
};

export type TimelineEvent = {
  id: string;
  timeline_id: string;
  title: string;
  start_date: string;
  end_date: string;
  created_by: string;
  created_at: string;
};

export type Entry = {
  id: string;
  timeline_id: string;
  event_id: string | null;
  entry_date: string;
  caption: string | null;
  created_by: string;
  created_at: string;
};

export type Media = {
  id: string;
  entry_id: string;
  storage_path: string;
  thumbnail_path: string | null;
  media_type: MediaType;
  duration_seconds: number | null;
  created_at: string;
};

export type EntryWithMedia = Entry & {
  media: Media[];
};

type Relationship = {
  foreignKeyName: string;
  columns: string[];
  isOneToOne: boolean;
  referencedRelation: string;
  referencedColumns: string[];
};

type Table<Row, Relationships extends Relationship[], Insert = Partial<Row>, Update = Partial<Row>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: Relationships;
};

// Foreign-key metadata so PostgREST's embedded-select type inference
// (`.select('*, media(*)')` etc.) can resolve relationships. This mirrors
// what `supabase gen types typescript` would produce from the schema in
// supabase/migrations/0001_init.sql — keep the two in sync.
export type Database = {
  public: {
    Tables: {
      users: Table<User, []>;
      timelines: Table<
        Timeline,
        [{ foreignKeyName: 'timelines_owner_id_fkey'; columns: ['owner_id']; isOneToOne: false; referencedRelation: 'users'; referencedColumns: ['id'] }]
      >;
      timeline_access: Table<
        TimelineAccess,
        [
          { foreignKeyName: 'timeline_access_timeline_id_fkey'; columns: ['timeline_id']; isOneToOne: false; referencedRelation: 'timelines'; referencedColumns: ['id'] },
          { foreignKeyName: 'timeline_access_user_id_fkey'; columns: ['user_id']; isOneToOne: false; referencedRelation: 'users'; referencedColumns: ['id'] },
        ]
      >;
      events: Table<
        TimelineEvent,
        [{ foreignKeyName: 'events_timeline_id_fkey'; columns: ['timeline_id']; isOneToOne: false; referencedRelation: 'timelines'; referencedColumns: ['id'] }]
      >;
      entries: Table<
        Entry,
        [
          { foreignKeyName: 'entries_timeline_id_fkey'; columns: ['timeline_id']; isOneToOne: false; referencedRelation: 'timelines'; referencedColumns: ['id'] },
          { foreignKeyName: 'entries_event_id_fkey'; columns: ['event_id']; isOneToOne: false; referencedRelation: 'events'; referencedColumns: ['id'] },
        ]
      >;
      media: Table<
        Media,
        [{ foreignKeyName: 'media_entry_id_fkey'; columns: ['entry_id']; isOneToOne: false; referencedRelation: 'entries'; referencedColumns: ['id'] }]
      >;
    };
    Views: Record<string, never>;
    Functions: {
      invite_to_timeline: {
        Args: { _timeline_id: string; _email: string; _role: string };
        Returns: TimelineAccess;
      };
      revoke_timeline_access: {
        Args: { _timeline_id: string; _access_id: string };
        Returns: void;
      };
    };
  };
};
