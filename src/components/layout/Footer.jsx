import { Link } from 'react-router-dom'
import { Mail, Phone, MapPin } from 'lucide-react'
import Logo from '../ui/Logo'
import WhatsAppIcon from '../ui/WhatsAppIcon'
import { DEFAULT_EMAIL, whatsappUrl } from '../../lib/contact'
import { useLiveQuery } from '../../hooks/useLiveQuery'
import { fetchContactSettings } from '../../lib/stylists'

// Only pages that exist. (Privacy / Terms pages need the client's legal text before they can be added.)
const footerLinks = {
  company: [
    { name: 'About Us', href: '/about' },
    { name: 'Contact Us', href: '/contact' },
  ],
  support: [
    { name: 'FAQ', href: '/faq' },
    { name: 'Contact Us', href: '/contact' },
  ],
  community: [
    { name: 'Find Stylists', href: '/stylists' },
    { name: 'Become a Stylist', href: '/become-stylist' },
  ],
}

export default function Footer() {
  // Contact details come from the admin's settings; empty ones are hidden
  const { data: contact } = useLiveQuery(fetchContactSettings, [], { realtime: ['platform_settings'], initial: {} })
  const email = contact?.contact_email || DEFAULT_EMAIL
  const waLink = whatsappUrl(contact?.contact_whatsapp, 'Hello Hairlium Glam, I would like to make an enquiry.')
  const iconBtn = 'inline-flex h-11 w-11 items-center justify-center rounded-full border border-gold-500/30 bg-white/5 text-gold-300 transition-all duration-300 hover:-translate-y-0.5 hover:border-gold-400 hover:bg-gold-500/15 hover:text-gold-200'
  return (
    <footer className="relative overflow-hidden border-t border-gold-500/25 text-neutral-300 bg-[#0A0508]">
      <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
        <div className="absolute -top-32 left-1/4 w-[520px] h-[520px] rounded-full bg-burgundy-700/25 blur-3xl animate-drift" />
        <div className="absolute -bottom-40 right-0 w-[420px] h-[420px] rounded-full bg-gold-500/10 blur-3xl animate-drift-slow" />
      </div>
      <div className="container-custom relative py-14 lg:py-20">
        {/* Main Footer Content */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-8">
          {/* Brand Column */}
          <div className="col-span-2 lg:col-span-2">
            <Link to="/" className="inline-flex mb-4" aria-label="Hairlium Glam home">
              <Logo size="md" />
            </Link>
            <p className="text-neutral-400 mb-6 max-w-xs">
              Connecting beauty professionals with clients seeking exceptional hairstyling services.
            </p>
            <div className="space-y-2">
              <a href={`mailto:${email}`} className="flex items-center gap-2 text-sm text-neutral-400 hover:text-gold-300">
                <Mail className="w-4 h-4" />
                {email}
              </a>
              {contact?.contact_phone && (
                <a href={`tel:${contact.contact_phone.replace(/\s/g, '')}`} className="flex items-center gap-2 text-sm text-neutral-400 hover:text-gold-300">
                  <Phone className="w-4 h-4" />
                  {contact.contact_phone}
                </a>
              )}
              {contact?.contact_address && (
                <div className="flex items-center gap-2 text-sm text-neutral-400">
                  <MapPin className="w-4 h-4" />
                  {contact.contact_address}
                </div>
              )}
            </div>
            <div className="flex items-center gap-3 mt-6">
              {waLink && (
                <a href={waLink} target="_blank" rel="noopener noreferrer" aria-label="Chat with us on WhatsApp" title="WhatsApp" className={iconBtn}>
                  <WhatsAppIcon className="w-5 h-5" />
                </a>
              )}
              <a href={`mailto:${email}`} aria-label="Email us" title="Email" className={iconBtn}>
                <Mail className="w-5 h-5" />
              </a>
            </div>
          </div>

          {/* Company Links */}
          <div>
            <h3 className="font-display text-lg text-gold-300 mb-5">Company</h3>
            <ul className="space-y-2">
              {footerLinks.company.map((link) => (
                <li key={link.name}>
                  <Link
                    to={link.href}
                    className="text-sm text-neutral-400 hover:text-gold-300 hover:translate-x-1 inline-block transition-all duration-300"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Support Links */}
          <div>
            <h3 className="font-display text-lg text-gold-300 mb-5">Support</h3>
            <ul className="space-y-2">
              {footerLinks.support.map((link) => (
                <li key={link.name}>
                  <Link
                    to={link.href}
                    className="text-sm text-neutral-400 hover:text-gold-300 hover:translate-x-1 inline-block transition-all duration-300"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Community Links */}
          <div>
            <h3 className="font-display text-lg text-gold-300 mb-5">Community</h3>
            <ul className="space-y-2">
              {footerLinks.community.map((link) => (
                <li key={link.name}>
                  <Link
                    to={link.href}
                    className="text-sm text-neutral-400 hover:text-gold-300 hover:translate-x-1 inline-block transition-all duration-300"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-12 pt-8 border-t border-gold-500/15">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <p className="text-sm text-neutral-400">
              &copy; {new Date().getFullYear()} Hairlium Glam. All rights reserved.
            </p>
          </div>
        </div>
      </div>
    </footer>
  )
}

