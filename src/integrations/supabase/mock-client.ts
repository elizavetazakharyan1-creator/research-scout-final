import type { AuthChangeEvent, Session, SupabaseClient, User } from '@supabase/supabase-js';
import type { Database } from './types';

type TableName = keyof Database['public']['Tables'];
type Row = Record<string, unknown>;

const STORAGE_KEY = 'research_scout_local_mock_db_v1';

interface MockState {
  user: User | null;
  tables: Record<string, Row[]>;
}

const memoryState: MockState = {
  user: null,
  tables: {
    profiles: [],
    research_projects: [],
    saved_papers: [],
    research_notes: [],
    research_topics: [],
  },
};

function loadState(): MockState {
  if (typeof window === 'undefined') return memoryState;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return memoryState;
    const parsed = JSON.parse(raw) as Partial<MockState>;
    return {
      user: parsed.user ?? null,
      tables: {
        profiles: [],
        research_projects: [],
        saved_papers: [],
        research_notes: [],
        research_topics: [],
        ...(parsed.tables ?? {}),
      },
    };
  } catch {
    return memoryState;
  }
}

function saveState(state: MockState): void {
  memoryState.user = state.user;
  memoryState.tables = state.tables;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

function makeUser(email: string, displayName?: string): User {
  const now = new Date().toISOString();
  const id = `local-${email.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;
  return {
    id,
    app_metadata: { provider: 'email', providers: ['email'] },
    user_metadata: { display_name: displayName || email.split('@')[0] || 'Researcher' },
    aud: 'authenticated',
    confirmation_sent_at: now,
    created_at: now,
    email,
    email_confirmed_at: now,
    identities: [],
    last_sign_in_at: now,
    role: 'authenticated',
    updated_at: now,
  };
}

function makeSession(user: User): Session {
  return {
    access_token: 'local-mock-token',
    refresh_token: 'local-mock-refresh',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    token_type: 'bearer',
    user,
  };
}

type AuthListener = (event: AuthChangeEvent, session: Session | null) => void;
const listeners = new Set<AuthListener>();

function notify(event: AuthChangeEvent, session: Session | null) {
  for (const cb of listeners) {
    try {
      cb(event, session);
    } catch {
      // ignore listener errors
    }
  }
}

function createQueryBuilder(table: string) {
  let op: 'select' | 'insert' | 'upsert' | 'update' | 'delete' = 'select';
  let payload: Row | Row[] | null = null;
  let upsertConflict: string | undefined;
  let ignoreDuplicates = false;
  const filters: Array<{ col: string; val: unknown }> = [];
  let orderBy: { col: string; ascending: boolean } | null = null;
  let mode: 'many' | 'single' | 'maybeSingle' = 'many';

  const execute = async (): Promise<{ data: unknown; error: null }> => {
    const state = loadState();
    const rows = state.tables[table] ?? [];
    const now = new Date().toISOString();

    const matches = (r: Row) => filters.every((f) => r[f.col] === f.val);

    if (op === 'select') {
      let res = rows.filter(matches).map((r) => ({ ...r }));
      if (orderBy) {
        const { col, ascending } = orderBy;
        res = res.sort((a, b) => {
          const av = String(a[col] ?? '');
          const bv = String(b[col] ?? '');
          return ascending ? av.localeCompare(bv) : bv.localeCompare(av);
        });
      }
      if (mode === 'single') return { data: res[0] ?? null, error: null };
      if (mode === 'maybeSingle') return { data: res[0] ?? null, error: null };
      return { data: res, error: null };
    }

    if (op === 'insert') {
      const items = (Array.isArray(payload) ? payload : payload ? [payload] : []).map((item) => ({
        id: (item['id'] as string | undefined) ?? crypto.randomUUID(),
        title: '',
        content: '',
        color: 'lavender',
        created_at: now,
        updated_at: now,
        ...item,
      }));
      state.tables[table] = [...items, ...rows];
      saveState(state);
      return { data: mode === 'many' ? items : (items[0] ?? null), error: null };
    }

    if (op === 'upsert') {
      const items = Array.isArray(payload) ? payload : payload ? [payload] : [];
      const conflictCols = upsertConflict ? upsertConflict.split(',').map((s) => s.trim()) : ['id'];
      const nextRows = [...rows];
      for (const item of items) {
        const idx = nextRows.findIndex((existing) =>
          conflictCols.every((c) => existing[c] === item[c]),
        );
        if (idx >= 0) {
          if (!ignoreDuplicates) {
            nextRows[idx] = { ...nextRows[idx], ...item, updated_at: now };
          }
        } else {
          nextRows.unshift({
            id: (item['id'] as string | undefined) ?? crypto.randomUUID(),
            created_at: now,
            updated_at: now,
            ...item,
          });
        }
      }
      state.tables[table] = nextRows;
      saveState(state);
      return { data: mode === 'many' ? items : (items[0] ?? null), error: null };
    }

    if (op === 'update') {
      const updated: Row[] = [];
      state.tables[table] = rows.map((r) => {
        if (!matches(r)) return r;
        const next = { ...r, ...(payload as Row), updated_at: now };
        updated.push(next);
        return next;
      });
      saveState(state);
      return { data: mode === 'many' ? updated : (updated[0] ?? null), error: null };
    }

    if (op === 'delete') {
      state.tables[table] = rows.filter((r) => !matches(r));
      saveState(state);
      return { data: null, error: null };
    }

    return { data: null, error: null };
  };

  const builder: Record<string, unknown> = {
    select: () => {
      if (op === 'select') op = 'select';
      return builder;
    },
    insert: (data: Row | Row[]) => {
      op = 'insert';
      payload = data;
      return builder;
    },
    upsert: (data: Row | Row[], opts?: { onConflict?: string; ignoreDuplicates?: boolean }) => {
      op = 'upsert';
      payload = data;
      upsertConflict = opts?.onConflict;
      ignoreDuplicates = Boolean(opts?.ignoreDuplicates);
      return builder;
    },
    update: (data: Row) => {
      op = 'update';
      payload = data;
      return builder;
    },
    delete: () => {
      op = 'delete';
      return builder;
    },
    eq: (col: string, val: unknown) => {
      filters.push({ col, val });
      return builder;
    },
    order: (col: string, opts?: { ascending?: boolean }) => {
      orderBy = { col, ascending: opts?.ascending ?? true };
      return builder;
    },
    abortSignal: () => builder,
    single: () => {
      mode = 'single';
      return builder;
    },
    maybeSingle: () => {
      mode = 'maybeSingle';
      return builder;
    },
    then: <TResult1 = { data: unknown; error: null }, TResult2 = never>(
      onfulfilled?: ((value: { data: unknown; error: null }) => TResult1 | PromiseLike<TResult1>) | null,
      onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
    ) => execute().then(onfulfilled, onrejected),
  };

  return builder;
}

export function createMockSupabaseClient(): SupabaseClient<Database> {
  if (typeof console !== 'undefined') {
    console.warn('[AI Studio] Supabase env vars not configured — using in-memory/localStorage mock.');
  }

  const mock = {
    auth: {
      getUser: async () => {
        const state = loadState();
        return { data: { user: state.user }, error: null };
      },
      getSession: async () => {
        const state = loadState();
        return {
          data: { session: state.user ? makeSession(state.user) : null },
          error: null,
        };
      },
      onAuthStateChange: (cb: AuthListener) => {
        listeners.add(cb);
        return {
          data: {
            subscription: {
              id: 'mock-sub',
              callback: cb,
              unsubscribe: () => {
                listeners.delete(cb);
              },
            },
          },
        };
      },
      signUp: async ({
        email,
        options,
      }: {
        email: string;
        password: string;
        options?: { data?: { display_name?: string } };
      }) => {
        const user = makeUser(email, options?.data?.display_name);
        const session = makeSession(user);
        const state = loadState();
        state.user = user;
        const profiles = state.tables['profiles'] ?? [];
        if (!profiles.some((p) => p['id'] === user.id)) {
          profiles.push({
            id: user.id,
            email: user.email ?? email,
            display_name: options?.data?.display_name ?? email.split('@')[0] ?? '',
            created_at: user.created_at,
          });
          state.tables['profiles'] = profiles;
        }
        saveState(state);
        notify('SIGNED_IN', session);
        return { data: { user, session }, error: null };
      },
      signInWithPassword: async ({ email }: { email: string; password: string }) => {
        const user = makeUser(email);
        const session = makeSession(user);
        const state = loadState();
        state.user = user;
        const profiles = state.tables['profiles'] ?? [];
        if (!profiles.some((p) => p['id'] === user.id)) {
          profiles.push({
            id: user.id,
            email: user.email ?? email,
            display_name: email.split('@')[0] ?? '',
            created_at: user.created_at,
          });
          state.tables['profiles'] = profiles;
        }
        saveState(state);
        notify('SIGNED_IN', session);
        return { data: { user, session }, error: null };
      },
      signOut: async () => {
        const state = loadState();
        state.user = null;
        saveState(state);
        notify('SIGNED_OUT', null);
        return { error: null };
      },
      resetPasswordForEmail: async () => ({ data: {}, error: null }),
      updateUser: async () => {
        const state = loadState();
        return { data: { user: state.user }, error: null };
      },
      setSession: async () => {
        const state = loadState();
        return { data: { user: state.user, session: state.user ? makeSession(state.user) : null }, error: null };
      },
    },
    from: (table: TableName) => createQueryBuilder(String(table)),
  };

  return mock as unknown as SupabaseClient<Database>;
}
