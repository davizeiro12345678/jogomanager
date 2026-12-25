/**
 * The scenes in English. The original, in Portuguese, is in src/content/cutscene-packs.
 * "#scene" is its title, "@who" the role of a speaker, and the rest are the ids
 * of the lines and of the choices, which also have a ".hint".
 */
const words: Readonly<Record<string, string>> = {
  "@manager": "You",
  "@president": "President",
  "@press": "Press",
  "@captain": "Captain",
  "@commentator": "Commentator",
  "@referee": "Referee",
  "@assistant": "Assistant",
  "@doctor": "Doctor",
  "@scout": "Scout",
  "@agent": "Agent",
  "@fan": "Fans",
  "#agent-demands": "The agent calls",
  "agent-demands.line.001":
    "Tuesday, 8 a.m. Your star's agent wants a new contract, and he wants it today.",
  "agent-demands.line.002":
    "My client has an offer from abroad. Either his wages go up or he leaves in January.",
  "agent-demands.line.003": "You hold the phone and think. What do you answer?",
  "agent-demands.choice.01": "Promise a new contract",
  "agent-demands.choice.01.hint": "The star's morale rises, the board sends you the bill",
  "agent-demands.line.004":
    "Tell him we are renewing. A star's wages for the one who decides matches.",
  "agent-demands.line.005": "A coach's word is worth gold. I will hold off the other offers.",
  "agent-demands.choice.02": "Stand up to the agent",
  "agent-demands.choice.02.hint": "Shows authority, but the player may sour",
  "agent-demands.line.006":
    "Contracts are honoured by playing. Tell him the pitch settles everything.",
  "agent-demands.line.007": "We will see on the pitch, then. And in the window too.",
  "#unhappy-knock": "A knock on the door",
  "unhappy-knock.line.001":
    "After training, the most expensive substitute in the squad knocks on your door.",
  "unhappy-knock.line.002": "Coach, I need to play. The way things are, I will ask to leave.",
  "unhappy-knock.line.003": "He looks serious. How do you handle it?",
  "unhappy-knock.choice.01": "Guarantee him minutes",
  "unhappy-knock.choice.01.hint": "He plays better, but he will hold you to it",
  "unhappy-knock.line.004":
    "You will play. Keep working and your place comes in the very next match.",
  "unhappy-knock.line.005": "That is all I needed to hear. I will not waste it.",
  "unhappy-knock.choice.02": "Back the pecking order",
  "unhappy-knock.choice.02.hint": "The group understands, he does not quite",
  "unhappy-knock.line.006": "Nobody owns a place here. Not you, not me. Show it in training.",
  "unhappy-knock.line.007": "...Understood, coach.",
  "#derby-eve-talk": "The eve of the derby",
  "derby-eve-talk.line.001":
    "The eve of the derby. The dressing room is boiling before the team talk even starts.",
  "derby-eve-talk.line.002": "The city has stopped for this match. What do we tell them, coach?",
  "derby-eve-talk.line.003": "The club's TV cameras are rolling. Choose your tone:",
  "derby-eve-talk.choice.01": "Provoke the rival",
  "derby-eve-talk.choice.01.hint": "The fans go wild, the pressure doubles",
  "derby-eve-talk.line.004": "Tell them to come and get it. In our house, the derby has an owner.",
  "derby-eve-talk.line.005": "THAT'S IT! LET'S GET THEM!",
  "derby-eve-talk.choice.02": "Preach respect",
  "derby-eve-talk.choice.02.hint": "Safe and professional",
  "derby-eve-talk.line.006": "Full respect, zero fear. A derby is won in the details.",
  "derby-eve-talk.line.007":
    "In the details. Everyone switched on from the first minute to the last.",
  "#doctor-gamble": "The doctor's warning",
  "doctor-gamble.line.001": "The medical staff call you over in the corridor, with long faces.",
  "doctor-gamble.line.002":
    "Your star is at 70%. If he plays, he could break down. It is your decision.",
  "doctor-gamble.line.003": "Big match tomorrow. Do you risk it?",
  "doctor-gamble.choice.01": "Rest the star",
  "doctor-gamble.choice.01.hint": "Safe: he comes back at 100%, the team misses him",
  "doctor-gamble.line.004": "Health first. Nobody wins a season in one match.",
  "doctor-gamble.line.005": "The right decision. In ten days he will be flying.",
  "doctor-gamble.choice.02": "Risk everything",
  "doctor-gamble.choice.02.hint": "Either hero or villain",
  "doctor-gamble.line.006":
    "Give him the injection, strap him up and send him out. Finals are won with the best.",
  "doctor-gamble.line.007": "Noted: against medical advice. Good luck to us both.",
  "#president-call": "A call from the president",
  "president-call.line.001":
    "The phone rings after dinner. It is the president. It is never small talk.",
  "president-call.line.002": "The board wants an answer. Tell me: is the title still possible?",
  "president-call.line.003": "Take a deep breath. What do you promise?",
  "president-call.choice.01": "Promise the title",
  "president-call.choice.01.hint": "It buys time, and a rope",
  "president-call.line.004": "It is possible. And I will deliver it. Hold me to that.",
  "president-call.line.005": "Noted. The board will hold you to every word.",
  "president-call.choice.02": "Ask for patience",
  "president-call.choice.02.hint": "Honest, but your credit drops",
  "president-call.line.006": "Titles are built. Give me the season and I will give you a team.",
  "president-call.line.007": "Patience has a deadline. Do not make me regret it.",
  "#trophyroom": "Trophy room",
  "trophyroom.line.001": "Glass, low light and shelves that tell the club's story.",
  "trophyroom.line.002": "Every cup here has a name behind it. Write yours.",
  "trophyroom.line.003": "I am going to fill a whole shelf.",
  "#staffroom": "Coaching staff room",
  "staffroom.line.001": "The board is ready. The rival presses high on the right side.",
  "staffroom.line.002": "The squad is in good shape, two players one booking away from a ban.",
  "staffroom.line.003": "I have three affordable names who would fix the midfield.",
  "staffroom.line.004": "Bring me the report. We decide by Friday.",
  "#board": "Meeting with the board",
  "board.line.001": "The numbers have to add up. And the fans have to smile.",
  "board.line.002": "Give me the window and I will deliver both.",
  "board.line.003": "It is on record. We will hold you to it.",
  "#transferwindow": "Transfer window",
  "transferwindow.line.001":
    "My player likes the project. It is the wages that need a conversation.",
  "transferwindow.line.002": "We pay for performance, not for a CV.",
  "transferwindow.line.003": "If he says no, I have a kid who does the same for half.",
  "#arrival": "Arriving at the club",
  "arrival.line.001": "The car stops in front of the training centre. Cameras everywhere.",
  "arrival.line.002": "Welcome. The fans are eager, and so is the board.",
  "arrival.line.003": "I came to work. Give me time and a team to fight at the top.",
  "arrival.line.004": "The gates open. The club's crest shines in the afternoon sun.",
  "#press": "Meeting the press",
  "press.line.001": "What is the target for the season?",
  "press.line.002": "Play well, compete for everything and bring pride back to this shirt.",
  "press.line.003": "And if the results take time?",
  "press.line.004": "Then I work harder. There is no shortcut.",
  "press.line.005": "The flashes go off. The clock of your era starts now.",
  "#dressing": "Dressing room before the match",
  "dressing.line.001": "The group is ready, coach.",
  "dressing.line.002": "Intensity in the first few minutes. The fans will do the rest.",
  "dressing.line.003": "Studs hit the floor. Out there, the corridor is already roaring.",
  "#tunnel": "Tunnel",
  "tunnel.line.001":
    "Light at the end of the tunnel, the muffled sound of seventy thousand people.",
  "tunnel.line.002": "Nobody drops their head today.",
  "tunnel.line.003": "Let's play the way we trained. As simple as that.",
  "#title": "Celebrating the title",
  "title.line.001": "Confetti, fireworks and the cup held high in a packed stadium.",
  "title.line.002": "Champions! Champions!",
  "title.line.003": "This is yours. Tomorrow we think about the next one.",
  "#bus-arrival": "The bus arrives",
  "bus-arrival.line.001": "Red flares surround the bus two blocks from the stadium.",
  "bus-arrival.line.002": "Look at the size of this, coach.",
  "bus-arrival.line.003": "This is why we train. Enjoy every metre of this corridor.",
  "#warmup-pitch": "Warming up on the pitch",
  "warmup-pitch.line.001": "Firm pitch, the ball runs fast. Short studs will do.",
  "warmup-pitch.line.002": "Tell the back line: a fast ball needs a tighter line.",
  "#team-talk": "Final team talk",
  "team-talk.line.001":
    "Three things: press high, play to the strong side, nobody complains to the referee.",
  "team-talk.line.002": "Understood. We will sort it out on the pitch.",
  "#coin-toss": "The coin toss",
  "coin-toss.line.001": "Captains face to face. The coin goes up and glints under the floodlights.",
  "coin-toss.line.002": "We choose the end. The wind is with us in the second half.",
  "#anthem": "Anthem on the pitch",
  "anthem.line.001": "A giant flag covers the whole stand, from post to post.",
  "anthem.line.002": "Sing, sing, this shirt is our life!",
  "anthem.line.003": "If the team plays with half of that, nobody can stop us.",
  "#crowd-entry": "The fans come in",
  "crowd-entry.line.001": "The gates open and the stands fill in waves of colour.",
  "crowd-entry.line.002": "We came early because today we can't miss a thing.",
  "#goal-roar": "The goal that shook the stadium",
  "goal-roar.line.001":
    "Into the top corner! What a spectacular finish, the whole stadium is off its feet!",
  "goal-roar.line.002": "Goooal! Goooal!",
  "goal-roar.line.003": "Celebrate quickly and get back in position. The match is not over.",
  "#penalty-decisive": "Decisive penalty",
  "penalty-decisive.line.001": "Ball on the spot, the goalkeeper dancing on his line.",
  "penalty-decisive.line.002": "Leave it to me, coach.",
  "penalty-decisive.line.003": "Total silence for two seconds. Then, the noise.",
  "#red-card": "Red card",
  "red-card.line.001": "The referee reaches for his pocket and the stadium protests as one.",
  "red-card.line.002": "One man down: close the middle, sit deep and hit them on the break.",
  "red-card.line.003": "Nobody panics. One pass at a time.",
  "#substitution": "The change that turns the match",
  "substitution.line.001": "He is flying. If he comes on now, he faces a tired defence.",
  "substitution.line.002": "Go down the side, take your man on and don't think twice.",
  "#halftime-fix": "Half-time",
  "halftime-fix.line.001":
    "We lost the midfield. One holding player drops back, the full-back comes inside.",
  "halftime-fix.line.002": "Better that way. We were chasing their shadows.",
  "#press-after-win": "Press conference after the win",
  "press-after-win.line.001": "Was it the best performance of the year?",
  "press-after-win.line.002":
    "It was the most mature. There is no best while the season is running.",
  "#press-after-loss": "Press conference after the defeat",
  "press-after-loss.line.001": "Do you feel your job is under threat?",
  "press-after-loss.line.002": "I feel responsibility. The answer comes in training on Monday.",
  "#trophy-lift": "The cup held high",
  "trophy-lift.line.001": "Confetti, a stage and the weight of the cup in the captain's hands.",
  "trophy-lift.line.002": "This belongs to everyone who got up early all year long.",
  "#promotion-night": "Promotion night",
  "promotion-night.line.001":
    "The final whistle, and the whole city seems to have run onto the pitch.",
  "promotion-night.line.002": "We are going up. Now comes the hard part: staying there.",
  "#relegation-night": "Relegation night",
  "relegation-night.line.001": "Empty stands before the whistle. A heavy silence on the pitch.",
  "relegation-night.line.002": "It is my fault. The rebuilding starts tomorrow morning.",
  "#derby-week-buildup": "The eve of the derby",
  "derby-week-buildup.line.001": "Is a derby won in the details or with heart?",
  "derby-week-buildup.line.002":
    "Both. Details to create, heart so we don't give back what is ours.",
  "#scout-report": "Scout's report",
  "scout-report.line.001": "Nineteen years old, left-footed, plays inside and out wide.",
  "scout-report.line.002": "Bring him to train with the group before we make any offer.",
  "#agent-offer": "The agent's offer",
  "agent-offer.line.001": "I have a big offer for him. The player already knows.",
  "agent-offer.line.002": "If he goes, he goes for the right price and with a replacement signed.",
  "#board-review": "Board meeting",
  "board-review.line.001": "The wage bill is at its limit. We need to sell or cut.",
  "board-review.line.002":
    "I sell one and promote two from the academy. Savings and identity together.",
  "#youth-debut-night": "The academy kid's debut",
  "youth-debut-night.line.001":
    "He cried in the dressing room when he saw the shirt with his name on it.",
  "youth-debut-night.line.002":
    "Go on, stay calm. Make your mistakes going forward and nobody will blame you.",
  "#medical-room": "Medical department",
  "medical-room.line.001": "Three players in physiotherapy. Two are back next week.",
  "medical-room.line.002": "No rush. A relapse costs twice as many matches.",
  "#fan-meeting": "Meeting the fans",
  "fan-meeting.line.001": "We just want to see the team run, coach.",
  "fan-meeting.line.002": "Running is the minimum. I promise a well-organised team too.",
  "#contract-renewal": "The captain's new contract",
  "contract-renewal.line.001": "I want to finish my career here, but I need to feel important.",
  "contract-renewal.line.002":
    "You are the backbone of the team. The board already has my recommendation.",
  "#season-farewell": "Last match of the season",
  "season-farewell.line.001":
    "A slow lap of honour, children on the pitch, cameras in the background.",
  "season-farewell.line.002": "Keep this picture. It is the fuel for pre-season.",
  "#prematch-locker": "Dressing room",
  "prematch-locker.line.001":
    "The smell of camphor, a radio playing low and the tactics board still wet.",
  "prematch-locker.line.002":
    "The line-up is on the board, coach. Everyone cleared by the medical staff.",
  "prematch-locker.line.003": "Fifteen intense minutes to start. Then we control the match.",
  "prematch-locker.line.004": "The group understands. Nobody goes out with a doubt today.",
  "#prematch-kit": "Putting on the shirt",
  "prematch-kit.line.001": "Numbered shirts hanging in a row, each one on its own hook.",
  "prematch-kit.line.002": "This shirt is heavy. Today its weight is on our side.",
  "prematch-kit.line.003":
    "Wear it with respect. There are people in the stands who saved all week to be here.",
  "prematch-kit.line.004": "Boots tied, shin pads in place, one last hug for the kit man.",
  "#prematch-tunnel": "Tunnel",
  "prematch-tunnel.line.001":
    "A line forms in the dark. Up ahead, the mouth of the tunnel in white light.",
  "prematch-tunnel.line.002": "Hand in hand. Nobody walks alone here.",
  "prematch-tunnel.line.003": "Heads up. The match starts with the first step.",
  "prematch-tunnel.line.004": "Come on, come on, this team can't stop!",
  "#prematch-whistle": "The opening whistle",
  "prematch-whistle.line.001":
    "The pitch opens up in green under the floodlights. Seventy thousand on their feet.",
  "prematch-whistle.line.002":
    "The coin is in the air, hands are shaken, the ball is on the centre spot. Everything is ready for a great match.",
  "prematch-whistle.line.003": "Now it is up to you.",
  "prematch-whistle.line.004": "Captains, you have been told. On my whistle... play!",
  "#postmatch-tunnel": "Back down the tunnel",
  "postmatch-tunnel.line.001":
    "The lights of the pitch stay behind. In the tunnel, every stud sends back the echo of the ninety minutes.",
  "postmatch-tunnel.line.002": "Breathe, coach. The group is with you to the end.",
  "postmatch-tunnel.line.003": "Heads up. The result ends here; the work goes on now.",
  "#postmatch-locker": "The dressing room door",
  "postmatch-locker.line.001":
    "The door closes, the noise of the stands becomes a distant murmur and the score still weighs on the silence.",
  "postmatch-locker.line.002":
    "The data is already in. There are answers in the video and in the next training session.",
  "postmatch-locker.line.003":
    "Hold on to the feeling. Tomorrow we turn every move into a better decision.",
  "#postmatch-press": "Post-match press conference",
  "postmatch-press.line.001":
    "Lights on, recorders on the table and dozens of questions waiting for one sentence.",
  "postmatch-press.line.002": "How do you read the result, and what changes for the next match?",
  "postmatch-press.line.003":
    "I answer for the decisions. We will look at it with no excuses and come back stronger.",
  "postmatch-press.line.004":
    "The last flash goes off. The night ends, but the season is still open.",
  "#injury-blow": "The star is injured",
  "injury-blow.line.001": "The scan confirmed it. Out for six weeks, at best.",
  "injury-blow.line.002": "Nobody replaces him alone. We will replace him with four.",
  "injury-blow.line.003": "The group will cover. Just tell us how you want it.",
  "#winstreak": "Winning streak",
  "winstreak.line.001": "Three, four, five matches. The city talks of nothing but the team.",
  "winstreak.line.002": "It is the club's best spell in years. What is the secret?",
  "winstreak.line.003": "Dull, repetitive work, every day, away from the spotlight.",
  "#comeback": "Historic comeback",
  "comeback.line.001": "It was lost. It ended in a party in the last few minutes.",
  "comeback.line.002": "Nobody believed in us, coach.",
  "comeback.line.003": "We believed. That is what matters.",
  "#badloss": "A painful defeat",
  "badloss.line.001": "The dressing room is silent. Only the sound of a shower in the background.",
  "badloss.line.002": "It is my fault. The answer belongs to all of us, in the next one.",
  "badloss.line.003": "We will give that answer.",
  "#sackrisk": "Emergency meeting",
  "sackrisk.line.001": "I can't hold back the pressure much longer.",
  "sackrisk.line.002": "Give me three matches. You will see a different team.",
  "sackrisk.line.003": "Three. Not one more.",
  "#promotion": "Promotion secured",
  "promotion.line.001": "Fans on the pitch, giant flags and the longest final whistle of the year.",
  "promotion.line.002": "We're going up! We're going up!",
  "promotion.line.003": "Now the hard part begins: staying up there.",
  "#farewell": "Farewell",
  "farewell.line.001": "Suitcases in the corridor. The crest stays; the coach moves on.",
  "farewell.line.002": "Thank you for everything. This club taught me more than I taught it.",
  "farewell.line.003": "Come back any time, coach.",
  "#cup-draw": "The cup draw",
  "cup-draw.line.001": "Little balls spin in the glass bowl. The whole room holds its breath.",
  "cup-draw.line.002": "And your team's opponent in the next round is...",
  "cup-draw.line.003": "Whoever it is, we study them and we face them. A cup is a game of details.",
  "cup-draw.line.004": "I will ask for the videos of their last five matches.",
  "#press-defeat": "Press conference after the defeat",
  "press-defeat.line.001": "A cramped room, microphones on, nobody smiling.",
  "press-defeat.line.002": "The team created nothing. Did you get the line-up wrong?",
  "press-defeat.line.003":
    "The responsibility is mine. Early tomorrow we are on the pitch putting it right.",
  "press-defeat.line.004": "Has the board guaranteed your job?",
  "press-defeat.line.005": "My job is guaranteed by winning. That is what I intend to do.",
  "#renewal": "A new contract",
  "renewal.line.001": "The board approved it unanimously. We want you here for longer.",
  "renewal.line.002": "I accept, but I want to decide the signings in the next window.",
  "renewal.line.003": "Done. Sign here and let's raise a glass.",
  "renewal.line.004": "Flashes, a handshake and a pen worth a whole season.",
  "#idol-farewell": "The idol says goodbye",
  "idol-farewell.line.001": "A full stadium for a Tuesday friendly. They all came for one man.",
  "idol-farewell.line.002": "Twelve years. I will miss the smell of the wet grass.",
  "idol-farewell.line.003": "Forever! Forever!",
  "idol-farewell.line.004":
    "The shirt leaves the pitch, but the standard he set stays in the dressing room.",
  "#title-night": "Title night",
  "title-night.line.001": "Confetti in the air, the pitch disappears under the party.",
  "title-night.line.002": "Coach, this cup is yours too. Come up here with us.",
  "title-night.line.003":
    "It belongs to everyone. From the kit man to the fan who came in the rain.",
  "title-night.line.004": "Champions! Champions!",
  "title-night.line.005": "The cup goes up. The city will not sleep tonight.",
  "#derby-week": "Derby week",
  "derby-week.line.001":
    "The city woke up divided. Flags in the windows, banners on the lamp posts.",
  "derby-week.line.002": "Coach, this one is worth three.",
  "derby-week.line.003": "It is worth one. But we play as if it were worth the whole season.",
  "derby-week.line.004": "Man-to-man marking on set pieces. They live off those.",
  "#youth-debut": "The academy kid's debut",
  "youth-debut.line.001": "He has trained with the first team since he was fifteen. He is ready.",
  "youth-debut.line.002": "Kid, play it your way. If you make a mistake, the mistake is mine.",
  "youth-debut.line.003": "His number comes up on the board. The stadium gets to its feet.",
  "#season-kickoff": "The season opens",
  "season-kickoff.line.001":
    "The first Monday of the season. A new fixture list taped to the dressing room wall.",
  "season-kickoff.line.002":
    "The budget is approved and this is the squad. There is one target: fight at the top.",
  "season-kickoff.line.003": "My group will run for every point. It starts today, no excuses.",
  "season-kickoff.line.004":
    "Coach, the squad is with you. We go in together and we come out together.",
  "season-kickoff.line.005":
    "The whistle of the first round has not even blown, and the city is already dreaming.",
  "#crisis-meeting": "A run without a win",
  "crisis-meeting.line.001":
    "Four matches without a win. The boardroom corridor is quieter than usual.",
  "crisis-meeting.line.002": "The fans are restless and so am I. What is going on in there?",
  "crisis-meeting.line.003":
    "The model is right, the execution comes and goes. I ask for patience and one change in the squad.",
  "crisis-meeting.line.004": "Patience costs points. Show me a reaction in the next two matches.",
  "crisis-meeting.line.005": "The president's phone never stops. The next round decides the mood.",
  "#ultimatum": "The ultimatum",
  "ultimatum.line.001":
    "A meeting called in a hurry. On the table, only water and a sheet of results.",
  "ultimatum.line.002":
    "I won't pretend: your job is at risk. Three matches. That is what I can hold.",
  "ultimatum.line.003":
    "Three matches are enough. I will give you back a team that convinces, not one that only wins.",
  "ultimatum.line.004": "I want to win. We can discuss the rest later.",
  "ultimatum.line.005": "Leaving the room, one thing is certain: a defeat now costs the job.",
  "#captain-split": "A split in the dressing room",
  "captain-split.line.001":
    "Training ends early. The captain asks to speak, and it is not about tactics.",
  "captain-split.line.002":
    "With all due respect, coach: the group can't stand training one thing and playing another.",
  "captain-split.line.003": "Say it to my face, then. What do you want to change?",
  "captain-split.line.004":
    "Less rotation, more demands on whoever makes mistakes. A pecking order is earned, but it has to be kept.",
  "captain-split.line.005":
    "He speaks for half of them. The other half thinks he exaggerates. You decide.",
  "#dressing-unity": "The group closes ranks",
  "dressing-unity.line.001": "Door locked, phones away. Just the group, a ball and the truth.",
  "dressing-unity.line.002": "From here on, my mistake is our mistake. Nobody plays alone.",
  "dressing-unity.line.003":
    "If we go down, we go down together. If we go up, we go up together. Deal?",
  "dressing-unity.line.004": "You can hear it from outside: a single shout, forty voices at once.",
  "dressing-unity.line.005": "Teams like this don't need a speech. They need results.",
  "#mind-games": "War of words",
  "mind-games.line.001":
    "The rival coach said your team only knows how to defend. What is your answer?",
  "mind-games.line.002":
    "I answer on Saturday, on the pitch, with the ball rolling. Provocation doesn't score goals.",
  "mind-games.line.003": "But the fans want an answer now...",
  "mind-games.line.004": "The fans want a win. And that is what I will give them.",
  "mind-games.line.005": "The headline comes out anyway. The derby gains one more chapter.",
  "#captain-injury": "The captain goes down",
  "captain-injury.line.001":
    "He twists his knee on his own, with no contact. The whole stadium knows at once.",
  "captain-injury.line.002": "It is not the worst case, but he is out for eight weeks. At least.",
  "captain-injury.line.003":
    "The armband goes to the vice-captain. And the group plays for him until he is back.",
  "captain-injury.line.004": "Promise me one thing, coach: when I come back, this team is better.",
  "#academy-gem": "An academy gem",
  "academy-gem.line.001":
    "Sixteen years old, two good feet and the head of a veteran. I have never seen anything like it.",
  "academy-gem.line.002":
    "Is his body ready for the first team? Or are we going to burn the kid out?",
  "academy-gem.line.003":
    "Controlled minutes, protection from the staff and patience. You don't rush a gem.",
  "academy-gem.line.004":
    "On the way out, the kid looks at the main pitch as if he were looking at the future.",
  "#transfer-saga": "The window saga",
  "transfer-saga.line.001":
    "The big club came back with a higher offer. My player wants to listen. Today.",
  "transfer-saga.line.002":
    "Offers go to the board. The one who decides whether the team needs him is me.",
  "transfer-saga.line.003":
    "The figure is tempting, but a drop in performance costs more than any sale.",
  "transfer-saga.line.004":
    "Hold on to him until December. After that, if it is good for both sides, we talk.",
  "transfer-saga.line.005": "The window closes in days. The phone never stops ringing.",
  "#deadline-day": "Deadline day",
  "deadline-day.line.001":
    "A clock on the wall, contracts everywhere and three phones ringing at once.",
  "deadline-day.line.002": "Two hours left. Sign now or he goes to the rival.",
  "deadline-day.line.003":
    "Come on, president. Whoever signs in a panic signs badly, but not signing is worse.",
  "deadline-day.line.004": "Done. The papers have gone. Now it is up to him.",
  "deadline-day.line.005":
    "The window is closed. The squad you have is the squad that takes you to the end.",
  "#cup-final-eve": "The eve of the final",
  "cup-final-eve.line.001": "A silent hotel, lights out early. Tomorrow is the match of the year.",
  "cup-final-eve.line.002": "Nobody here got this far by chance, coach.",
  "cup-final-eve.line.003": "Sleep. Finals are won rested, not nervous.",
  "cup-final-eve.line.004":
    "The captain stays ten more minutes, looking at the cup in a TV advert.",
  "#relegation-fight": "Fighting the drop",
  "relegation-fight.line.001":
    "The table shows the team in the relegation zone. The tactics board shows the way out.",
  "relegation-fight.line.002": "Six points to play for. We need four. The next two are at home.",
  "relegation-fight.line.003": "At home we attack, away we bite. Every point is a final.",
  "relegation-fight.line.004": "Count on it. This group is not going down.",
  "#sacking-night": "The sacking",
  "sacking-night.line.001":
    "An official statement on the website, at midnight. Two lines and a cold thank you.",
  "sacking-night.line.002":
    "The decision is made. Nothing personal: it is football, it is results.",
  "sacking-night.line.003": "I leave with my head held high. I gave everything I had, every day.",
  "sacking-night.line.004":
    "At the training centre gate, a small group applauds. Few, but sincere.",
  "sacking-night.line.005": "The cycle ends. The career does not.",
  "#job-interview": "Job interview",
  "job-interview.line.001": "Why you, and why now?",
  "job-interview.line.002":
    "Because I build teams that compete in every match. Give me the squad and the window.",
  "job-interview.line.003": "The fans here are demanding. And their patience is short.",
  "job-interview.line.004": "Patience is earned with wins. Wins are earned with work.",
  "#rebuild-day-one": "First day of the rebuild",
  "rebuild-day-one.line.001": "Other gates, another crest, the same drive.",
  "rebuild-day-one.line.002": "Welcome, coach. The group needed someone with your history.",
  "rebuild-day-one.line.003":
    "I leave my history at the door. Here everything starts from zero, with you.",
  "rebuild-day-one.line.004":
    "The first training session starts in an hour. The new era starts now.",
  "#legend-retirement": "The idol retires",
  "legend-retirement.line.001":
    "One last lap of the pitch, boots in hand, the shirt soaked for the last time.",
  "legend-retirement.line.002":
    "Twenty years ago I came in here as a kid. I leave as a man made by this club.",
  "legend-retirement.line.003": "His name echoes for ten minutes without a break.",
  "legend-retirement.line.004":
    "Retire the shirt? No. It waits for the next one who deserves it as much as he did.",
  "legend-retirement.line.005": "Legends don't say goodbye. They become statues.",
  "#unbeatable-run": "An unstoppable run",
  "unbeatable-run.line.001":
    "Six wins in a row. The dressing room smells of confidence, and of superstition.",
  "unbeatable-run.line.002": "Nobody changes a thing. Same song, same chair, same banter.",
  "unbeatable-run.line.003":
    "A streak doesn't win titles. You win by treating the seventh as if it were the first.",
  "unbeatable-run.line.004": "Saturday's mosaic is already done: SIX AND COUNTING.",
  "#captain-100": "A hundred matches as captain",
  "captain-100.line.001":
    "A hundred times with the armband on. A hundred times the first out of the tunnel.",
  "captain-100.line.002": "I don't count matches. I count the times this crest saved me.",
  "captain-100.line.003":
    "A hundred! A hundred! A hundred! The silver plaque waits in the centre circle.",
  "captain-100.line.004":
    "A captain is not the one who shouts loudest. It is the one the others follow in the dark.",
  "#injury-crisis": "A full treatment room",
  "injury-crisis.line.001":
    "Three injured, two at their limit. The GPS has been screaming for two weeks.",
  "injury-crisis.line.002": "Then we rotate. I would rather rest them today than cry in May.",
  "injury-crisis.line.003": "The academy has two ready. Time to see what they are made of.",
  "injury-crisis.line.004":
    "A crisis for some, an open door for others. Football loves this script.",
  "#fan-fury": "Fury in the stands",
  "fan-fury.line.001":
    "White sheets in the end stand. The match finishes under a chant nobody wanted to hear.",
  "fan-fury.line.002": "Shame! Shame! This team doesn't sweat for the shirt!",
  "fan-fury.line.003": "I listen to the fans. And this time the fans are right.",
  "fan-fury.line.004":
    "They will let me know in training, in the match, in the street. I accept the pressure. Wednesday decides it: either we answer, or the final whistle comes for me.",
  "#board-pleased": "A satisfied board",
  "board-pleased.line.001":
    "The numbers have changed colour. The board is smiling in meetings again.",
  "board-pleased.line.002": "Good. Now let me turn smiles into planning.",
  "board-pleased.line.003": "Credit in the bank: the most valuable words in football after goal.",
  "board-pleased.line.004": "Bring me the list of signings. This time, the safe opens first.",
  "#empty-seats": "Empty seats",
  "empty-seats.line.001": "Forty per cent full. Expensive tickets silenced the party.",
  "empty-seats.line.002": "Love for the club I have. What I don't have is money to spare.",
  "empty-seats.line.003": "Income matters. A full house matters even more.",
  "empty-seats.line.004":
    "Give me full stands and I will pay you back in points. Football is an exchange.",
  "#training-warmup": "Warm-up",
  "training-warmup.line.001": "Six in the morning. Cones laid out, dew still on the grass.",
  "training-warmup.line.002": "Full group. Two on a reduced load.",
  "training-warmup.line.003": "Start light. I want everyone in one piece on Sunday.",
  "#training-tactics": "Tactical work",
  "training-tactics.line.001": "A high line, shortening the pitch. We get the ball back quickly.",
  "training-tactics.line.002": "And if they play long on the counter?",
  "training-tactics.line.003":
    "Then the fastest centre-back covers and the full-back tucks inside.",
  "training-tactics.line.004": "Rehearsed. We repeat it ten more times until it becomes a habit.",
  "#training-finishing": "Finishing",
  "training-finishing.line.001":
    "Ball after ball across the box. The goalkeeper complains about the pace.",
  "training-finishing.line.002": "Shoot with your standing foot firm. Placement before power.",
  "training-finishing.line.003": "If Sunday is like this, we win easily.",
  "#training-gym": "Gym and recovery",
  "training-gym.line.001": "Controlled loads. Two players are back from injury this week.",
  "training-gym.line.002": "No rush. I would rather lose a match than lose a player.",
  "#training-talk": "One-to-one talk",
  "training-talk.line.001": "I know you want to play more. I need you ready when I call.",
  "training-talk.line.002": "I am. I just want my chance.",
  "training-talk.line.003": "It will come. Keep training like this.",

  // What the press and the coach say in an interview, by its subject and by the answer.
  "#career-interview-routine": "Next match",
  "interview.routine.open":
    "Season {season}, round {round}. The microphones are on before the next match.",
  "#career-interview-derby": "Before the derby",
  "interview.derby.open": "Season {season}, round {round}. A historic rival is the next opponent.",
  "#career-interview-defeat": "After the defeat",
  "interview.defeat.open": "Season {season}, round {round}. Last result: {ours}-{theirs}.",
  "#career-interview-title": "After the title",
  "interview.title.open":
    "Season {season}, round {round}. A recent trophy sets the tone of the press conference.",
  "#career-interview-signing": "Presenting a signing",
  "interview.signing.open": "Season {season}, round {round}. A new signing meets the press.",
  "#career-interview-unhappy": "Unhappy player",
  "interview.unhappy.open":
    "Season {season}, round {round}. A complaint from the dressing room has reached the press.",
  "#career-interview-crisis": "Internal crisis",
  "interview.crisis.open":
    "Season {season}, round {round}. The pressure and the mood in the dressing room are on the agenda.",
  "#career-interview-continental": "Continental final",
  "interview.continental.open":
    "Season {season}, round {round}. A place in the continental final brings the whole press here.",
  "#career-interview-streak": "Winning run",
  "interview.streak.open": "Season {season}, round {round}. Current run: {streak} wins.",
  "#career-interview-sacking": "Risk of the sack",
  "interview.sacking.open":
    "Season {season}, round {round}. The board demands results to keep the coach.",
  "#career-interview-renewal": "Contract renewal",
  "interview.renewal.open": "Season {season}, round {round}. A contract is the subject of the day.",
  "interview.routine.ask": "{coach}, what is the plan for the next match?",
  "interview.derby.ask":
    "The city is waiting for the derby. Are you going in to win, or do you fear the pressure of the rivalry?",
  "interview.defeat.ask":
    "{club} lost {theirs}-{ours} to {opponent}. Who takes the responsibility?",
  "interview.title.ask":
    "After the title, what does this group mean to the club, and what comes next?",
  "interview.signing.ask":
    "{player} arrives with high expectations. What will his role be in your project?",
  "interview.signing.ask.any":
    "The new signing arrives with high expectations. What will his role be in your project?",
  "interview.unhappy.ask":
    "{player} has shown he is unhappy. Have you lost control of the dressing room?",
  "interview.unhappy.ask.any":
    "A player has shown he is unhappy. Have you lost control of the dressing room?",
  "interview.crisis.ask":
    "The pressure is at {pressure} and the mood is a worry. How do you intend to win back the group and the stands?",
  "interview.continental.ask":
    "The club is in the continental final. How do you balance courage and responsibility in the biggest match of the season?",
  "interview.streak.ask":
    "That is {streak} wins in a row. Is this your best work, or can the team still grow?",
  "interview.sacking.ask":
    "The board is discussing your future. Do you still have the support of the squad?",
  "interview.renewal.ask":
    "{player} and the continuity of the project are on the agenda. Should the club favour renewal or change?",
  "interview.renewal.ask.any":
    "The squad and the continuity of the project are on the agenda. Should the club favour renewal or change?",
  "interview.decide": "{coach} decides how to answer.",
  "interview.provoke": "Provoke and accept the challenge",
  "interview.provoke.hint":
    "Lifts the team in good times; raises the demands and can divide the fans in a crisis.",
  "interview.protect": "Protect the group",
  "interview.protect.hint": "Builds the players' trust and takes the responsibility in public.",
  "interview.discipline": "Demand responsibility",
  "interview.discipline.hint":
    "Pleases the board; the group reacts according to its bond with the coach.",
  "interview.tactical": "Explain the game plan",
  "interview.tactical.hint": "Eases the tension with a concrete reading of the performance.",
  "interview.youth": "Defend room for young players",
  "interview.youth.hint": "Strengthens your identity with the academy and raises hopes of chances.",
  "interview.diplomatic": "Make peace with press and fans",
  "interview.diplomatic.hint": "Improves the bond with the board and calms the reaction.",
  "interview.provoke.said":
    "We go in to impose our game. I respect the opponent, but I don't hide our ambition. You can demand courage from this team.",
  "interview.provoke.hard.said":
    "I accept the criticism. I still believe in our work and I want the answer on the pitch. Whoever writes us off will have to wait for the next match.",
  "interview.protect.said":
    "The responsibility is mine. The players work every day and they will have my support. What we need to correct will be dealt with inside the club.",
  "interview.protect.player.said":
    "The responsibility is mine. I will listen to {player} in private and protect the group. One person will not carry the club's situation alone.",
  "interview.discipline.said":
    "The support is there, but commitment is not optional. We will demand every detail in training, and everyone will answer for what they give the group.",
  "interview.discipline.player.said":
    "{player} is important, but he has to do what the group demands. Everyone will have clear standards, work and responsibility.",
  "interview.tactical.high.said":
    "We want to win the ball back early and attack with more people. The focus will be positioning, decisions and continuity, in a {formation}.",
  "interview.tactical.low.said":
    "We want to close the spaces and choose when to speed up. The focus will be positioning, decisions and continuity, in a {formation}.",
  "interview.tactical.even.said":
    "We want to balance protection and creation. The focus will be positioning, decisions and continuity, in a {formation}.",
  "interview.youth.said":
    "I will not close the door on those who come from the academy. The chance has to come with work and protection. Development is part of this project.",
  "interview.diplomatic.said":
    "I understand what the fans expect and why the press asks. We will talk, correct what we must and work with the board. The club needs trust and a concrete answer.",
  "interview.reply":
    "The statement will be felt in the club. We will see how that commitment looks on the pitch.",
  "interview.reply.provoke":
    "That statement raises the expectations. The fans will hold you to it in the very next match.",
  "interview.reply.protect":
    "The players heard you defend them. Now everyone waits for the team's answer.",
  "interview.end":
    "The group, the board and the fans keep the message. The coach's identity begins to reflect his decisions.",
  "interview.end.provoke":
    "The interview divides opinion and raises the demands. This choice becomes part of the coach's story.",
};

export default words;
