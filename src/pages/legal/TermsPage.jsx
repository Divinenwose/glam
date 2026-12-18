import LegalLayout from './LegalLayout'

const sections = [
  {
    title: 'Who we are and what these terms cover',
    body: [
      'Hairlium Glam ("we", "us") runs a website where customers find and book independent hairstylists. These terms apply to everyone who creates an account or uses the site, whether you are a customer or a stylist.',
      'By creating an account or making a booking you agree to these terms and to our Privacy Policy. If you do not agree, please do not use the site.',
    ],
  },
  {
    title: 'Our role',
    body: [
      'Hairlium Glam is a booking and payment platform. Stylists are independent professionals, not our employees. The hair service itself is provided by the stylist, and we are not responsible for how it is carried out. We do check and approve stylist profiles before they go live, and we can remove a stylist who breaks these terms.',
    ],
  },
  {
    title: 'Your account',
    list: [
      'You must be 18 or older, or have a parent or guardian make the booking for you.',
      'Give correct details, including a working email address, and keep your password private.',
      'You are responsible for everything done through your account. Tell us straight away if you think someone else has used it.',
      'You can have one role per account, either customer or stylist.',
    ],
  },
  {
    title: 'Bookings and payment (customers)',
    list: [
      'You choose a service, date and time, and pay the full amount online through Paystack. The total is the stylist\'s price plus a small platform fee, which is shown before you pay.',
      'A booking starts as "pending" until the stylist confirms it.',
      'Prices are in Nigerian Naira (₦). Payments are handled by Paystack. We never see or store your full card details.',
      'If the time you chose is taken by someone else while you are paying, your payment is refunded automatically.',
      'For a home service, you must give a correct address and be there at the booked time. For a salon visit, please arrive on time.',
    ],
  },
  {
    title: 'Cancellations and refunds',
    list: [
      'If a stylist declines your booking, or a stylist or our team cancels it, you get a full refund.',
      'If you cancel while the booking is still pending, you get a full refund.',
      'If you cancel a confirmed booking more than 24 hours before the appointment, you get a full refund.',
      'If you cancel a confirmed booking less than 24 hours before the appointment, no refund is given.',
      'To change the time, cancel and book a new slot.',
      'Refunds go back to the original payment method. Banks usually take 5 to 10 working days to show the money.',
      'If you have a problem with a service, contact us as soon as you can. We will look at it fairly, but a refund for a completed service is at our discretion.',
    ],
  },
  {
    title: 'Stylists',
    list: [
      'Your profile, services, prices, photos and working hours must be true, and the photos must be your own work or used with permission.',
      'A new stylist profile is reviewed by our team and only goes live once approved. We may suspend or remove a profile at any time, for example for complaints, false information or unsafe behaviour.',
      'You earn the service price you set. The platform fee is added on top at checkout and is kept by Hairlium Glam.',
      'Earnings for completed bookings can be withdrawn to your bank account. Withdrawals are paid by our team, the minimum is ₦1,000, and they can take a few working days. You must add correct bank details.',
      'Confirm or decline bookings promptly and keep your calendar up to date. If you cancel a confirmed booking, the customer is refunded in full.',
      'You are responsible for your own tax, licences and insurance.',
    ],
  },
  {
    title: 'Reviews and messages',
    body: [
      'Only customers with a completed booking can leave a review. Messages between you and a stylist are private to the two of you, but our team may read them when needed to handle a complaint, prevent fraud, keep people safe or meet a legal duty. Reviews and messages must be honest and respectful. Do not post anything unlawful, hateful, threatening or misleading, and do not share other people\'s private information. We may remove content that breaks these rules.',
    ],
  },
  {
    title: 'Things you must not do',
    list: [
      'Use the site to break the law or to cheat or harass anyone.',
      'Take bookings or payments outside Hairlium Glam to avoid the platform fee.',
      'Copy, scrape or interfere with the site, or try to get into accounts or data that are not yours.',
      'Use someone else\'s photos or identity.',
    ],
  },
  {
    title: 'Our responsibility',
    body: [
      'We work to keep the site running and secure, but we cannot promise it will always be available or error-free. To the extent the law allows, we are not responsible for the quality of a stylist\'s work, for missed appointments, or for losses that were not caused by us. Nothing in these terms limits any right you have under Nigerian consumer protection law.',
    ],
  },
  {
    title: 'Closing an account',
    body: [
      'You can stop using the site and ask us to close your account at any time. We can suspend or close an account that breaks these terms. Bookings already paid for are still handled under the refund rules above.',
    ],
  },
  {
    title: 'Changes and governing law',
    body: [
      'We may update these terms from time to time. The date at the top shows when they last changed, and if the change is important we will tell you on the site or by email. By continuing to use the site after a change, you accept the updated terms.',
      'These terms are governed by the laws of the Federal Republic of Nigeria.',
    ],
  },
]

export default function TermsPage() {
  return (
    <LegalLayout
      title="Terms of Service"
      intro="These are the rules for using Hairlium Glam. We have written them in plain language. Please read them before you book or offer services."
      sections={sections}
      other={{ to: '/privacy', label: 'Privacy Policy' }}
    />
  )
}
