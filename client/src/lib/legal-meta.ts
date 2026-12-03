import type { Language } from '@/lib/language'
import type { LegalPage } from '@/lib/seo'

/** Legal page titles and meta descriptions, apart from the long texts in `legal.ts` so the shared bundle (head, footer links) stays small. */
export const LEGAL_META: Record<LegalPage, { title: Record<Language, string>; description: Record<Language, string> }> = {
  privacy: {
    title: { en: 'Privacy Policy', bn: 'প্রাইভেসি পলিসি' },
    description: {
      en: 'What data ShieldComment BD collects from your account, Facebook and Instagram Pages and payments, why, how long we keep it and how to delete it.',
      bn: 'ShieldComment BD আপনার অ্যাকাউন্ট, ফেসবুক ও ইনস্টাগ্রাম পেজ এবং পেমেন্ট থেকে কী ডেটা নেয়, কেন, কতদিন রাখে এবং কীভাবে মুছবেন।',
    },
  },
  terms: {
    title: { en: 'Terms of Service', bn: 'সেবার শর্তাবলি' },
    description: {
      en: 'The terms for using ShieldComment BD: your account, connecting Facebook and Instagram Pages, plans and payments in Taka, acceptable use and liability.',
      bn: 'ShieldComment BD ব্যবহারের শর্ত: আপনার অ্যাকাউন্ট, ফেসবুক ও ইনস্টাগ্রাম পেজ যুক্ত করা, টাকায় প্ল্যান ও পেমেন্ট, গ্রহণযোগ্য ব্যবহার ও দায়।',
    },
  },
  refund: {
    title: { en: 'Refund Policy', bn: 'রিফান্ড পলিসি' },
    description: {
      en: 'When and how ShieldComment BD refunds payments made in Taka through SSLCommerz (card, bKash, Nagad), and how to ask for one.',
      bn: 'SSLCommerz-এর মাধ্যমে টাকায় করা পেমেন্ট (কার্ড, বিকাশ, নগদ) ShieldComment BD কখন ও কীভাবে ফেরত দেয় এবং কীভাবে চাইবেন।',
    },
  },
}
