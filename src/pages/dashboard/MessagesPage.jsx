import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Search, Send, ChevronLeft, MessageSquare } from 'lucide-react'
import toast from 'react-hot-toast'
import { Avatar, Card, Button, EmptyState, LoadingSpinner } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { supabase } from '../../lib/supabase'
import { useLiveQuery } from '../../hooks/useLiveQuery'

async function loadConversations(me) {
  const { data: convs, error } = await supabase
    .from('conversations')
    .select('id, participant1_id, participant2_id, last_message_at')
    .or(`participant1_id.eq.${me},participant2_id.eq.${me}`)
    .order('last_message_at', { ascending: false })
  if (error) throw error
  if (!convs?.length) return []

  const otherIds = convs.map((c) => (c.participant1_id === me ? c.participant2_id : c.participant1_id))
  const [people, msgs] = await Promise.all([
    supabase.from('public_profiles').select('id, full_name, avatar_url, role').in('id', otherIds),
    supabase.from('messages').select('id, conversation_id, sender_id, content, is_read, created_at')
      .in('conversation_id', convs.map((c) => c.id)).order('created_at', { ascending: false }).limit(500),
  ])
  if (people.error) throw people.error
  if (msgs.error) throw msgs.error
  const byPerson = Object.fromEntries((people.data || []).map((p) => [p.id, p]))
  const last = {}
  const unread = {}
  for (const m of msgs.data || []) {
    if (!last[m.conversation_id]) last[m.conversation_id] = m
    if (m.sender_id !== me && !m.is_read) unread[m.conversation_id] = (unread[m.conversation_id] || 0) + 1
  }
  return convs.map((c) => {
    const otherId = c.participant1_id === me ? c.participant2_id : c.participant1_id
    return {
      id: c.id,
      with: { id: otherId, name: byPerson[otherId]?.full_name || 'Member', avatar_url: byPerson[otherId]?.avatar_url || null },
      last_message: last[c.id]?.content || '',
      last_message_at: last[c.id]?.created_at || c.last_message_at,
      unread: unread[c.id] || 0,
    }
  })
}

