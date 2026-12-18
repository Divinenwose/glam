import { useMemo, useState } from 'react'
import { ArrowLeft, MessageSquare, Search, Eye } from 'lucide-react'
import { Card, Badge, Avatar, EmptyState } from '../../../components/ui'
import { supabase } from '../../../lib/supabase'
import { useLiveQuery } from '../../../hooks/useLiveQuery'
import { PageHeader, LoadingBlock, ErrorBlock } from './adminShared'

const when = (iso) => new Date(iso).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

async function loadConversations() {
  const { data: convs, error } = await supabase
    .from('conversations')
    .select('id, participant1_id, participant2_id, last_message_at')
    .order('last_message_at', { ascending: false })
    .limit(300)
  if (error) throw error
  if (!convs?.length) return []
  const ids = [...new Set(convs.flatMap((c) => [c.participant1_id, c.participant2_id]))]
  const [people, msgs] = await Promise.all([
    supabase.from('profiles').select('id, full_name, avatar_url, role').in('id', ids),
    supabase.from('messages').select('conversation_id, content, created_at').in('conversation_id', convs.map((c) => c.id)).order('created_at', { ascending: false }).limit(1500),
  ])
  if (people.error) throw people.error
  if (msgs.error) throw msgs.error
  const who = Object.fromEntries((people.data || []).map((p) => [p.id, p]))
  const last = {}
  for (const m of msgs.data || []) if (!last[m.conversation_id]) last[m.conversation_id] = m
  return convs.map((c) => ({ ...c, a: who[c.participant1_id], b: who[c.participant2_id], last: last[c.id] }))
}

async function loadThread(id) {
  const { data, error } = await supabase
    .from('messages')
    .select('id, sender_id, content, created_at')
    .eq('conversation_id', id)
    .order('created_at', { ascending: true })
    .limit(1000)
  if (error) throw error
  return data || []
}

const name = (p) => p?.full_name || 'Unknown user'
const roleLabel = (p) => (p?.role === 'stylist' ? 'Stylist' : p?.role === 'admin' ? 'Admin' : 'Customer')

export default function AdminConversationsPage() {
  const { data, loading, error, refetch } = useLiveQuery(loadConversations, [], { realtime: ['messages', 'conversations'], initial: null })
  const [activeId, setActiveId] = useState(null)
  const [query, setQuery] = useState('')

  const list = data || []
  const active = list.find((c) => c.id === activeId) || null
  const { data: thread, loading: threadLoading } = useLiveQuery(
    () => loadThread(activeId),
    [activeId],
    { enabled: !!activeId, realtime: [{ table: 'messages', filter: `conversation_id=eq.${activeId}` }], initial: [] },
  )

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return list
    return list.filter((c) => `${name(c.a)} ${name(c.b)} ${c.last?.content || ''}`.toLowerCase().includes(q))
  }, [list, query])

  if (loading && !data) return <LoadingBlock />
  if (error && !data) return <ErrorBlock error={error} onRetry={refetch} />

  return (
    <div className="space-y-6">
      <PageHeader title="Conversations" subtitle="Messages between customers and stylists. Read only." />

      <Card className="p-4 flex items-start gap-3 text-sm text-neutral-300">
        <Eye className="w-5 h-5 text-gold-400 shrink-0 mt-0.5" />
        <p>These chats are private to the two people in them. Only admins can open this page, and you can read but not send or change anything. Use it to handle complaints, fraud and safety.</p>
      </Card>

      {list.length === 0 ? (
        <Card><EmptyState icon={MessageSquare} title="No conversations yet" description="When a customer and a stylist start chatting, the conversation appears here." /></Card>
      ) : (
        <div className="grid lg:grid-cols-[340px_1fr] gap-4 items-start">
          {/* list */}
          <Card className={`p-0 overflow-hidden ${active ? 'hidden lg:block' : ''}`}>
            <div className="p-3 border-b border-neutral-800 relative">
              <Search className="w-4 h-4 text-neutral-500 absolute left-6 top-1/2 -translate-y-1/2" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name or message" className="input pl-9" />
            </div>
            <ul className="max-h-[65vh] overflow-y-auto divide-y divide-neutral-800">
              {shown.length === 0 && <li className="p-4 text-sm text-neutral-500">No conversation matches.</li>}
              {shown.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => setActiveId(c.id)}
                    className={`w-full text-left p-4 transition-colors hover:bg-white/5 ${c.id === activeId ? 'bg-white/5' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium text-white text-sm truncate">{name(c.a)} <span className="text-neutral-500">&amp;</span> {name(c.b)}</p>
                      <span className="text-[11px] text-neutral-500 shrink-0">{c.last ? when(c.last.created_at) : ''}</span>
                    </div>
                    <p className="text-xs text-neutral-400 mt-1 truncate">{c.last?.content || 'No messages yet'}</p>
                  </button>
                </li>
              ))}
            </ul>
          </Card>

          {/* thread */}
          <Card className={`p-0 overflow-hidden ${active ? '' : 'hidden lg:block'}`}>
            {!active ? (
              <div className="p-10 text-center text-neutral-500 text-sm">Choose a conversation to read it.</div>
            ) : (
              <>
                <div className="p-4 border-b border-neutral-800 flex items-center gap-3">
                  <button type="button" onClick={() => setActiveId(null)} className="lg:hidden p-1.5 rounded-lg border border-neutral-700 text-neutral-300" aria-label="Back to the list">
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  {[active.a, active.b].map((p, i) => (
                    <div key={i} className="flex items-center gap-2 min-w-0">
                      <Avatar size="sm" src={p?.avatar_url} alt={name(p)} />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white truncate">{name(p)}</p>
                        <Badge variant={p?.role === 'stylist' ? 'primary' : 'secondary'}>{roleLabel(p)}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="p-4 space-y-3 max-h-[60vh] min-h-[240px] overflow-y-auto">
                  {threadLoading && thread.length === 0 && <p className="text-sm text-neutral-500">Loading messages…</p>}
                  {!threadLoading && thread.length === 0 && <p className="text-sm text-neutral-500">No messages in this conversation.</p>}
                  {thread.map((m) => {
                    const mine = m.sender_id === active.participant2_id
                    const sender = m.sender_id === active.participant1_id ? active.a : active.b
                    return (
                      <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 ${mine ? 'bg-burgundy-700/60 rounded-br-sm' : 'bg-neutral-800 rounded-bl-sm'}`}>
                          <p className="text-[11px] text-gold-300 mb-0.5">{name(sender)} · {roleLabel(sender)}</p>
                          <p className="text-sm text-neutral-100 whitespace-pre-wrap break-words">{m.content}</p>
                          <p className="text-[11px] text-neutral-500 mt-1 text-right">{when(m.created_at)}</p>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </>
            )}
          </Card>
        </div>
      )}
    </div>
  )
}
