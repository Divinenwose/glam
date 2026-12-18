import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { useLiveQuery } from '../../hooks/useLiveQuery'
import { fetchContactSettings } from '../../lib/stylists'
import { DEFAULT_EMAIL, whatsappUrl } from '../../lib/contact'

export const LAST_UPDATED = '18 December 2026'

/** Shared page for Terms and Privacy: a heading, a short intro, numbered sections and contact details. */
export default function LegalLayout({ title, intro, sections, other }) {
  const { data: contact } = useLiveQuery(fetchContactSettings, [], { realtime: ['platform_settings'], initial: {} })
  const email = contact?.contact_email || DEFAULT_EMAIL
  const wa = contact?.contact_whatsapp
  return (
    <div className="min-h-screen">
      <section className="section gradient-luxury noise relative overflow-hidden border-b border-gold-500/25">
        <div className="container-custom relative">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-3xl mx-auto text-center">
            <h1 className="text-4xl md:text-5xl font-display font-semibold text-white mb-4">{title}</h1>
            <p className="text-neutral-400">Last updated: {LAST_UPDATED}</p>
          </motion.div>
        </div>
      </section>

      <section className="section">
        <div className="container-custom">
          <div className="max-w-3xl mx-auto">
            <p className="text-lg text-neutral-300 leading-relaxed mb-10">{intro}</p>

            <div className="space-y-10">
              {sections.map((s, i) => (
                <article key={s.title}>
                  <h2 className="text-xl md:text-2xl font-display font-semibold text-white mb-3">{i + 1}. {s.title}</h2>
                  {s.body?.map((p) => <p key={p} className="text-neutral-300 leading-relaxed mb-3">{p}</p>)}
                  {s.list && (
                    <ul className="list-disc pl-6 space-y-2 text-neutral-300 leading-relaxed">
                      {s.list.map((item) => <li key={item}>{item}</li>)}
                    </ul>
                  )}
                </article>
              ))}

              <article>
                <h2 className="text-xl md:text-2xl font-display font-semibold text-white mb-3">{sections.length + 1}. Contact us</h2>
                <p className="text-neutral-300 leading-relaxed mb-3">If you have a question about this page, write to us:</p>
                <ul className="list-disc pl-6 space-y-2 text-neutral-300">
                  <li>Email: <a className="text-gold-300 hover:underline" href={`mailto:${email}`}>{email}</a></li>
                  {wa && <li>WhatsApp: <a className="text-gold-300 hover:underline" href={whatsappUrl(wa, 'Hello Hairlium Glam')} target="_blank" rel="noopener noreferrer">{wa}</a></li>}
                  <li>Or use the <Link to="/contact" className="text-gold-300 hover:underline">Contact page</Link>.</li>
                </ul>
              </article>
            </div>

            <p className="mt-12 pt-6 border-t border-neutral-800 text-sm text-neutral-500">
              See also: <Link to={other.to} className="text-gold-300 hover:underline">{other.label}</Link>
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}
