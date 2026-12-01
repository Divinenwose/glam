// Run:  deno test supabase/functions/_tests/
function assertEquals(actual: unknown, expected: unknown, msg = '') {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`${msg} Expected ${JSON.stringify(expected)} but got ${JSON.stringify(actual)}`)
  }
}
import { decide, type DecideInput } from '../_shared/booking_rules.ts'
import { overlaps, withinWorkingHours, dayName, lagosTimestamp } from '../_shared/catalog.ts'
import { ensureBooking, finalizeTransaction, refundPayment } from '../_shared/paystack.ts'

const H = 3600 * 1000
const base: DecideInput = {
  action: 'confirm', status: 'pending', isCustomerOwner: false, isStylistOwner: true, isAdmin: false,
  startMs: Date.now() + 48 * H, nowMs: Date.now(),
}
const d = (o: Partial<DecideInput>) => decide({ ...base, ...o })

Deno.test('stylist confirms a pending booking; nobody else can', () => {
  assertEquals(d({}), { ok: true, newStatus: 'confirmed', refund: false })
  assertEquals((d({ isStylistOwner: false, isCustomerOwner: true }) as any).code, 403)
  assertEquals((d({ isStylistOwner: false, isAdmin: true }) as any).code, 403)
  assertEquals((d({ isStylistOwner: false }) as any).code, 404) // strangers learn nothing
  assertEquals((d({ status: 'confirmed' }) as any).code, 409)
})

Deno.test('decline refunds in full', () => {
  assertEquals(d({ action: 'decline' }), { ok: true, newStatus: 'cancelled', refund: true })
  assertEquals((d({ action: 'decline', status: 'confirmed' }) as any).ok, false)
})

Deno.test('complete only after the appointment has started', () => {
  const now = Date.now()
  assertEquals((d({ action: 'complete', status: 'confirmed', startMs: now + H, nowMs: now }) as any).ok, false)
  assertEquals(d({ action: 'complete', status: 'confirmed', startMs: now - H, nowMs: now }), { ok: true, newStatus: 'completed', refund: false })
  assertEquals((d({ action: 'complete', status: 'pending', startMs: now - H, nowMs: now }) as any).ok, false)
  assertEquals((d({ action: 'complete', isStylistOwner: false, isCustomerOwner: true, status: 'confirmed', startMs: now - H, nowMs: now }) as any).code, 403)
})

Deno.test('customer cancellation refund rules', () => {
  const c = { action: 'cancel' as const, isStylistOwner: false, isCustomerOwner: true }
  const now = Date.now()
  assertEquals(d({ ...c, status: 'pending', startMs: now + H, nowMs: now }), { ok: true, newStatus: 'cancelled', refund: true })
  assertEquals(d({ ...c, status: 'confirmed', startMs: now + 30 * H, nowMs: now }), { ok: true, newStatus: 'cancelled', refund: true })
  assertEquals(d({ ...c, status: 'confirmed', startMs: now + 5 * H, nowMs: now }), { ok: true, newStatus: 'cancelled', refund: false })
  assertEquals((d({ ...c, status: 'completed' }) as any).ok, false)
  assertEquals((d({ ...c, status: 'cancelled' }) as any).ok, false)
  assertEquals((d({ ...c, status: 'in_progress' }) as any).ok, false)
})

Deno.test('stylist/admin cancelling always refunds the customer', () => {
  assertEquals(d({ action: 'cancel', status: 'confirmed', startMs: Date.now() + H }), { ok: true, newStatus: 'cancelled', refund: true })
  assertEquals(d({ action: 'cancel', status: 'confirmed', isStylistOwner: false, isAdmin: true, startMs: Date.now() + H }), { ok: true, newStatus: 'cancelled', refund: true })
})

Deno.test('calendar helpers', () => {
  assertEquals(dayName('2026-11-30'), 'monday')
  const hours = { monday: { start: '09:00', end: '18:00' }, sunday: null }
  assertEquals(withinWorkingHours(hours, '2026-11-30', '09:00'), true)
  assertEquals(withinWorkingHours(hours, '2026-11-30', '17:30'), true)
  assertEquals(withinWorkingHours(hours, '2026-11-30', '18:00'), false)
  assertEquals(withinWorkingHours(hours, '2026-11-30', '08:30'), false)
  assertEquals(withinWorkingHours(hours, '2026-11-29', '10:00'), false) // sunday closed
  assertEquals(withinWorkingHours(hours, '2026-12-01', '10:00'), false) // tuesday missing
  assertEquals(overlaps(600, 240, 780, 60), true)  // 10:00-14:00 vs 13:00-14:00
  assertEquals(overlaps(600, 240, 840, 60), false) // back-to-back is fine
  assertEquals(lagosTimestamp('2026-11-30', '09:00'), Date.parse('2026-11-30T08:00:00Z'))
})

