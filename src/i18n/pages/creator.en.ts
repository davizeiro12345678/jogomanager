import type { CreatorWords } from "./creator";

const en: CreatorWords = {
  title: "About the creator",
  bio: "A fan of football and of management games, building a free 3D manager that runs right in the browser, on any phone or computer.",
  identity: "<b>{name}</b>, creator and developer. YouTube channel: <a>{channel}</a>",

  whyTitle: "Why this game exists",
  why: [
    "Pro Football Manager 3D was born from a simple wish: a complete, free and good-looking football manager that runs on any device, with nothing to install. Many management games ask for a powerful computer, a big download or payment up front. Others are light but look like spreadsheets and never show the game happening. The idea here is to bring the two together: deep management and a 3D match you can watch and understand.",
    "The project is developed independently, by one person, as an original work. That explains some of the choices: the focus on features that really change the experience, frequent updates instead of rare big releases, and talking directly with the people who play, through the community and the creator's channels.",
  ],

  pillarsTitle: "The project's four principles",
  pillarsIntro:
    "Every new feature has to answer four questions. If an idea does not respect these principles, it is postponed or redesigned, even if it looks attractive at first.",
  pillars: [
    {
      title: "Free, with nothing to install",
      body: "The game opens right in the browser, on a phone or a computer. The idea is that anyone can start a career in seconds, without downloading big files or depending on an app store.",
    },
    {
      title: "Decisions before effects",
      body: "The priority is that every choice the manager makes counts towards the result. Graphics, cameras and scenes come later, and must never make the game harder to read or less smooth on a mid-range device.",
    },
    {
      title: "Fair results you can check",
      body: "The simulation is deterministic: the same data always gives the same result. That keeps replays faithful, stops a slower device from losing the match because of it, and lets the server check multiplayer scores.",
    },
    {
      title: "Protected progress",
      body: "Your career is saved on your device and, with an account, in the cloud too. The cloud refuses a save older than the one it already has, and permanent achievements are decided by the server from progress it can verify.",
    },
  ],

  howTitle: "How the game is built",
  howIntro:
    "Behind the screen there is a clear division of work. The simulation engine decides what happens on the pitch; the 3D only draws it. That separation is what lets you speed up a match, skip to the result or watch the whole game without the score changing. It is also what lets a simpler phone use lower graphics without losing anything from the match itself.",
  techCaption: "Technical parts of the game and the reason for each choice",
  techHead: ["Part", "Choice", "Reason"],
  techRows: [
    [
      "Match simulation",
      "Our own deterministic engine, running in the background",
      "It works out every play without freezing the screen and always gives the same result for the same data.",
    ],
    [
      "Match visuals",
      "3D in the browser with automatic quality",
      "It adjusts resolution, shadows and effects to the device to keep the match smooth on mid-range phones too.",
    ],
    [
      "Visual physics",
      "Rigid-body physics for the visuals only",
      "The ball, the net and contacts look more real without changing the rules, which stay in the deterministic engine.",
    ],
    [
      "Automatic season",
      "Sequential simulation, week by week",
      "Each week depends on the one before; keeping the order makes the results reproducible.",
    ],
    [
      "Saving",
      "Local on the device + optional cloud with an account",
      "It lets you play offline and carry on from another device without an old save overwriting the recent one.",
    ],
    [
      "Payments",
      "Secure Stripe checkout, validated on the server",
      "Items are delivered only after signed confirmation of the payment, and at the official catalogue price.",
    ],
  ],
  howEnd:
    "Performance is treated as a requirement, not a detail. Before a version goes live it passes a set of automatic checks, including hundreds of matches simulated in a row to guarantee stability, limits on the size of the first load, and tests that confirm the result stays identical for the same data.",

  worldTitle: "A football world that keeps growing",
  world: [
    "The game's database brings together more than 100 leagues and more than 1,300 clubs, with their own crests, kits and colours, built from real sports data and updated in batches. National leagues follow a pyramid, with promotion and relegation settled at the same time at the end of the season, so each division keeps its number of clubs.",
    "The interface speaks more than 20 languages and detects your browser's language automatically. Live match commentary is available in Portuguese, English and Spanish. The tables of the world's main leagues are also on the site, in <a>league tables</a>, for anyone who wants to follow real football and use it as a reference in their career.",
  ],

  modesTitle: "The game modes and what each one teaches",
  modesIntro:
    "The game is organised in modes that complete each other. Each one suits a kind of session: a few minutes on the bus, a whole evening planning the season or a contest with a friend. The table shows how they fit together.",
  modesCaption: "Game modes, typical length and focus",
  modesHead: ["Mode", "Typical session", "Focus", "Needs internet?"],
  modesRows: [
    [
      "Quick match",
      "10 to 20 minutes",
      "Getting to know the 3D, the commentary and how to read a match tactically",
      "No, after the first load",
    ],
    [
      "Manager career",
      "From one round to a whole season",
      "Squad, transfers, training, finances and the board's targets",
      "No; with an account, it syncs when there is a connection",
    ],
    [
      "Automatic season",
      "A few minutes per season",
      "Moving fast and stepping in only for the important decisions",
      "No",
    ],
    [
      "Multiplayer",
      "One match per challenge",
      "Facing another manager, with the result checked on the server",
      "Yes, for the whole session",
    ],
  ],
  modesEnd:
    "The quick match is the way in: you choose two clubs and the difficulty, and watch the game with commentary and a live score. It is the best way to see how the 3D shows tactics in action before you take on a career. The manager career is the heart of the game, with transfers, squad, training, a board and seasons that lead into one another. The automatic season is for anyone who wants to move fast: the computer plays week by week, or to the end, and you step in whenever you like. Multiplayer puts two managers face to face, with the score checked on the server.",

  devicesTitle: "Designed for phones first",
  devices: [
    "Most people play on a phone, often a mid-range one. That is why every screen starts from the simplest device, not the fastest computer. The interface rearranges menus and tables for small screens, buttons are comfortable to tap, and the 3D match picks the graphics quality the device can handle.",
    "When the tab goes to the background, the 3D drawing pauses to save battery. The heavy simulation runs apart from the screen, so even a whole simulated season does not freeze the interface. And after the first load, the career and the matches work without internet — useful if you play on the underground or with limited mobile data.",
    "Accessibility follows the same logic. There are reading and contrast options, respect for the system's reduced-motion setting and controls that work from the keyboard. Story scenes can be paused, skipped or turned off completely.",
  ],

  valuesTitle: "What we promise the people who play",
  values: [
    "<b>No hidden advantage:</b> multiplayer scores are checked on the server.",
    "<b>Progress respected:</b> the cloud does not let an outdated device erase your most recent rounds.",
    "<b>Clear payments:</b> the price is confirmed before you pay, and items are delivered only after confirmation.",
    "<b>Data looked after:</b> the privacy policy explains what is processed and how to ask for access or deletion.",
    "<b>Direct contact:</b> what's new is recorded here, and the creator answers through the official channels.",
  ],

  timelineTitle: "Timeline of the latest updates",
  timeline:
    "The {n} most recent releases add up to {updates} visible improvements. The table sums up the focus of each one; the full details are right below, in the what's new section.",
  timelineCaption: "Summary of recent updates",
  timelineHead: ["Update", "Month", "Improvements"],

  businessTitle: "How the project pays its way",
  business:
    "The game is still free. The store offers optional items — coins, scouts, training and a monthly pass — that help pay for servers, sports data and development. No item changes the simulation in a hidden way. The full explanation, with the cost per coin and comparisons, is on the <a>packs</a> page.",

  insideTitle: "Behind the scenes: what happens in a match",
  inside: [
    "When the first whistle blows, the simulation engine starts moving the match forward in small steps. At each step, every player decides where to go based on their tactical role, the position of the ball, their teammates and their opponents. Whoever has the ball chooses between passing, dribbling or shooting, weighing the free space against the risk of losing possession. Attributes such as passing, finishing, pace and physical strength change the chance of each action working.",
    "Meanwhile, fatigue builds up. Running a lot, or playing in the heat or the rain, uses more energy, and a tired player reacts more slowly and makes more mistakes. Players' bodies do not pass through each other: contact pushes them, and the goalposts are solid. That is why substitutions and half-time changes really make a difference.",
    "The 3D receives those results and takes care of the presentation: running and shooting animations, broadcast camera, stadium lighting, crowd and replays. Because the presentation decides nothing, it can be lighter on a phone without changing the score, and the same match can be watched again with the same result.",
  ],

  faqTitle: "Questions about the project",
  faq: [
    {
      q: "Is the game made by a big company?",
      a: "No. It is an independent project, created and maintained by Davi Andrian Thomazini. Design decisions, fixes and new features all come from the same person, with help from the community's feedback.",
    },
    {
      q: "Is the game connected to other famous manager games?",
      a: "No. Pro Football Manager 3D is an original creation, with an engine, interface and rules developed to run in the browser. The site has a page comparing it with other games of the genre.",
    },
    {
      q: "How often are there updates?",
      a: "Improvements come in small, frequent releases, recorded in the timeline on this page. Each release passes the stability and performance checks before it goes live.",
    },
    {
      q: "Can I suggest a league, a club or a feature?",
      a: "Yes, please do. Send it through the community or to the creator's email, explaining what you would like to see and why. Requests with concrete examples are easier to prioritise.",
    },
    {
      q: "How do I report a bug in a useful way?",
      a: "Tell us the device, the browser, the page, what you did step by step and what happened. If it was in a career, include the club, season and round. A screenshot helps a lot.",
    },
    {
      q: "Will the game stay free?",
      a: "Yes. The plan is to keep the career and the matches free to play; the store is optional and pays for servers, sports data and development.",
    },
  ],

  feedbackTitle: "How your opinion becomes an update",
  feedback:
    "Suggestions arrive through the Discord community, the creator's email and the contact page. The most useful reports say the device, the browser, the page, what you did and what happened; for career problems, the club, season and round. With that information the problem can be reproduced, its cause fixed and the fix checked before it is published.",
  feedbackSteps: [
    "The report is recorded and reproduced in a test environment.",
    "The cause is fixed and, when possible, covered by an automatic test.",
    "The version passes the performance and stability checks.",
    "The improvement joins the what's new timeline on this page.",
  ],
  feedbackEnd:
    "Before you send a question, take a look at the {n} <faq>frequently asked questions</faq>, which already answer most doubts about saves, 3D matches and purchases. To learn to play better, the <guides>manager guides</guides> and the <glossary>glossary</glossary> are the best place to start.",

  talkTitle: "Talk to the creator",
  talk: "For suggestions, questions about development or collaborations, use the official channels. Requests about purchases or account data should go to support, without sharing private information in public channels.",
  mainEmail: "Main email",
  otherEmail: "Second email",
  discordProfile: "The creator's Discord profile",
  discordText:
    "{user} ({name}). This is a personal profile; to join the community, use the official invite below.",
  secrets: "Do not share passwords or authentication codes.",
  discord: "Discord community",
  contact: "Contact and support",

  newsTitle: "What's new",
  news: [
    {
      date: "2026-09",
      title: "Automatic mode and match-by-match history",
      items: [
        "New automatic season screen: the computer plays for you, week by week or to the end.",
        "Statistics now keep the history of every match, with goals, assists and ratings.",
        "Animated round summaries that respect the reduced-motion setting.",
      ],
    },
    {
      date: "2026-09",
      title: "Quick match and performance on phones",
      items: [
        "Quick match screen: choose your team and face the computer with commentary and a live score.",
        "Automatic graphics quality for each device, and drawing paused when the tab is in the background.",
        "Heavy simulation moved to the background, without freezing long matches.",
      ],
    },
    {
      date: "2026-09",
      title: "A bigger game world",
      items: [
        "More than 100 leagues and more than 1,300 clubs with their own crests, kits and colours.",
        "More than 20 languages, detected automatically from the browser.",
        "Live commentary in Portuguese, English and Spanish.",
      ],
    },
  ],
};
export default en;
