import type { Language } from '@/lib/language'
import { LEGAL_META } from '@/lib/legal-meta'

export const SITE_NAME = 'ShieldComment BD'

/** Per-language landing copy for `head()` (docs/design/client.md §4). Crawlers don't run JS, so it's SSR'd. */
const LANDING_META: Record<Language, { title: string; description: string; locale: string; imageAlt: string }> = {
  en: {
    title: 'ShieldComment BD | AI Facebook & Instagram Comment Blocker',
    description:
      'Auto-hide spam, bKash scams & competitor comments on Facebook & Instagram ads in Bangladesh. Supports Bangla, Banglish & English. Pay via bKash, Nagad & Visa.',
    locale: 'en_US',
    imageAlt: 'ShieldComment BD: AI comment moderation for Facebook & Instagram ads',
  },
  bn: {
    title: 'ShieldComment BD | এআই ফেসবুক ও ইনস্টাগ্রাম কমেন্ট ব্লকার',
    description:
      'বাংলাদেশে ফেসবুক ও ইনস্টাগ্রাম অ্যাডের স্প্যাম, বিকাশ স্ক্যাম ও প্রতিযোগীর কমেন্ট অটো-হাইড করুন। বাংলা, বাংলিশ ও ইংরেজি সাপোর্ট। বিকাশ, নগদ ও ভিসায় পেমেন্ট।',
    locale: 'bn_BD',
    imageAlt: 'ShieldComment BD: ফেসবুক ও ইনস্টাগ্রাম অ্যাডের জন্য এআই কমেন্ট মডারেশন',
  },
}

/** Indexable public pages, each with a fixed English and Bangla URL (hreflang pairs, `sitemap.xml`). */
export const PUBLIC_PAGES = {
  landing: { en: '/', bn: '/bn' },
  privacy: { en: '/privacy', bn: '/bn/privacy' },
  terms: { en: '/terms', bn: '/bn/terms' },
  refund: { en: '/refund-policy', bn: '/bn/refund-policy' },
} as const
export type PublicPage = keyof typeof PUBLIC_PAGES
export type LegalPage = Exclude<PublicPage, 'landing'>

const LANDING_PATH = PUBLIC_PAGES.landing

/** `/` or `/bn`: the marketing landing, which skips the app-wide page chrome that costs LCP (OverlayScrollbars, FB SDK). */
export const isLandingPath = (pathname: string): boolean => pathname === LANDING_PATH.en || pathname === LANDING_PATH.bn

/** canonical + hreflang en / bn / x-default (English) for a public page. */
function alternateLinks(page: PublicPage, language: Language, origin: string) {
  const paths = PUBLIC_PAGES[page]
  return [
    { rel: 'canonical', href: `${origin}${paths[language]}` },
    { rel: 'alternate', hrefLang: 'en', href: `${origin}${paths.en}` },
    { rel: 'alternate', hrefLang: 'bn', href: `${origin}${paths.bn}` },
    { rel: 'alternate', hrefLang: 'x-default', href: `${origin}${paths.en}` },
  ]
}

/** Link-preview image (1200×630, `client/public/og-image.png`). */
export const OG_IMAGE = { path: '/og-image.png', width: 1200, height: 630 } as const

/** The 10 landing FAQ items, objections first: rendered by the FAQ section and sent as `FAQPage` JSON-LD (same text). */
export type FaqGroup = 'connect' | 'product' | 'billing'

