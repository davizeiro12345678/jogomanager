import type { Words } from "./guide-perguntas-frequentes";

const words: Words = {
  title: "Frequently asked questions about the game",
  intro:
    "Here are {n} answers on {themes} topics: how to start, choose a club, follow matches in 3D, protect your career and solve problems. Some features change with the version and the game mode.",
  search: "Search the questions",
  searchHint: "Type a word and the answers appear right away.",
  searchExample: "E.g. save, coins, phone, formation",
  none: "No answers found. Try another word or contact support.",
  foundOne: "1 answer found",
  found: "{n} answers found",
  subjects: "Browse by topic",
  moreTitle: "Beyond the quick answers",
  more: "See examples of line-ups, scouting and financial planning. For your first season, follow the steps in the full guide and compare the main formations.",
  "links.1": "[Manager guides](/guias)",
  "links.2": "[Tactics and formations](/melhores-formacoes)",
  "links.3": "[Saving offline](/jogar-offline)",
  "links.4": "[Contact and support](/contato)",
  start: "Start playing",
  catalogPrice: "the price shown in the store",

  "comecar.title": "Getting started",
  "comecar.intro": "The basics of opening the game for the first time and what you can do in it.",
  "comecar.1.q": "Is Pro Football Manager 3D free?",
  "comecar.1.a":
    "Yes. You can start a career, play quick matches and watch games in 3D without paying. The store sells optional packs; you do not need any of them to play a full season.",
  "comecar.2.q": "Do I need to install anything to play?",
  "comecar.2.a":
    "No. The game runs in your browser, on a phone or a computer. Just open the site; there is no download and no app store involved.",
  "comecar.3.q": "Can I play without creating an account?",
  "comecar.3.a":
    "You can. As a guest, your career is kept in the browser itself. An account adds cloud saving, so you can carry on with another device and protect your progress.",
  "comecar.4.q": "Does it work on phones and computers?",
  "comecar.4.a":
    "It works on both. The interface rearranges itself for small screens, and the 3D graphics quality adjusts to your device to keep the match smooth.",
  "comecar.5.q": "Which mode should I try first?",
  "comecar.5.a":
    "Start with a quick match to get to know the 3D view in a few minutes. Then open a manager career to run the squad, tactics, transfers and whole seasons.",
  "comecar.6.q": "What languages is the game available in?",
  "comecar.6.a":
    "The interface is available in more than 20 languages and picks up your browser's language automatically. Live match commentary is available in Portuguese, English and Spanish.",
  "comecar.7.q": "How long does a season take?",
  "comecar.7.a":
    "It depends on your pace. You can watch every match, simulate just the result, or use the automatic mode, which plays week by week or right through to the end of the season for you.",
  "comecar.8.q": "How do I sign in?",
  "comecar.8.a":
    "The sign-in screen takes email and password as well as Google, Apple and Microsoft accounts, plus a passkey in browsers that support it. Pick the method you use most often.",

  "carreira.title": "Career, clubs and competitions",
  "carreira.intro": "How to choose a club, build the squad and make sense of the competitions.",
  "carreira.1.q": "Are the clubs and players real?",
  "carreira.1.a":
    "The database has more than 100 leagues and more than 1,300 clubs with their own crests, kits and colours, built from real sports data. Some records may have gaps or be slow to update.",
  "carreira.2.q": "Why does the catalogue show a different number of clubs from the career screen?",
  "carreira.2.a":
    "The global catalogue includes every imported record, while the career offers the clubs that have a full squad and complete competition rules. The selection screen shows exactly what is available.",
  "carreira.3.q": "Is there promotion and relegation between divisions?",
  "carreira.3.a":
    "Yes. National leagues form a pyramid, with promotion and relegation settled at the end of the season, and each division keeps its number of clubs.",
  "carreira.4.q": "How do I choose my first team?",
  "carreira.4.a":
    "Compare the board's objective, the budget and how deep the squad is in each position. A mid-table club usually teaches you more about management than a title favourite.",
  "carreira.5.q": "What does the board expect from me?",
  "carreira.5.a":
    "Every club has an objective for the season, such as avoiding relegation, fighting for a continental place or winning the title. How you do against that target weighs on how you are judged.",
  "carreira.6.q": "What are overall and potential?",
  "carreira.6.a":
    "Overall sums up a player's current level; potential estimates how far he can go. Use both with care: tactical role, age, wage and fitness also decide whether a signing is worth it.",
  "carreira.7.q": "How do career statistics work?",
  "carreira.7.a":
    "The game keeps the history of every match, with goals, assists and player ratings. That lets you compare each player's form over the season, not just the final score.",
  "carreira.8.q": "Can I change clubs in the middle of a career?",
  "carreira.8.a":
    "The career follows the manager. Check the offers and options shown in the game to see when a move is available in the current version.",

  "partida.title": "3D match",
  "partida.intro": "What you see on the pitch and how to make the match run more smoothly.",
  "partida.1.q": "Can I watch the whole match in 3D?",
  "partida.1.a":
    "Yes. The match is shown in 3D with a live score and commentary. You can also speed it up, pause it or change the camera while it is being played.",
  "partida.2.q": "Is the result decided before kick-off?",
  "partida.2.a":
    "No. The simulation plays out move by move and takes attributes, tactics, tiredness and weather into account. The 3D view only draws what the simulation decides, so what you see is what counts.",
  "partida.3.q": "Why does the same match always give the same result in the replay?",
  "partida.3.a":
    "The simulation is deterministic: with the same input it gives the same result. That keeps replays faithful and stops a result from changing just because the device is slower.",
  "partida.4.q": "Which cameras are there?",
  "partida.4.a":
    "There is a TV broadcast camera and other views you can pick from the match menu. Goal replays use framing of their own to show off the move.",
  "partida.5.q": "The match is stuttering on my phone. What can I do?",
  "partida.5.a":
    "Close other tabs, keep the device charged and leave the graphics quality on automatic. If it carries on, choose a lower quality in the graphics options; the simulation stays the same.",
  "partida.6.q": "Does the weather affect the match?",
  "partida.6.a":
    "Yes. Heat and rain tire players faster, and rain makes movement heavier, which changes the tempo of the match and how much substitutions matter.",
  "partida.7.q": "What happens if I switch tabs during a match?",
  "partida.7.a":
    "The 3D view pauses when the tab goes to the background, to save battery. When you come back, the match carries on from where it stopped.",
  "partida.8.q": "What are the scenes before the match?",
  "partida.8.a":
    "They are short 3D scenes, in the dressing room or the tunnel for example, that tell the story of your career. You can skip them, pause them or turn them off at any time.",

  "taticas.title": "Tactics and training",
  "taticas.intro": "Line-ups, formations and how players develop.",
  "taticas.1.q": "What is the best formation?",
  "taticas.1.a":
    "No system wins every time. Choose your formation for the players you have and the opponent you face: quick wingers call for width, while strong defensive midfielders hold together a more compact midfield.",
  "taticas.2.q": "Can I change tactics during a match?",
  "taticas.2.a":
    "Yes. Changes at half-time or while the match is on alter how the team plays. Watch the effect over several minutes before you change again.",
  "taticas.3.q": "When should I make substitutions?",
  "taticas.3.a":
    "Watch tiredness, cards and the score. Exhausted players perform worse, and a change at the right moment can turn a tight match around.",
  "taticas.4.q": "How does training improve the squad?",
  "taticas.4.a":
    "Players develop week by week according to age, potential and training load. Youngsters with good potential respond faster to steady work.",
  "taticas.5.q": "What is a training boost?",
  "taticas.5.a":
    "It is an item that speeds up the week's development: +25% growth and +5 recovery. Boosts add up week after week and can come from packs or be bought with coins.",
  "taticas.6.q": "How does scouting work?",
  "taticas.6.a":
    "Scouts uncover hidden information about players. Each premium report maps {youngsters} youngsters aged 23 or under, with their potential and personality revealed, to help you sign them before your rivals do.",
  "taticas.7.q": "How do I deal with injuries in the squad?",
  "taticas.7.a":
    "An injured player is out until he recovers. Keep cover for every position and balance the training load so the group does not wear itself out.",
  "taticas.8.q": "Does tiredness change how players perform?",
  "taticas.8.a":
    "Yes. Energy drops during the match with effort, weather and each player's fitness. Tired players run less and make more mistakes, which is why substitutions matter.",

  "mercado.title": "Transfer market",
  "mercado.intro": "Buying, selling and balancing the budget.",
  "mercado.1.q": "How do I sign a player?",
  "mercado.1.a":
    "Find the player on the market, check his value, wage and role, and make your offer. The selling club and the player himself both have to accept the terms.",
  "mercado.2.q": "Is it worth selling a starter?",
  "mercado.2.a":
    "Sometimes. A good sale frees up budget to strengthen weaker positions. First make sure the squad has a replacement who is up to it, so you do not lose quality.",
  "mercado.3.q": "How do I keep the club out of financial trouble?",
  "mercado.3.a":
    "Keep the wage bill within the budget, put contracts your income can carry first and avoid buying on overall alone. The management guide on this site goes into the strategies.",
  "mercado.4.q": "Are academy youngsters worth it?",
  "mercado.4.a":
    "Youngsters with high potential cost little and can become starters or profitable sales. Combine match minutes and training so they develop.",
  "mercado.5.q": "When does the transfer window open?",
  "mercado.5.a":
    "The market follows the season calendar shown in your career. When the window is closed, you can still scout players and get your offers ready for when it opens.",
  "mercado.6.q": "How do I know if a player suits my team?",
  "mercado.6.a":
    "Compare his position, preferred foot, age and the attributes that matter for your tactics. A scout report reveals potential and personality before you invest.",

  "salvamento.title": "Saving, cloud and offline mode",
  "salvamento.intro": "How your progress is kept and how to protect it.",
  "salvamento.1.q": "How is my career saved?",
  "salvamento.1.a":
    "As a guest, your progress stays in the browser. With an account, the career is also sent to the cloud when you are online. Check the sync status before you close the game.",
  "salvamento.2.q": "Can I carry on with the computer after playing on my phone?",
  "salvamento.2.a":
    "Yes, by signing in to the same account on both. Wait for the first device to finish syncing before you open the career on the second.",
  "salvamento.3.q": "Can an old device wipe my latest progress?",
  "salvamento.3.a":
    "No. The cloud turns down a save with less progress than the one already stored for the same career, so an out-of-date device does not overwrite your latest rounds.",
  "salvamento.4.q": "Can I play offline?",
  "salvamento.4.a":
    "After the first load, the career and the matches work without internet. Signing in, the cloud, multiplayer, purchases and updates need a connection.",
  "salvamento.5.q": "Can I clear my browser data without losing my career?",
  "salvamento.5.a":
    "Only if the career is in your account. A guest career lives in the browser and is lost with the data. Before you clear it, open your profile and use “Download copy”. If your account has no career yet, sign in and press “Bring this career” in the profile. Once it shows there, it is in the account.",
  "salvamento.6.q":
    "I started again with the same club and my old progress came back. Is that normal?",
  "salvamento.6.a":
    "When you confirm that you want to replace an existing career, the game clears the old one before creating the new one. If the old progress shows up again, note the club, season and device and contact support.",
  "salvamento.7.q": "Can achievements be lost?",
  "salvamento.7.a":
    "Permanent achievements are validated by the server from progress it can verify, not from the save your device sends. That protects genuine achievements from cheating.",

  "loja.title": "Store, coins and packs",
  "loja.intro": "What each item does and how buying works.",
  "loja.1.q": "Do I need the store to play matches?",
  "loja.1.a":
    "No. The whole game can be played for free. Packs give you a head start with things like coins, reports and training boosts.",
  "loja.2.q": "What are coins for?",
  "loja.2.a":
    "You exchange coins for items inside the game: a scout report costs {report} coins and a training boost costs {boost} coins.",
  "loja.3.q": "Which coin pack is the best value?",
  "loja.3.a": "The Vault of coins, at {vault}, gives you the most coins for your money.",
  "loja.4.q": "How does the Season pass work?",
  "loja.4.a":
    "It is a monthly subscription of {pass} that lets you collect {coins} coins every 7 days and gives you unlimited premium reports. You can cancel whenever you like.",
  "loja.5.q": "Can I buy without creating an account?",
  "loja.5.a":
    "No. To buy, sign in or create a free account: the items you buy are kept in it. To play, an account is still optional.",
  "loja.6.q": "Is the payment secure?",
  "loja.6.a":
    "Payments are processed by Stripe on a secure screen. The game never sees or stores your full card details, and the server only delivers the items once the payment is confirmed.",
  "loja.7.q": "I paid but did not get the product. What should I do?",
  "loja.7.a":
    "Check your history in My purchases, and check that you are in the same account you bought with. If the item does not show up, contact support with the email and the date of the order; never send card details.",
  "loja.8.q": "Can prices change?",
  "loja.8.a":
    "Yes. Offers and prices can change. The final price is always confirmed on the payment screen before you complete the purchase.",

  "suporte.title": "Multiplayer, support and privacy",
  "suporte.intro": "Playing with friends, asking for help and looking after your data.",
  "suporte.1.q": "How does multiplayer work?",
  "suporte.1.a":
    "You create a room and share the invite with another player. The final score is decided by replaying the match on the server, which rules out made-up results.",
  "suporte.2.q": "Do I need internet to play against friends?",
  "suporte.2.a":
    "Yes. Multiplayer depends on a connection to the game servers for the whole session.",
  "suporte.3.q": "Where can I meet other managers?",
  "suporte.3.a":
    "In the official Discord community, through the invite on this site. Never share passwords, verification codes or payment details in chats.",
  "suporte.4.q": "How do I ask for support or make a suggestion?",
  "suporte.4.a":
    "Use the contact page. Tell us the device, the browser, the page, what you did and what happened. For career problems, include the club, season and round.",
  "suporte.5.q": "Can I ask for access to my data or have it deleted?",
  "suporte.5.a":
    "Yes. The privacy policy explains what data is processed and how to ask for access, correction or deletion.",
  "suporte.6.q": "How do I keep up with news about the game?",
  "suporte.6.a":
    "The creator page has the history of updates, and the creator's YouTube channel shows what is new on video.",
  "suporte.7.q": "Who makes the game?",
  "suporte.7.a":
    "Pro Football Manager 3D is made by Davi Andrian Thomazini, an independent developer who loves football and management games.",
};
export default words;
