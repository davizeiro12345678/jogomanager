import type { PrivacyWords } from "./privacy";

const en: PrivacyWords = {
  title: "Privacy policy",
  translation:
    "This is a translation, here to help you read the policy. If the two versions differ, the Portuguese one applies.",
  original: "Read it in Portuguese",
  back: "Back to the translation",
  intro: "This page explains, in plain language, what Pro Football Manager 3D does with your data.",
  updated:
    "Updated on <time>30 December 2026</time>. Full card details are processed by Stripe and are not stored by JogoManager.",
  blocks: [
    {
      title: "What we keep",
      body: "You don't need an account to play: your career is saved in your own browser. When you sign in with email or with a Google account, we keep the email address, the account identifier, the manager nickname you choose and your career data (club, squad, season, achievements, coin wallet and purchases). If you allow performance data, we also keep smoothness, browser, graphics card level, graphics quality, loading time, error code and game version, linked to your account. If you turn on notifications, we keep the identifier of the device that will receive them.",
    },
    {
      title: "Why we keep it",
      body: "The data has three purposes: keeping your career saved and in sync between devices, delivering what you buy in the store and preventing abuse in the chat. We do not sell data, build advertising profiles or show ads.",
    },
    {
      title: "Who processes it with us",
      body: "The account and the database are hosted on the game's infrastructure (Supabase). Payments are processed by Stripe, which receives the card details directly — we never see or store a card number. The commentary uses cloud voice services, which receive only the narrated text, with no personal data. If you allow usage statistics, PostHog, Google Analytics and Firebase (Google) receive which screens and features are used, without your name or your email. Notifications, when turned on, are delivered by Firebase. The check against robots, when it appears at sign-in, is done by Cloudflare.",
    },
    {
      title: "Chat and moderation",
      body: "Messages in the global chat are visible to everyone who is signed in and keep the nickname and the time they were sent. You can block another manager, report a message and delete your own messages at any time. Reports are kept for review and to prevent repeat offences.",
    },
    {
      title: "Support requests",
      body: "When you open a request, we record the category, the title, your account of the problem, the tracking number and your account identifier. The confirmed email and the content of the request are forwarded to the support service set up by the person responsible, with a signature that proves where they came from. The tracking number and the delivery status stay in the private database to avoid duplicates and allow new attempts. Do not include passwords, access codes, documents or card details. Deleting your account also deletes the requests stored in the game's database; messages already forwarded must be handled by support.",
    },
    {
      title: "Children's accounts",
      body: "Accounts marked as supervised have free chat turned off until a guardian authorises it, and collect no personal data beyond what is needed to save the career. We never ask for an address, phone number or documents.",
    },
    {
      title: "How long we keep it",
      body: "Career data is kept for as long as the account exists. Purchase records are kept for the period required by tax law. Chat messages are removed after twelve months.",
    },
    {
      title: "Your rights",
      body: "You can ask to access, correct or delete your data, and to export your career. Just send the request through the contact page, using the same registered email. We reply within fifteen days.",
    },
    {
      title: "Cookies and local storage",
      body: "We use your browser's local storage to keep the career, your visual preferences, the language and your sign-in session. To leave a shared device, use the sign-out option. Only with your permission, the statistics services use cookies or storage of their own to measure usage, and you can switch that off in the choices on this page. There are no advertising cookies and no tracking across sites.",
    },
  ],
};
export default en;
