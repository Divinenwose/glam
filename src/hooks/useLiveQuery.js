import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'

/**
 * Load data from Supabase and keep it live.
 *
 *   const { data, loading, error, refetch } = useLiveQuery(
 *     async () => { const { data, error } = await supabase.from('bookings').select('*'); if (error) throw error; return data },
 *     [user?.id],
 *     { realtime: ['bookings'] },            // refetch automatically when these tables change
 *   )
 *
 * - `fetcher` must return the data or throw.
 * - `deps` re-run the fetch when they change (like useEffect).
 * - `realtime` is a list of table names, or { table, filter } (e.g. filter: `customer_id=eq.${id}`).
 *   Row Level Security still applies, so people only receive changes they are allowed to see.
 * - Pass `enabled: false` to skip loading (e.g. until the user id is known).
 */
// Only these tables are in the supabase_realtime publication (migration 004). Subscribing to any
// other table would never deliver events (and risks failing the whole channel), so they are skipped.
const REALTIME_TABLES = ['messages', 'notifications', 'bookings', 'conversations', 'payments']

export function useLiveQuery(fetcher, deps = [], options = {}) {
  const { realtime: requested = [], enabled = true, initial = null } = options
  const realtime = requested.filter((item) => REALTIME_TABLES.includes(typeof item === 'string' ? item : item?.table))
  const [data, setData] = useState(initial)
  const [loading, setLoading] = useState(enabled)
  const [error, setError] = useState(null)
  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher
  const runId = useRef(0)
  // `loading` must already be true on the very render where `enabled` flips on (or the deps
  // change), otherwise pages flash their "empty" state for one frame before the fetch starts.
  const key = enabled ? JSON.stringify(deps) : null
  const keyRef = useRef(key)
  keyRef.current = key
  const [doneKey, setDoneKey] = useState(null)

  const load = useCallback(async (silent = false) => {
    const id = ++runId.current
    if (!silent) setLoading(true)
    try {
      const result = await fetcherRef.current()
      if (id === runId.current) { setData(result); setError(null) }
    } catch (err) {
      if (id === runId.current) setError(err)
    } finally {
      if (id === runId.current) { setLoading(false); setDoneKey(keyRef.current) }
    }
  }, [])

  useEffect(() => {
    if (!enabled) { setLoading(false); return }
    load(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ...deps])

  const realtimeKey = JSON.stringify(realtime)
  useEffect(() => {
    if (!enabled || realtime.length === 0) return undefined
    let timer
    const refresh = () => { clearTimeout(timer); timer = setTimeout(() => load(true), 250) }
    const channel = supabase.channel(`live-${Math.random().toString(36).slice(2)}`)
    realtime.forEach((item) => {
      const cfg = typeof item === 'string' ? { table: item } : item
      channel.on('postgres_changes', { event: '*', schema: 'public', table: cfg.table, ...(cfg.filter ? { filter: cfg.filter } : {}) }, refresh)
    })
    channel.subscribe()
    return () => { clearTimeout(timer); supabase.removeChannel(channel) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, realtimeKey])

  const refetch = useCallback(() => load(true), [load])

  return { data, loading: loading || (enabled && doneKey !== key), error, refetch, setData }
}

/** Throws the Supabase error, otherwise returns data. Handy inside fetchers. */
export function unwrap({ data, error }) {
  if (error) throw error
  return data
}
