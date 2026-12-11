const memStore: Record<string, any[]> = {
  players: [{
    telegram_id: 123456789,
    first_name: "Player",
    stars_balance: 0,
    game_level: 1,
    xp: 0,
    vip: false,
    spin_tickets: 1,
    streak: 1,
    pool_multiplier: 1,
    permanent_xp_boost: false
  }],
  weekly_pool: [{ stars: 100, ends_at: new Date(Date.now() + 86400000 * 7).toISOString() }]
};

function getTable(table: string) {
  if (typeof window !== "undefined") {
    const saved = localStorage.getItem("gl_" + table);
    if (saved) return JSON.parse(saved);
  }
  return memStore[table] || [];
}

function saveTable(table: string, rows: any[]) {
  memStore[table] = rows;
  if (typeof window !== "undefined") {
    localStorage.setItem("gl_" + table, JSON.stringify(rows));
  }
}

function createMockClient(): any {
  return {
    from(table: string) {
      let rows = [...getTable(table)];
      const builder: any = {
        select: () => builder,
        eq: (col: string, val: any) => { rows = rows.filter((r: any) => r[col] === val); return builder; },
        in: (col: string, vals: any[]) => { rows = rows.filter((r: any) => vals.includes(r[col])); return builder; },
        order: () => builder,
        limit: () => builder,
        single: async () => ({ data: rows[0] || null, error: null }),
        maybeSingle: async () => ({ data: rows[0] || null, error: null }),
        insert: async (payload: any) => {
          const all = getTable(table);
          const items = Array.isArray(payload) ? payload : [payload];
          all.push(...items);
          saveTable(table, all);
          return { data: items, error: null };
        },
        update: (payload: any) => ({
          eq: async (col: string, val: any) => {
            const all = getTable(table).map((r: any) => r[col] === val ? { ...r, ...payload } : r);
            saveTable(table, all);
            return { data: all, error: null };
          }
        }),
        upsert: async (payload: any) => {
          const all = getTable(table);
          const items = Array.isArray(payload) ? payload : [payload];
          saveTable(table, [...all, ...items]);
          return { data: items, error: null };
        },
        then: (resolve: any) => resolve({ data: rows, count: rows.length, error: null })
      };
      return builder;
    },
    rpc: async (fn: string) => {
      if (fn === "weekly_pool_status") return { data: getTable("weekly_pool"), error: null };
      if (fn === "weekly_leaders") return { data: getTable("players"), error: null };
      return { data: null, error: null };
    },
    auth: {
      getSession: async () => ({ data: { session: null }, error: null }),
      getUser: async () => ({ data: { user: { id: "123456789" } }, error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } })
    },
    functions: {
      invoke: async () => ({ data: { ok: true }, error: null })
    }
  };
}

export const supabase = createMockClient();
export function getSupabaseClient() { return supabase; }
export default supabase;