export const LANDING_FAQ: readonly { group: FaqGroup; q: Record<Language, string>; a: Record<Language, string> }[] = [
  {
    group: 'connect',
    q: { en: 'Do you need my Facebook password?', bn: 'আপনাদের কি আমার ফেসবুক পাসওয়ার্ড লাগবে?' },
    a: {
      en: 'No. You connect through the official Meta login and choose which Pages to share. You can disconnect any time.',
      bn: 'না। অফিসিয়াল মেটা লগইনের মাধ্যমে যুক্ত করেন এবং কোন পেজ শেয়ার করবেন তা নিজেই বেছে নেন। যেকোনো সময় বিচ্ছিন্ন করতে পারেন।',
    },
  },
  {
    group: 'product',
    q: { en: 'Does it understand Bangla and Banglish?', bn: 'এটি কি বাংলা ও বাংলিশ বোঝে?' },
    a: {
      en: 'Yes. The AI reads Bangla script, Banglish (Bangla in English letters), English and mixes of them, including local scam patterns.',
      bn: 'হ্যাঁ। এআই বাংলা লিপি, বাংলিশ (ইংরেজি অক্ষরে বাংলা), ইংরেজি এবং এগুলোর মিশ্রণ পড়ে, স্থানীয় স্ক্যামের ধরনসহ।',
    },
  },
  {
    group: 'billing',
    q: { en: 'Can I try it before paying?', bn: 'পেমেন্টের আগে কি চেষ্টা করে দেখতে পারি?' },
    a: {
      en: 'When a free trial is running, its plan card says so. Create an account and start the trial from the Plans page, no payment needed.',
      bn: 'ফ্রি ট্রায়াল চালু থাকলে সেই প্ল্যানের কার্ডে লেখা থাকে। অ্যাকাউন্ট খুলে প্ল্যান পেজ থেকে ট্রায়াল শুরু করুন, কোনো পেমেন্ট লাগবে না।',
    },
  },
  {
    group: 'billing',
    q: { en: 'Will I be charged when the trial ends?', bn: 'ট্রায়াল শেষ হলে কি টাকা কাটবে?' },
    a: {
      en: 'No. The trial needs no card or bKash details, so nothing is charged. When it ends, moderation pauses until you choose a plan.',
      bn: 'না। ট্রায়ালে কার্ড বা বিকাশের তথ্য লাগে না, তাই কোনো টাকা কাটে না। ট্রায়াল শেষ হলে প্ল্যান বেছে না নেওয়া পর্যন্ত মডারেশন বন্ধ থাকে।',
    },
  },
  {
    group: 'billing',
    q: { en: 'How do I pay?', bn: 'কীভাবে পেমেন্ট করব?' },
    a: {
      en: 'Pay in Taka with bKash, Nagad, Visa or Mastercard through SSLCommerz’s secure checkout. You get an invoice for every payment.',
      bn: 'SSLCommerz-এর নিরাপদ চেকআউটে বিকাশ, নগদ, ভিসা বা মাস্টারকার্ডে টাকায় পেমেন্ট করুন। প্রতিটি পেমেন্টের ইনভয়েস পাবেন।',
    },
  },
  {
    group: 'product',
    q: { en: 'What happens to a hidden comment?', bn: 'লুকানো কমেন্টের কী হয়?' },
    a: {
      en: 'Meta hides it from everyone except the person who wrote it and their friends. Nothing is deleted unless you choose that, and you can unhide it from your dashboard.',
      bn: 'মেটা এটি লেখক ও তার বন্ধুদের ছাড়া সবার কাছ থেকে লুকিয়ে রাখে। আপনি না চাইলে কিছু মোছা হয় না, আর ড্যাশবোর্ড থেকে আবার দেখাতে পারেন।',
    },
  },
  {
    group: 'billing',
    q: { en: 'Do I pay monthly or yearly?', bn: 'মাসিক না বার্ষিক পেমেন্ট?' },
    a: {
      en: 'Either. You pay for a month or a year at a time, and yearly costs less per month. You renew from Billing before the term ends.',
      bn: 'দুটোই পারেন। এক মাস বা এক বছরের জন্য একবারে পেমেন্ট করেন, বার্ষিক প্ল্যানে প্রতি মাসের খরচ কম। মেয়াদ শেষের আগে বিলিং থেকে রিনিউ করেন।',
    },
  },
  {
    group: 'connect',
    q: { en: 'Can I protect comments on my personal Facebook profile?', bn: 'আমার ব্যক্তিগত ফেসবুক প্রোফাইলের কমেন্ট কি সুরক্ষিত রাখা যাবে?' },
    a: {
      en: 'No. Meta does not let any outside app read or hide comments on personal profile posts. Tools that do it by logging in as you break Meta’s rules and can get your account restricted. The good news: Facebook ads always run from a Page, so your ad comments live on that Page and ShieldComment protects them. No Page yet? You can create one for free in a few minutes from your profile menu. For your personal posts, use Facebook’s own settings: filter comments by keyword, restrict people, or limit who can comment.',
      bn: 'না। মেটা কোনো বাইরের অ্যাপকে ব্যক্তিগত প্রোফাইলের পোস্টের কমেন্ট পড়তে বা লুকাতে দেয় না। যেসব টুল আপনার হয়ে লগইন করে এটা করে, সেগুলো মেটার নিয়ম ভাঙে এবং এতে আপনার অ্যাকাউন্ট সীমিত হয়ে যেতে পারে। সুখবর হলো, ফেসবুক বিজ্ঞাপন সবসময় একটি পেজ থেকে চলে, তাই আপনার বিজ্ঞাপনের কমেন্ট সেই পেজেই থাকে এবং ShieldComment সেগুলো সুরক্ষিত রাখে। এখনো পেজ নেই? প্রোফাইল মেনু থেকে কয়েক মিনিটেই বিনামূল্যে একটি পেজ খুলতে পারেন। ব্যক্তিগত পোস্টের জন্য ফেসবুকের নিজস্ব সেটিংস ব্যবহার করুন: কিওয়ার্ড দিয়ে কমেন্ট ফিল্টার করুন, কাউকে রেস্ট্রিক্ট করুন, বা কে কমেন্ট করতে পারবে তা সীমিত করুন।',
    },
  },
  {
    group: 'connect',
    q: { en: 'My profile is in Professional mode. Can I connect it?', bn: 'আমার প্রোফাইল প্রফেশনাল মোডে আছে। এটি কি যুক্ত করা যাবে?' },
    a: {
      en: 'Not yet. Professional mode adds creator tools to your profile, but it is still a profile, not a Page, and Meta only lets apps like ours manage Pages. If you run ads, connect the Page your ads run from. If you also want your own posts protected, create a Page for your brand or shop and post there.',
      bn: 'এখনো না। প্রফেশনাল মোড আপনার প্রোফাইলে ক্রিয়েটর টুল যোগ করে, কিন্তু সেটি প্রোফাইলই থাকে, পেজ হয় না। আর মেটা আমাদের মতো অ্যাপকে শুধু পেজ পরিচালনা করতে দেয়। বিজ্ঞাপন দিলে যে পেজ থেকে বিজ্ঞাপন চলে সেটি যুক্ত করুন। নিজের পোস্টও সুরক্ষিত রাখতে চাইলে আপনার ব্র্যান্ড বা দোকানের জন্য একটি পেজ খুলে সেখানে পোস্ট করুন।',
    },
  },
  {
    group: 'connect',
    q: { en: 'Which Instagram accounts can I connect?', bn: 'কোন ইনস্টাগ্রাম অ্যাকাউন্ট যুক্ত করা যাবে?' },
    a: {
      en: 'Instagram Business and Creator accounts. Personal Instagram accounts cannot be connected, because Meta does not let apps manage their comments. Switching is free: in the Instagram app, open Settings, then Account type and tools, and switch to a professional account. For now, the Instagram account must also be linked to a Facebook Page you manage. It appears automatically when you connect that Page.',
      bn: 'ইনস্টাগ্রাম বিজনেস ও ক্রিয়েটর অ্যাকাউন্ট। ব্যক্তিগত ইনস্টাগ্রাম অ্যাকাউন্ট যুক্ত করা যায় না, কারণ মেটা অ্যাপগুলোকে এর কমেন্ট পরিচালনা করতে দেয় না। বদলানো বিনামূল্যে: ইনস্টাগ্রাম অ্যাপে সেটিংস খুলে "অ্যাকাউন্ট টাইপ ও টুলস"-এ গিয়ে প্রফেশনাল অ্যাকাউন্টে বদলে নিন। আপাতত ইনস্টাগ্রাম অ্যাকাউন্টটি আপনার পরিচালিত একটি ফেসবুক পেজের সাথে লিংক থাকতে হবে। সেই পেজ যুক্ত করলে এটি নিজে থেকেই দেখা যাবে।',
    },
  },
]