// ---- in-memory stand-in for supabase-js ----
function fakeDb(tables: Record<string, Record<string, any>[]>, rpc: (name: string, args: any) => any = () => ({ data: null })) {
  const from = (t: string) => {
    const filters: [string, unknown][] = []
    let patch: Record<string, any> | null = null
    const rows = () => (tables[t] ??= []).filter((r) => filters.every(([k, v]) => r[k] === v))
    const api: any = {
      select: () => api,
      eq: (k: string, v: unknown) => { filters.push([k, v]); return api },
      update: (p: Record<string, any>) => { patch = p; return api },
      insert: (r: Record<string, any>) => { (tables[t] ??= []).push(r); return Promise.resolve({ error: null }) },
      maybeSingle: () => { const f = rows(); if (patch) f.forEach((r) => Object.assign(r, patch)); return Promise.resolve({ data: f[0] ?? null, error: null }) },
      then: (res: (v: unknown) => void) => { const f = rows(); if (patch) f.forEach((r) => Object.assign(r, patch)); res({ data: f, error: null }) },
    }
    return api
  }
  return { from, rpc: (n: string, a: any) => Promise.resolve(rpc(n, a)) }
}
const pay = () => ({ reference: 'GB-X', user_id: 'u1', amount: 46500, currency: 'NGN', status: 'completed', booking_id: null, payment_method: 'card', metadata: {} })
const reply = (ok: boolean, data: any = {}): typeof fetch =>
  (() => Promise.resolve(new Response(JSON.stringify({ status: ok, message: ok ? 'ok' : 'nope', data }), { status: ok ? 200 : 400 }))) as typeof fetch

Deno.test('refund: marks payment refunded, adds refund row + notification', async () => {
  const db = { payments: [pay()], notifications: [] as any[] }
  const res = await refundPayment(fakeDb(db), 'sk', 'GB-X', 'declined', reply(true, { id: 77, status: 'pending' }))
  assertEquals(res.ok, true)
  assertEquals(db.payments[0].status, 'refunded')
  const refund = db.payments.find((p: any) => p.type === 'refund') as any
  assertEquals([refund.amount, refund.user_id, refund.status], [46500, 'u1', 'completed'])
  assertEquals(db.notifications.length, 1)
})

Deno.test('refund: if Paystack refuses, payment is NOT marked refunded and the error is kept', async () => {
  const db = { payments: [pay()] }
  const res = await refundPayment(fakeDb(db), 'sk', 'GB-X', 'declined', reply(false))
  assertEquals(res.ok, false)
  assertEquals(db.payments[0].status, 'completed')
  assertEquals((db.payments[0].metadata as any).refund_error, 'nope')
  assertEquals(db.payments.length, 1)
})

Deno.test('refund: already refunded is a no-op (never refunds twice)', async () => {
  let called = false
  const db = { payments: [{ ...pay(), status: 'refunded' }] }
  const res = await refundPayment(fakeDb(db), 'sk', 'GB-X', 'x', (() => { called = true; return Promise.resolve(new Response('{}')) }) as typeof fetch)
  assertEquals(res.ok, true)
  assertEquals(called, false)
})

Deno.test('ensureBooking: created / exists pass through; slot_taken refunds the customer', async () => {
  assertEquals(await ensureBooking(fakeDb({}, () => ({ data: 'created' })), 'sk', 'GB-X'), { state: 'created' })
  assertEquals(await ensureBooking(fakeDb({}, () => ({ data: 'exists' })), 'sk', 'GB-X'), { state: 'exists' })
  const db = { payments: [pay()], notifications: [] as any[] }
  const out = await ensureBooking(fakeDb(db, () => ({ data: 'slot_taken' })), 'sk', 'GB-X', reply(true, { id: 1 }))
  assertEquals(out, { state: 'slot_taken', refunded: true })
  assertEquals(db.payments[0].status, 'refunded')
  assertEquals((await ensureBooking(fakeDb({}, () => ({ data: null, error: { message: 'boom' } })), 'sk', 'GB-X')).state, 'error')
  assertEquals((await ensureBooking(fakeDb({}, () => ({ data: 'not_paid' })), 'sk', 'GB-X')).state, 'error')
})

Deno.test('a refunded payment can never flip back to completed', async () => {
  const db = { payments: [{ ...pay(), status: 'refunded' }] }
  let called = false
  const res = await finalizeTransaction(fakeDb(db), 'GB-X', 'sk', (() => { called = true; return Promise.resolve(new Response('{}')) }) as typeof fetch)
  assertEquals(res.state, 'failed')
  assertEquals(called, false)
  assertEquals(db.payments[0].status, 'refunded')
})
