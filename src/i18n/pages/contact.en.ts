import type { ContactWords } from "./contact";

const en: ContactWords = {
  title: "Contact and support",
  intro:
    "Choose the subject to reach the right person faster. How long a reply takes depends on the number of requests.",
  updated: "Page updated on <time>30 December 2026</time>.",
  officialTitle: "Official contacts and community",
  official:
    "For careers, purchases or privacy, use the main email. If you get no reply, or want to talk about development, use the second one.",
  mainEmail: "Main email",
  otherEmail: "Second email",
  discord: "Discord community",
  discordText:
    "For tactics, general questions and suggestions. It is a public space, not a channel for account data. The creator's profile there is {user} ({name}) and it does not replace support.",
  discordJoin: "Join the official server",
  warning:
    "<b>We never ask for your password, a verification code or your full card details.</b> Be suspicious of any such request made in the game's name, and do not send that data or receipts with personal information.",
  reproduceTitle: "Help us reproduce the problem",
  reproduce: [
    "Tell us the page, the device and the browser where it happened.",
    "Describe what you did, what you expected and what appeared on the screen.",
    "For a career, write down the club, season and round; keep an exported copy.",
    "For purchases, use the support channel and the order number. Do not post receipts with personal data on the server.",
  ],
  channels: [
    {
      title: "Problem with a purchase",
      body: "If you paid for a pack and did not get it, open the purchases page and check the order status. If it is still pending, write to the main email with the order number and the approximate date. Do not send card details.",
      cta: "See my purchases",
    },
    {
      title: "Stuck career or lost progress",
      body: "Before you change or replace the career, do not clear your browser data, and download a copy from your profile. If the career does not open, use “Download my data” on the privacy page. Then tell us the club, season, round, device and the sync status you see.",
      cta: "Download a copy in the profile",
    },
    {
      title: "Reporting or blocking in the chat",
      body: "Every message lets you report it or block its author. Reports go straight to moderation and are reviewed one by one; blocks take effect at once and hide that manager from your chat.",
      cta: "Go to the chat",
    },
    {
      title: "Privacy and deleting your account",
      body: "Requests to access, correct, export or delete data must be made from the registered account. The policy explains what data exists and how long it is kept.",
      cta: "Read the policy",
    },
    {
      title: "Suggest a club, league or squad correction",
      body: "Is a club from your town missing, or a squad out of date? You can add clubs and players yourself, and suggestions join the review queue of the official database.",
      cta: "Add a club or player",
    },
  ],
};
export default en;