function shortTime(iso) {
  const d = new Date(iso)
  const now = new Date()
  return d.toDateString() === now.toDateString()
    ? d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
    : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export default function MessagesPage() {
  const { user } = useAuth()
  const me = user?.id
  const [params, setParams] = useSearchParams()
  const activeId = params.get('c')
  const [search, setSearch] = useState('')
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const bottomRef = useRef(null)

  const { data: convData, loading, error, refetch: refetchConvs } = useLiveQuery(() => loadConversations(me), [me], {
    enabled: !!me,
    realtime: ['conversations', 'messages'],
  })
  const conversations = convData || []
  const active = conversations.find((c) => c.id === activeId) || null

  const { data: msgData, loading: msgLoading, refetch: refetchMsgs } = useLiveQuery(
    async () => {
      const { data, error: err } = await supabase.from('messages').select('id, sender_id, content, created_at').eq('conversation_id', activeId).order('created_at', { ascending: true }).limit(500)
      if (err) throw err
      return data || []
    },
    [activeId],
    { enabled: !!activeId && !!me, realtime: activeId ? [{ table: 'messages', filter: `conversation_id=eq.${activeId}` }] : [] },
  )
  const messages = msgLoading ? [] : (msgData || [])

  // Opening a chat marks what they sent as read
  const unreadHere = active?.unread || 0
  useEffect(() => {
    if (!activeId || !unreadHere) return
    supabase.rpc('mark_conversation_read', { p_conversation: activeId }).then(() => refetchConvs())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, unreadHere])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages.length, activeId])

  const filtered = useMemo(
    () => conversations.filter((c) => c.with.name.toLowerCase().includes(search.trim().toLowerCase())),
    [conversations, search],
  )

  const open = (id) => setParams({ c: id }, { replace: false })
  const back = () => setParams({}, { replace: false })

  const send = async () => {
    const text = input.trim()
    if (!text || !activeId || sending) return
    setSending(true)
    const { error: err } = await supabase.from('messages').insert({ conversation_id: activeId, sender_id: me, content: text })
    setSending(false)
    if (err) return toast.error('Message not sent. Please try again.')
    setInput('')
    refetchMsgs()
    refetchConvs()
  }

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="lg:hidden">
        <h1 className="text-2xl font-display font-bold text-white mb-2">Messages</h1>
      </motion.div>

      <div className="bg-neutral-900 rounded-2xl shadow-soft overflow-hidden">
        <div className="grid lg:grid-cols-3 h-[70vh]">
          {/* Conversation list */}
          <div className={`lg:col-span-1 border-r border-neutral-700 flex flex-col min-h-0 ${activeId ? 'hidden lg:flex' : 'flex'}`}>
            <div className="p-4 border-b border-neutral-700">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
                <input type="text" placeholder="Search conversations..." value={search} onChange={(e) => setSearch(e.target.value)} className="input pl-10" />
              </div>
            </div>
            <div className="overflow-y-auto flex-1">
              {loading ? (
                <div className="py-12 flex justify-center"><LoadingSpinner /></div>
              ) : error ? (
                <p className="p-6 text-sm text-red-300">Couldn't load your messages. Please refresh.</p>
              ) : filtered.length === 0 ? (
                <div className="p-6 text-center text-sm text-neutral-400">
                  <MessageSquare className="w-8 h-8 mx-auto mb-3 text-neutral-500" />
                  {conversations.length === 0
                    ? <>No conversations yet. Open a stylist's profile or booking and tap <span className="text-white">Message</span> to start one.</>
                    : 'No conversations match your search.'}
                </div>
              ) : (
                filtered.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => open(c.id)}
                    className={`w-full p-4 flex items-center gap-3 text-left hover:bg-neutral-800 transition-colors ${activeId === c.id ? 'bg-burgundy-900/20' : ''}`}
                  >
                    <Avatar src={c.with.avatar_url} alt={c.with.name} size="md" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <p className="font-medium text-white truncate">{c.with.name}</p>
                        <span className="text-xs text-neutral-400 ml-2 shrink-0">{c.last_message ? shortTime(c.last_message_at) : ''}</span>
                      </div>
                      <p className="text-sm text-neutral-400 truncate">{c.last_message || 'No messages yet'}</p>
                    </div>
                    {c.unread > 0 && (
                      <span className="w-5 h-5 bg-burgundy-600 text-white text-xs rounded-full flex items-center justify-center shrink-0">{c.unread}</span>
                    )}
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Thread */}
          <div className={`lg:col-span-2 flex flex-col min-h-0 ${activeId ? 'flex' : 'hidden lg:flex'}`}>
            {active ? (
              <>
                <div className="p-4 border-b border-neutral-700 flex items-center gap-3">
                  <button onClick={back} className="lg:hidden p-1 text-neutral-300" aria-label="Back to conversations"><ChevronLeft className="w-5 h-5" /></button>
                  <Avatar src={active.with.avatar_url} alt={active.with.name} size="md" />
                  <p className="font-medium text-white">{active.with.name}</p>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  {messages.length === 0 && !msgLoading && <p className="text-center text-sm text-neutral-500 pt-8">Say hello 👋</p>}
                  {messages.map((m) => {
                    const mine = m.sender_id === me
                    return (
                      <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[80%] rounded-2xl px-4 py-2 ${mine ? 'bg-burgundy-600 text-white rounded-br-sm' : 'bg-neutral-800 text-neutral-100 rounded-bl-sm'}`}>
                          <p className="whitespace-pre-wrap break-words">{m.content}</p>
                          <p className={`text-xs mt-1 ${mine ? 'text-burgundy-200' : 'text-neutral-400'}`}>
                            {new Date(m.created_at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
                          </p>
                        </div>
                      </div>
                    )
                  })}
                  <div ref={bottomRef} />
                </div>

                <div className="p-4 border-t border-neutral-700">
                  <div className="flex items-center gap-3">
                    <input
                      type="text"
                      value={input}
                      maxLength={2000}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), send())}
                      placeholder="Type a message..."
                      className="input flex-1"
                    />
                    <Button onClick={send} disabled={!input.trim()} loading={sending} aria-label="Send message"><Send className="w-5 h-5" /></Button>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center">
                <EmptyState icon={MessageSquare} title="Select a conversation" description="Choose a chat from the list to read and reply." />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