/**
 * title, description, Open Graph + Twitter card, canonical, hreflang alternates and JSON-LD
 * (`SoftwareApplication` + `Organization` + `FAQPage`) for `/` and `/bn`. `lowestPriceBdt` = the cheapest live monthly price;
 * `null` (plans fetch failed or no plans) leaves `offers` out.
 */
export function landingHead(language: Language, origin: string, lowestPriceBdt: number | null = null) {
  const meta = LANDING_META[language]
  const url = `${origin}${LANDING_PATH[language]}`
  const image = `${origin}${OG_IMAGE.path}`
  const app = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: SITE_NAME,
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web',
    description: meta.description,
    url,
    image,
    inLanguage: language,
    ...(lowestPriceBdt === null
      ? {}
      : {
          offers: {
            '@type': 'Offer',
            price: lowestPriceBdt,
            priceCurrency: 'BDT',
            url: `${url}#pricing`,
            priceSpecification: { '@type': 'UnitPriceSpecification', price: lowestPriceBdt, priceCurrency: 'BDT', unitCode: 'MON' },
          },
        }),
  }
  // No `logo` until the brand favicon/logo replaces the template favicon (audit B3, pending the user's OK).
  const organization = { '@context': 'https://schema.org', '@type': 'Organization', name: SITE_NAME, url: `${origin}/` }
  const faq = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    inLanguage: language,
    mainEntity: LANDING_FAQ.map((item) => ({
      '@type': 'Question',
      name: item.q[language],
      acceptedAnswer: { '@type': 'Answer', text: item.a[language] },
    })),
  }
  return {
    meta: [
      { title: meta.title },
      { name: 'description', content: meta.description },
      { property: 'og:type', content: 'website' },
      { property: 'og:site_name', content: SITE_NAME },
      { property: 'og:title', content: meta.title },
      { property: 'og:description', content: meta.description },
      { property: 'og:url', content: url },
      { property: 'og:locale', content: meta.locale },
      { property: 'og:locale:alternate', content: LANDING_META[language === 'en' ? 'bn' : 'en'].locale },
      { property: 'og:image', content: image },
      { property: 'og:image:type', content: 'image/png' },
      { property: 'og:image:width', content: String(OG_IMAGE.width) },
      { property: 'og:image:height', content: String(OG_IMAGE.height) },
      { property: 'og:image:alt', content: meta.imageAlt },
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:title', content: meta.title },
      { name: 'twitter:description', content: meta.description },
      { name: 'twitter:image', content: image },
      { name: 'twitter:image:alt', content: meta.imageAlt },
      // TanStack renders these as <script type="application/ld+json"> with the JSON HTML-escaped.
      { 'script:ld+json': app },
      { 'script:ld+json': organization },
      { 'script:ld+json': faq },
    ],
    links: alternateLinks('landing', language, origin),
  }
}

