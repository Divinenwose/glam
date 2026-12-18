import LegalLayout from './LegalLayout'

const sections = [
  {
    title: 'What this policy covers',
    body: [
      'This policy explains what personal information Hairlium Glam collects, why we collect it, who we share it with, and the choices you have. We handle your information in line with the Nigeria Data Protection Act 2023.',
    ],
  },
  {
    title: 'Information we collect',
    list: [
      'Account details: your name, email address, phone number (if you give one), password (stored in protected form, never in plain text) and whether you are a customer or a stylist.',
      'Booking details: the service, date, time, address for home visits, and any notes you write.',
      'Payment details: the amount, status and reference of each payment. Card and bank details are entered on Paystack\'s secure page and are not stored by us.',
      'Stylist information: business name, city, address, bio, services, prices, working hours, portfolio photos, and bank account details used for payouts.',
      'Content you create: messages, reviews, profile photos and anything you send us through the Contact page.',
      'Basic technical data: such as your device and browser type, which our hosting providers record to keep the site working and secure.',
    ],
  },
  {
    title: 'How we use it',
    list: [
      'To create your account, sign you in and keep it secure.',
      'To make, confirm, change, cancel and refund bookings, and to take and pay out money.',
      'To show stylist profiles to customers, and to let customers and stylists message each other about bookings.',
      'To send notices about your account and bookings, and to answer your questions.',
      'To prevent fraud and misuse, and to meet legal duties.',
    ],
    body: ['We do not sell your personal information, and we do not use it for third-party advertising.'],
  },
  {
    title: 'Why we may use it (legal basis)',
    body: [
      'We use your information mainly to carry out the booking service you asked for, to meet our legal duties, and for our legitimate interests in running a safe and reliable platform. Where we need your consent for something, we ask for it, and you can withdraw it at any time.',
    ],
  },
  {
    title: 'Who sees your information',
    list: [
      'Stylists and customers who are part of the same booking. A stylist sees the customer\'s name, the booking details and the address for a home visit. A customer sees the stylist\'s public profile and business address.',
      'Our team members, who can see account, booking and payment information to run the platform and help you. Our admins can also read messages between customers and stylists, only to handle complaints, fraud, safety and legal requests.',
      'Service providers that run the site for us: Supabase (database and sign-in), Vercel (website hosting) and Paystack (payments). They only handle your data to provide their service.',
      'Public: a stylist\'s profile, services, photos and reviews are visible to anyone. Do not put private information in public places such as your bio or reviews.',
      'Authorities, where the law requires us to share information.',
    ],
  },
  {
    title: 'How long we keep it',
    body: [
      'We keep your information while your account is open and for as long as we need it to handle bookings, refunds, disputes and records that the law requires us to keep, such as payment records. After that we delete it or make it anonymous.',
    ],
  },
  {
    title: 'How we protect it',
    body: [
      'Connections to the site are encrypted. Access to data is limited by account type, so customers and stylists can only see what belongs to them. Payments are handled by Paystack. No system is completely secure, so please use a strong password and keep it private.',
    ],
  },
  {
    title: 'Your rights',
    body: ['You can ask us to:'],
    list: [
      'Show you the information we hold about you.',
      'Correct information that is wrong. You can change most details yourself in your profile.',
      'Delete your information or close your account, except where we must keep records by law.',
      'Stop using your information for a particular purpose, or give it to you in a usable form.',
    ],
  },
  {
    title: 'Cookies and storage',
    body: [
      'We use your browser\'s storage to keep you signed in and remember simple settings. We do not use advertising cookies.',
    ],
  },
  {
    title: 'Children',
    body: [
      'The site is not meant for children under 18 to use on their own. A parent or guardian may make a booking for a child. If you think a child has given us information without permission, contact us and we will delete it.',
    ],
  },
  {
    title: 'Changes to this policy',
    body: [
      'We may update this policy. The date at the top shows when it last changed, and we will tell you about important changes on the site or by email.',
    ],
  },
  {
    title: 'Complaints',
    body: [
      'If you are not happy with how we handle your information, please contact us first. You also have the right to complain to the Nigeria Data Protection Commission.',
    ],
  },
]

export default function PrivacyPage() {
  return (
    <LegalLayout
      title="Privacy Policy"
      intro="Your privacy matters to us. This page explains, in plain language, what we collect when you use Hairlium Glam and what we do with it."
      sections={sections}
      other={{ to: '/terms', label: 'Terms of Service' }}
    />
  )
}