/** Legal pages (M9-T7): indexable (no `noindex`), title + description + canonical + hreflang. */
export function legalHead(page: LegalPage, language: Language, origin: string) {
  const doc = LEGAL_META[page]
  const fullTitle = `${doc.title[language]} | ${SITE_NAME}`
  const description = doc.description[language]
  return {
    meta: [
      { title: fullTitle },
      { name: 'description', content: description },
      { property: 'og:type', content: 'website' },
      { property: 'og:site_name', content: SITE_NAME },
      { property: 'og:title', content: fullTitle },
      { property: 'og:url', content: `${origin}${PUBLIC_PAGES[page][language]}` },
    ],
    links: alternateLinks(page, language, origin),
  }
}

/** Every app route serves `noindex`; crawlers skip them (and the API). Only `PUBLIC_PAGES` are indexable. */
const DISALLOWED_PATHS = [
  '/api/',
  '/analytics',
  '/billing',
  '/comments',
  '/dashboard',
  '/data-deletion',
  '/forgot-password',
  '/impersonate',
  '/invite/',
  '/login',
  '/onboarding',
  '/pages',
  '/plans',
  '/playground',
  '/register',
  '/reset-password',
  '/rules',
  '/settings',
  '/support',
  '/verify-email',
]

/** `/robots.txt`: allow everything public, skip the app routes, point at the sitemap. */
export function robotsTxt(origin: string): string {
  return ['User-agent: *', 'Allow: /', ...DISALLOWED_PATHS.map((path) => `Disallow: ${path}`), '', `Sitemap: ${origin}/sitemap.xml`, ''].join('\n')
}

/** `/sitemap.xml`: every `PUBLIC_PAGES` URL (en + bn), each with its hreflang alternates. */
export function sitemapXml(origin: string): string {
  const urls = Object.values(PUBLIC_PAGES).flatMap((paths) => {
    const alternates = (['en', 'bn'] as const)
      .map((lang) => `    <xhtml:link rel="alternate" hreflang="${lang}" href="${origin}${paths[lang]}"/>`)
      .concat(`    <xhtml:link rel="alternate" hreflang="x-default" href="${origin}${paths.en}"/>`)
      .join('\n')
    return (['en', 'bn'] as const).map((lang) => `  <url>\n    <loc>${origin}${paths[lang]}</loc>\n${alternates}\n  </url>`)
  })
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n')
}
