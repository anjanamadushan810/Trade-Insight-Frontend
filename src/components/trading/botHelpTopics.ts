import type { HelpTopic } from "@/components/trading/BotHelpModal";

export const BOT_HELP_TOPICS: Record<string, HelpTopic> = {
  recoveryLadder: {
    title: "Smart Recovery & Max Steps Guide",
    subtitle: "How Cumulative Break-Even Martingale, Multiplier, and $5,000 Safety Caps protect your balance.",
    exampleTitle: "Example: Base $1.00 · Digit ODD (+95% payout) · Suggested ×2.06 · Max Steps = 4",
    exampleStream: [
      { label: "Start $1.00 -> LOST", tone: "danger" },
      { label: "L1: $2.06 -> LOST", tone: "danger" },
      { label: "L2: $4.23 -> LOST", tone: "danger" },
      { label: "L3: $8.68 -> WON (+$8.25)", tone: "profit" },
      { label: "Net +$0.96 -> Reset $1.00", tone: "accent" },
    ],
    cards: [
      {
        title: "Cumulative Recovery Math",
        badge: "Auto-Match",
        tone: "profit",
        bullets: [
          "Formula: (Cumulative Loss + Base Target Profit) / Payout Rate.",
          "Differs (+9.6%) needs ~×11.42; Over 1 (+22%) needs ~×5.55; Even/Odd (+95%) needs ~×2.06.",
          "1 single win at any recovery step covers ALL prior losses in that streak plus your base profit.",
        ],
        footer: "Always keep Auto-Match enabled if you want 1 win to fully recover.",
      },
      {
        title: "Max Recovery Steps Safety Cap",
        badge: "$5k Guard",
        tone: "accent",
        bullets: [
          "Hard-capped by Deriv's $5,000 maximum stake per contract.",
          "Once losses pass Max Recovery Steps, stake safely resets back to Base Stake (or stops) so one extreme streak cannot drain your whole account.",
          "Anti-Martingale scales stake UP on wins instead, keeping loss risk at Base Stake.",
        ],
      },
    ],
    tip: "Keep Max Recovery Steps between 4–7 on live accounts and set a realistic Session Stop Loss.",
  },

  patternFamilies: {
    title: "Strategy Vault — Complete Beginner Guide (Pattern Trigger Bot)",
    subtitle: "Teach the bot YOUR exact secret code (like OOOOO, LLL, FFF, or DD) and make it wait patiently until live ticks spell that code!",
    simpleAnalogy:
      "Imagine playing 'Simon Says' with the market! Instead of trading blindly every second, you give Strategy Vault a secret code — like 'wait until 5 Even digits appear in a row (EEEEE), THEN bet Odd!' As each live tick arrives, you watch the boxes in Target Pattern Lock turn Green one by one (1/5... 2/5... 5/5 -> FIRE!).",
    visualKey: "strategy-vault",
    walkthroughSteps: [
      {
        step: "STEP 1",
        title: "Pick Your Strategy Family & Trade Direction (Zone ③)",
        detail:
          "Choose one of 4 tabs: Odd/Even (pick Digit ODD or Digit EVEN), Over/Under (pick Over or Under + digit barrier 0–9), Rise/Fall (Only Rise or Only Fall), or Differs.",
      },
      {
        step: "STEP 2",
        title: "Type or Tap Your Trigger Pattern (Zone ④)",
        detail:
          "Tap buttons like +O / +E, +L / +H, +R / +F, or click a quick preset like OOOOO or DD. Want nonstop trading without waiting for a pattern? Click 'Clear' / 'Instant'!",
      },
      {
        step: "STEP 3",
        title: "Choose Fresh Reset (Safe) vs Sliding Streak (Zone ④)",
        detail:
          "Fresh Reset (recommended) starts counting 0/N fresh after every trade so one long streak never triggers 6 losing trades in a row. Sliding Streak fires on every overlapping tick during a streak.",
      },
      {
        step: "STEP 4",
        title: "Set Market, Ticks, Stake, TP/SL & Recovery, then Launch (Zone ⑤)",
        detail:
          "Select Market Index, Tick Duration (1T–5T), Base Stake ($0.35+), Target ($35), Stop Loss ($10), and Martingale / Same Stake / Anti-Mart. Press Launch!",
      },
    ],
    buttonGlossary: [
      {
        term: "Odd / Even (O / E Tokens)",
        badge: "50% · +95%",
        meaning:
          "Every live tick turns into O (1,3,5,7,9) or E (0,2,4,6,8). Example: set Contract = Digit EVEN and Pattern = OOOOO to bet Even only after 5 Odds in a row!",
        example: "Stream ...O O O O O -> Matches 5/5 -> Fires Digit EVEN!",
      },
      {
        term: "Over / Under (L / H Tokens)",
        badge: "Barrier Pattern",
        meaning:
          "L = Low digit (<= barrier on Over, < barrier on Under). H = High digit (> barrier on Over, >= barrier on Under). Wait for LLL before betting Over!",
        example: "Over 4 with LLL -> waits for 3 digits <=4 (like 1, 3, 0) -> Fires Over 4!",
      },
      {
        term: "Rise / Fall (R / F Tokens)",
        badge: "Spot Momentum",
        meaning:
          "R = price went UP compared to the tick before it. F = price went DOWN. Great for catching reversals (FFF -> Only Rise) or trend riders (RRR -> Only Rise).",
        example: "Pattern FFF -> waits for 3 downward ticks -> Fires CALL!",
      },
      {
        term: "Differs Auto-Repeat (DD / DDD)",
        badge: "Smart Repeat",
        meaning:
          "Instead of locking onto one fixed digit, DD watches for ANY digit repeating 2 times in a row (like 7→7 or 4→4) and immediately fires Digit Differs on THAT exact digit!",
        example: "Live digits 2, 9, 4, 4 -> DD matches -> Fires Digit Differs 4!",
      },
      {
        term: "Fresh Reset vs Sliding Streak",
        badge: "Click ? Inside Card",
        meaning:
          "On stream E1..E6 with pattern EEE: Fresh Reset fires on E3 (loses on E4) and resets to 0/3, skipping E5 & E6. Sliding Streak fires again on E4, E5, and E6.",
        example: "Fresh Reset protects balance on crazy 10-tick streaks!",
      },
      {
        term: "Target Pattern Lock & Instant Mode",
        badge: "Zone ①",
        meaning:
          "Shows green locked boxes filling up toward your pattern in real time. Leave pattern blank ('Instant') to fire steadily every 2.2 seconds without waiting.",
        example: "2 / 3 Locked means 2 matching ticks landed; needs 1 more!",
      },
    ],
    exampleTitle: "Example Triggers Across All 4 Tabs (Watch Green Slots Fill Up!)",
    exampleStream: [
      { label: "Odd/Even: OOOOO -> Fires Digit EVEN", tone: "accent" },
      { label: "Over/Under (4): LLL [1,3,0] -> Fires Over 4", tone: "profit" },
      { label: "Rise/Fall: FFF -> Fires Rise (CALL)", tone: "accent" },
      { label: "Differs: DD [7 -> 7] -> Fires Differs 7", tone: "profit" },
    ],
    cards: [
      {
        title: "Pause / Resume Anytime Without Losing Your Run",
        badge: "Full Control",
        tone: "accent",
        bullets: [
          "While SCANNING LIVE, you can click Pause to temporarily freeze matching, then Resume cleanly from fresh ticks.",
          "While active or paused, Strategy, Pattern, Stake, and TP/SL lock safely so settings never clash mid-run.",
        ],
      },
      {
        title: "Stop/Finish Auto-Reset & Max Step Safety",
        badge: "Protected",
        tone: "profit",
        bullets: [
          "Once Target Profit or Stop Loss stops the engine (or when you click Stop), TP & SL automatically reset to defaults ($35 / $10) for the next session.",
          "Exceeding Max Recovery Steps safely drops stake back to Base Stake instead of climbing toward $5,000.",
        ],
      },
    ],
    safetyRules: [
      "Keep 'Fresh Reset (Safe)' turned ON unless you specifically want aggressive recovery on every trailing tick.",
      "Long patterns like OOOOOO (6+ letters) are rare and may wait minutes before firing; 2–4 letter patterns (OO, EEE, LLL, DD) trigger much more frequently.",
      "Never use 'D' alone for Differs — use 'DD' (2× repeat) or 'DDD' (3× repeat), or type exact digits like '00'.",
    ],
    tip: "Beginners: pick Odd / Even -> Digit EVEN, pattern 'OOO', Fresh Reset (Safe), Base Stake $0.35, and press Launch to watch the green lock boxes fill in real time!",
  },

  digitPulse: {
    title: "Digit Pulse — Complete Beginner Guide",
    subtitle: "Think of Digit Pulse like an X-ray scanner for the last digit (0–9) of every live price tick — plus an Auto Bot and 1-Click Pad.",
    simpleAnalogy:
      "Imagine watching a digital scoreboard where prices jump every 1 second (like 2619.83 → 2620.17 → 2619.94). Look ONLY at the very last number on the right (3, 7, 4). Digit Pulse collects the last 25 to 1,000 ticks, draws 10 bars for digits 0–9, shows you in Green which number came out the MOST (Hot 🔥) and in Red which number came out the LEAST (Cold ❄️), and lets you trade with 1 click OR turn on Auto Bot!",
    visualKey: "digit-pulse",
    walkthroughSteps: [
      {
        step: "STEP 1",
        title: "Pick a Market & Tick Window (Zone ①)",
        detail:
          "Choose a market from the dropdown (e.g. Volatility 100 (1s) moves every 1 second). Then click 25, 50, 100, 500, or 1000 — this tells Digit Pulse how many recent ticks to look back at (100 is great for most traders).",
      },
      {
        step: "STEP 2",
        title: "Read the Hot & Cold Bars (Zone ② & ③)",
        detail:
          "In a normal 100 ticks, each digit 0–9 appears around 10% of the time. Green Bar = Hot digit (coming often, e.g. 16%). Red Bar = Cold digit (rarely appearing right now, e.g. 4%). Check the Even/Odd and Over/Under bars below to see which side is stronger.",
      },
      {
        step: "STEP 3",
        title: "Pick Your Target Digit (0–9)",
        detail:
          "Click any 0–9 box under the bars (or type it into Target Digit). Example: if Digit 7 is Cold (Red, 4%), clicking 7 sets Target Digit = 7 for both Over/Under and Differs/Matches.",
      },
      {
        step: "STEP 4",
        title: "Trade Manually (Instant Click) OR Run Auto Bot (Zone ④)",
        detail:
          "Want to click yourself? Pick Instant Click, enter Stake ($1.00) and Ticks (1–10t), and click Over, Under, Even, Odd, Differs, or Matches. Want hands-free? Stay on Auto Bot, set Target Profit, Stop Loss, and On-Loss Recovery, then press Run Digit Pulse Bot!",
      },
    ],
    buttonGlossary: [
      {
        term: "Differs X (e.g. Differs 7)",
        badge: "90% Win · +9.6%",
        meaning:
          "You WIN if the next digit is ANY number EXCEPT 7 (0, 1, 2, 3, 4, 5, 6, 8, or 9 all win!). You ONLY lose if 7 lands.",
        example: "$1.00 Stake -> Wins +$0.10 profit (only 7 loses!).",
      },
      {
        term: "Matches X (e.g. Matches 3)",
        badge: "10% Win · +800%",
        meaning:
          "The opposite of Differs: you ONLY win if the exact digit 3 lands! Hard to hit, so payout is massive (~8× your stake).",
        example: "$1.00 Stake -> Wins +$8.00 profit if 3 lands.",
      },
      {
        term: "Over X / Under X",
        badge: "Digits Higher/Lower",
        meaning:
          "Over 2 wins if the digit is BIGGER than 2 (3,4,5,6,7,8,9 = 70% chance!). Under 7 wins if the digit is SMALLER than 7 (0,1,2,3,4,5,6 = 70% chance!). Note: Over 9 & Under 0 are disabled because no digit is >9 or <0.",
        example: "Over 2 with $1.00 -> Wins +$0.40 on digits 3–9.",
      },
      {
        term: "Even / Odd",
        badge: "50% Win · +95%",
        meaning:
          "Even wins on 0, 2, 4, 6, 8. Odd wins on 1, 3, 5, 7, 9. Almost doubles your money on every win!",
        example: "$1.00 Stake -> Wins +$0.95 profit.",
      },
      {
        term: "Tick Windows (25 – 1000)",
        badge: "Scanner Memory",
        meaning:
          "25 or 50 Ticks reacts super fast to sudden streaks. 100 Ticks is balanced. 500 or 1000 Ticks shows the big long-term average around 10%.",
        example: "Use 50–100 Ticks for quick Differs/Over trades.",
      },
      {
        term: "Auto Bot vs Instant Click",
        badge: "2 Modes",
        meaning:
          "Instant Click fires 1 trade whenever YOU press a button (Ticks only: 1–10t). Auto Bot runs automatically trade-after-trade on the server until Target Profit, Stop Loss, or you press Stop Bot (supports Rise/Fall in Seconds/Minutes too!).",
        example: "TP $10 / SL $10 resets back to $10 safely when stopped.",
      },
    ],
    exampleTitle: "Real Money Walkthrough: $1.00 Base · Differs 7 (+9.6%) · What Happens on Win vs Loss",
    exampleStream: [
      { label: "Pick Cold Digit 7 (4%)", tone: "accent" },
      { label: "Trade #1: $1.00 -> Digit 4 lands -> WIN +$0.10!", tone: "profit" },
      { label: "Trade #2: $1.00 -> Digit 7 lands -> LOST -$1.00", tone: "danger" },
      { label: "Auto Recovery (×11.42): $11.42 -> Digit 2 -> WIN +$1.10!", tone: "profit" },
      { label: "Loss Recovered + Net +$0.20 Profit!", tone: "accent" },
    ],
    cards: [
      {
        title: "Why Traders Watch Cold vs Hot Digits",
        badge: "Strategy Tip",
        tone: "profit",
        bullets: [
          "If a digit is Cold (Red, e.g. 2%–5%), some traders play Differs on it expecting it to stay rare, while others play Matches/Over expecting a rebound toward 10%.",
          "If Even hits 60%+ in the bottom bar or you see '5x EVEN', you can quickly see momentum without doing mental math.",
        ],
      },
      {
        title: "Session P/L, All-Time HUD & Trade Journal",
        badge: "Tracking",
        tone: "accent",
        bullets: [
          "Top right HUD tracks both your current Session P/L and your lifetime All-Time Digit Pulse profit.",
          "Bottom Trade Journal records every trade under 'Digit Pulse Only' so it never mixes with your other bots unless you click 'All Bots'.",
        ],
      },
    ],
    safetyRules: [
      "Always practice in Demo / Sandbox mode first before switching to a Real Deriv account.",
      "Differs (+9.6%) needs a big ~×11.42 jump to recover 1 loss ($1 -> $11.42 -> $142 -> $1,765!). Start with small stakes ($0.35–$1.00) and keep Max Recovery Steps at 2–4.",
      "Never risk money without setting a Stop Loss you are comfortable losing in a single session.",
    ],
    tip: "Beginners: start with Demo account, pick 100 Ticks, click a low-percentage digit, and test 'Over 2' or 'Differs' with $0.35–$1.00 first!",
  },

  multiStrike: {
    title: "Multi-Market Strike — Complete Beginner Guide",
    subtitle: "Launch 1 to 10 digit trades across all synthetic markets at the exact same moment — either 1 basket at a time (Manual) or nonstop (Auto Run).",
    simpleAnalogy:
      "Imagine throwing 10 basketballs into 10 separate hoops at the exact same second instead of throwing 1 ball 10 times! If 8 hoops score (WIN) and 2 miss (LOSS), Multi-Market Strike locks the 8 winning hoops safely in Green ('✓ Won') and ONLY throws again at the 2 missed red hoops with a slightly bigger stake until ALL 10 score!",
    visualKey: "multi-strike",
    walkthroughSteps: [
      {
        step: "STEP 1",
        title: "Choose Which Markets to Include (Zone ①)",
        detail:
          "All 10 markets start checked (Vol 10–100 & 1s Vol 10–100). Tap any market card to turn it OFF or ON, or use 'All 10' / 'Clear'. Only checked markets will receive trades.",
      },
      {
        step: "STEP 2",
        title: "Pick Contract, Stake & Target Digit (Zone ③)",
        detail:
          "Choose Over, Under, Differs, or Matches. Set your Stake / Trade (e.g. $1.00) and tap a digit 0–9 (e.g. Over 2 gives ~70% win rate and +40% payout per win!).",
      },
      {
        step: "STEP 3",
        title: "Turn Cycle Recovery & Max Steps ON (Zone ④)",
        detail:
          "With Cycle Recovery ON, markets that WIN pause safely until the cycle finishes. Markets that LOSE re-trade in Round 2 with exact recovery math, capped by Max Steps / Market so one streak never drains your account.",
      },
      {
        step: "STEP 4",
        title: "Fire Manually OR Start Continuous Auto Run (Zone ⑤)",
        detail:
          "Manual fires 1 synchronized batch each time you press the Fire button (and pauses when all markets win). Switch to Auto Run to pick an interval (3s / 5s / 8s), set Target Profit & Stop Loss, and run cycle after cycle automatically!",
      },
    ],
    buttonGlossary: [
      {
        term: "Basket Cost vs Each Win Pays",
        badge: "Money Preview",
        meaning:
          "Basket Cost adds up the exact stake of ONLY the markets firing in the next round. Each Win Pays shows how much profit 1 market at base stake makes.",
        example: "10 markets × $1.00 on Over 2 = $10.00 cost · +$0.40 per win.",
      },
      {
        term: "Cycle Recovery Switch",
        badge: "Smart Shield",
        meaning:
          "Keeps winning markets paused (Green ✓ Won) while automatically scaling ONLY the lost markets using: (Market Cum Loss + Target Win) ÷ Payout.",
        example: "Vol 75 loses $1 on Over 2 (+40%) -> R2 stake becomes ($1+$0.40)÷0.40 = $3.50.",
      },
      {
        term: "Max Steps / Market ($5k Guard)",
        badge: "Safety Cap",
        meaning:
          "Maximum consecutive losses allowed on a single market before it safely resets back to Base Stake instead of escalating toward $5,000.",
        example: "Set Max Steps = 4 or 5 to cap single-market risk.",
      },
      {
        term: "Manual vs Auto Run",
        badge: "2 Modes",
        meaning:
          "Manual lets you fire 1 basket per click and stops at 'All markets won · Start new cycle'. Auto Run finishes a cycle, resets automatically, and launches the next cycle every 3s/5s/8s until Target Profit or Stop Loss!",
        example: "Auto Run TP $25 / SL $40 measures only Auto Run profit since pressing Start.",
      },
      {
        term: "Basket History & Last Basket",
        badge: "Live Ledger",
        meaning:
          "Shows every fired round (#1, #2...), how many markets won/lost (e.g. 8–2), total staked, and net profit for that exact basket.",
        example: "Great for watching a red round turn profitable in Round 2.",
      },
      {
        term: "Over / Under / Differs / Matches",
        badge: "4 Contracts",
        meaning:
          "Over 2 (digits 3–9 win, 70%), Under 7 (digits 0–6 win, 70%), Differs (any digit except X wins, 90%), Matches (exact digit X wins, +800%). Over 9 & Under 0 are blocked automatically.",
        example: "Beginners love Over 1 (+22%) or Over 2 (+40%).",
      },
    ],
    exampleTitle: "Real Money Walkthrough: 3 Markets Armed ($1.00 Base · Over 2 · +40% Payout · Cycle Recovery ON)",
    exampleStream: [
      { label: "R1: Fires 3 × $1.00 ($3.00 Cost)", tone: "neutral" },
      { label: "V100 ✓ (+$0.40) & R100 ✓ (+$0.40) -> Paused", tone: "profit" },
      { label: "V75 ✗ (-$1.00)", tone: "danger" },
      { label: "R2: Fires ONLY V75 @ $3.50", tone: "accent" },
      { label: "V75 WON (+$1.40) -> Cycle Net +$1.20 -> Reset!", tone: "profit" },
    ],
    cards: [
      {
        title: "Why Basket Cost Can Jump on Differs (+9.6%)",
        badge: "Important Math",
        tone: "accent",
        bullets: [
          "On Over 2 (+40%), 1 loss multiplies a single market by ~3.5x ($1 -> $3.50). On Differs (+9.6%), 1 loss multiplies by ~11.4x ($1 -> $11.42) to win back the full $1 + $0.10!",
          "Because Multi-Market Strike trades up to 10 markets at once, keep Base Stake small ($0.35–$1.00) when using 10 markets with Cycle Recovery.",
        ],
      },
      {
        title: "Locked Controls While Auto Run Is Active",
        badge: "Anti-Mix Guard",
        tone: "profit",
        bullets: [
          "While Auto Run is running, Market cards, Contract, Digit Barrier, Stake, and Cycle Recovery are locked so two contracts never mix mid-cycle.",
          "Click 'Stop Auto Run' anytime if you want to switch contract or digit.",
        ],
      },
    ],
    safetyRules: [
      "Remember total exposure = Number of Markets × Base Stake! 10 markets at $1 = $10 per basket (and higher if several markets recover together).",
      "Start in Demo / Sandbox mode with 3–5 markets and $0.35–$1.00 stake until you see how Cycle Recovery behaves.",
      "Keep Auto Run Target Profit / Stop Loss enabled so the bot stops automatically if multiple markets hit rare losing streaks at once.",
    ],
    tip: "Over 2 (+40%) or Under 7 (+40%) across 5–10 markets with Cycle Recovery ON and Max Steps = 4 is one of the smoothest ways to learn Multi-Market Strike!",
  },

  matrixGrid: {
    title: "Matrix Grid — Complete Beginner Guide",
    subtitle: "The super-clean 10-market Rise/Fall or Safe/High/Max Digits basket runner with built-in automatic cycle recovery.",
    simpleAnalogy:
      "Think of Matrix Grid like planting 10 seeds at the same time. Every seed that grows (WINS) gets put safely in a green basket ('✓ Won'). Any seed that fails (LOSES) turns Red and gets replanted in Round 2 with a bigger stake just big enough to pay back the lost seed AND earn its original profit. Once all 10 are Green, you collect your profit and can start a fresh cycle!",
    visualKey: "matrix-grid",
    walkthroughSteps: [
      {
        step: "STEP 1",
        title: "Select Markets in the 5×2 Grid (Zone ①)",
        detail:
          "All 10 Volatility indices start ON. Click any card to turn it OFF or ON, or click 'All' / 'None'. Fewer markets = smaller total Basket Cost.",
      },
      {
        step: "STEP 2",
        title: "Pick Rise/Fall OR Digits Mode (Zone ③)",
        detail:
          "Want simple up/down? Pick Rise/Fall and choose Rise (▲) or Fall (▼). Want high win rate digits? Pick Digits, choose Over/Under, and tap Safe (90% chance), High (80%), or Max (60%).",
      },
      {
        step: "STEP 3",
        title: "Set Your Stake Per Trade & Recovery Cap (Zone ④)",
        detail:
          "Use - / + to pick Stake Per Trade (e.g. $2.00). Keep Recovery ON and check Max Steps / Market (e.g. 4) so no single market can ever chase losses past your safety limit.",
      },
      {
        step: "STEP 4",
        title: "Fire Manually OR Flip Auto-Fire ON (Zone ⑤)",
        detail:
          "Press the big orange Fire button once to run Round 1, then press again to recover only the red cards. Or flip Auto-Fire ON (3s / 5s / 8s) and Matrix Grid automatically finishes the entire cycle until every armed market wins!",
      },
    ],
    buttonGlossary: [
      {
        term: "Rise/Fall (CALL / PUT)",
        badge: "50% · +85% Payout",
        meaning:
          "Rise wins if the next tick spot is HIGHER than entry. Fall wins if it is LOWER. Pays ~85% profit (+$1.70 on a $2 stake).",
        example: "$2 loses -> R2 recovery stake is ($2 + $1.70) ÷ 0.85 = $4.36 (x2.2).",
      },
      {
        term: "Digits: Safe / High / Max",
        badge: "90% / 80% / 60%",
        meaning:
          "Three simple presets with zero digit confusion: Safe = Over 0 / Under 9 (90% win, +7% payout). High = Over 1 / Under 8 (80% win, +22%). Max = Over 3 / Under 6 (60% win, +60%).",
        example: "Under 9 (Safe) wins on digits 0–8 (only 9 loses!).",
      },
      {
        term: "Green ✓ Won vs Red x2.2 Card",
        badge: "Visual Status",
        meaning:
          "Green card = won this cycle and paused safely (0 risk in Round 2). Red card = lost and waiting for recovery at the stake & multiplier badge shown.",
        example: "If 7 cards are Green and 3 are Red, Fire button only trades those 3!",
      },
      {
        term: "Recovery Switch & Max Steps / Market",
        badge: "$5k Safety Cap",
        meaning:
          "Automatically calculates exact break-even + profit stake after any market loses. Max Steps resets a market back to Base Stake if it exceeds your chosen limit.",
        example: "Digits Safe (+7%) jumps ~15x per loss — keep Max Steps at 2 or 3!",
      },
      {
        term: "Auto-Fire Switch (3s / 5s / 8s)",
        badge: "Auto Cycle",
        meaning:
          "Turning Auto-Fire ON fires Round 1 right away, then keeps firing ONLY unrecovered Red markets every 3s, 5s, or 8s until all armed markets turn Green (then Auto-Fire stops!).",
        example: "Great when you want 1 complete cycle to finish hands-free.",
      },
      {
        term: "All markets won · Start new cycle",
        badge: "Cycle Complete",
        meaning:
          "When all armed markets turn Green, the button turns Green too! Click it to clear the cycle and start a fresh Round 1 at Base Stake.",
        example: "History table below logs each basket's W–L and net profit.",
      },
    ],
    exampleTitle: "Real Money Walkthrough: Base $2.00 · Rise (+85% = +$1.70) across 10 Markets",
    exampleStream: [
      { label: "R1: 10 Markets × $2.00 ($20.00 Cost)", tone: "neutral" },
      { label: "7 Won (+$11.90) -> Green ✓ Paused", tone: "profit" },
      { label: "3 Lost (-$6.00) -> Red $4.36 (x2.2)", tone: "danger" },
      { label: "R2: Fires ONLY 3 Red × $4.36 ($13.08)", tone: "accent" },
      { label: "All 3 Win (+$11.12) -> Cycle Total +$17.02!", tone: "profit" },
    ],
    cards: [
      {
        title: "Rise/Fall vs Digits Safe — Which Should Beginners Pick?",
        badge: "Comparison",
        tone: "accent",
        bullets: [
          "Rise/Fall (+85%) only multiplies by ~2.2x after a loss ($2 -> $4.36 -> $9.49), so 3–4 recovery steps stay comfortable.",
          "Digits Safe (90% win, +7% payout) wins 9 out of 10 times immediately, BUT the rare 10% loss multiplies steeply (~15x: $2 -> $30.58 -> $467.43) — use smaller stakes ($0.35–$1.00) or pick High/Max!",
        ],
      },
      {
        title: "No Stop-Loss Clutter, But Built-In Locks",
        badge: "Clean UI",
        tone: "profit",
        bullets: [
          "Matrix Grid keeps only Stake + Recovery + Auto-Fire so you can launch in seconds.",
          "While Auto-Fire is active, Trade Type, Mode, Stake, and Markets stay locked so mid-cycle math never mixes.",
        ],
      },
    ],
    safetyRules: [
      "Always check 'Basket Cost' before clicking Fire: 10 markets × $2 = $20 upfront in Round 1.",
      "On Digits Safe (+7% payout), NEVER set Max Steps high unless you understand ~15x scaling ($2 -> $30.58 -> $467.43 -> $5,000 limit).",
      "Test in Demo / Sandbox mode first to watch how Green cards pause and Red cards recover.",
    ],
    tip: "Try Rise/Fall with $0.50–$1.00 Stake, Recovery ON, Max Steps = 4, and Auto-Fire (5s) in Demo to see a full 10-market cycle finish in 10–15 seconds!",
  },

  quickDigitPad: {
    title: "Quick Digit Pad — Complete Beginner Guide",
    subtitle: "Scan 12 Volatility markets or 5 Jump markets on one live heatmap — tap any cell to snipe immediately, or let Auto-Edge Bot hunt the best spot.",
    simpleAnalogy:
      "Imagine standing in front of 12 arcade scoreboards at once. Instead of opening 12 separate tabs, Quick Digit Pad puts ALL 12 markets and EVERY digit (0–9 + Even/Odd) into one glowing table! Green boxes show digits that almost never appear (great for Differs!), Red boxes show digits appearing like crazy (great for Matches!), and you can either tap a box yourself OR tell Auto Bot to shoot the best green/red box every few seconds!",
    visualKey: "quick-digit-pad",
    walkthroughSteps: [
      {
        step: "STEP 1",
        title: "Choose Market Group & Wait for Sync (Zone ①)",
        detail:
          "Pick 'Vol 10–100 & Bear/Bull (12)' or 'Jump Indices (5)'. Wait a few seconds until the indicator shows '12/12 Live' (cells wake up once 20+ ticks load).",
      },
      {
        step: "STEP 2",
        title: "Scan Green vs Red Cells OR Top Picks (Zone ① & ②)",
        detail:
          "Look at the 0–9 columns and EVEN%/ODD% columns. Playing Digit Differs? Look for the lowest Green number (like 4%). Playing Matches? Look for the hottest Red number (like 15%). Or check the 3 'Top Picks' pills at the top!",
      },
      {
        step: "STEP 3",
        title: "Set Stake, Window, TP/SL & Recovery (Zone ⑤)",
        detail:
          "Set Base Stake ($1.00), Analysis Window (100T is balanced), Target Profit ($25), Stop Loss ($25), and Max Recovery Steps (e.g. 3–4). Smart Recovery adjusts the exact multiplier automatically whether you click Differs (+9.6%), Even/Odd (+95%), or Matches (+800%).",
      },
      {
        step: "STEP 4",
        title: "Tap a Cell Manually OR Launch Auto-Edge Bot (Zone ③ & ④)",
        detail:
          "In Manual Mode: choose '1-Tap Buy' to fire instantly when clicking any table cell, or 'Select & Confirm' to preview before pressing Buy. In Auto Bot: pick Best Differs, Even/Odd, or Hot Matches and press Start Auto-Edge Bot!",
      },
    ],
    buttonGlossary: [
      {
        term: "Top Picks Radar",
        badge: "Instant Best Edge",
        meaning:
          "Finds the single coldest Differs digit, strongest Even/Odd bias, and hottest Matches digit across ALL 12 live markets automatically.",
        example: "Top Pick shows 'Vol 75 · Diff 8 (4%)' — click it once to trade!",
      },
      {
        term: "1-Tap Buy vs Select & Confirm",
        badge: "Manual Safety",
        meaning:
          "1-Tap Buy sends the trade immediately the millisecond you click a cell. Select & Confirm highlights the cell first so you can double-check before pressing Buy Manual Trade.",
        example: "Beginners: use Select & Confirm so you never misclick a cell!",
      },
      {
        term: "EVEN % / ODD % Columns",
        badge: "50% · +95%",
        meaning:
          "Clicking a market's EVEN % or ODD % cell places a Digit Even or Digit Odd trade on that market (~+95% payout) and uses +95% recovery math (×2.06) if Martingale is ON!",
        example: "Vol 100 (1s) shows ODD 59% -> click 59% to fire Digit Odd.",
      },
      {
        term: "Auto-Edge Target Modes",
        badge: "3 Sniper Modes",
        meaning:
          "Best Differs hunts the lowest % digit (+9.6%). Even / Odd hunts parity imbalance (+95%). Hot Matches hunts the highest % digit (+800%). Each mode stays strictly on its own contract!",
        example: "Speed: Fast (1.8s), Normal (2.4s), or Safe (4.0s).",
      },
      {
        term: "Analysis Window (50T / 100T / 250T)",
        badge: "Lookback",
        meaning:
          "Controls how many recent ticks calculate each % box in the table. 50T changes fast; 250T is steadier and less noisy.",
        example: "Trade Duration (1T / 2T / 3T) sets how many ticks each trade lasts.",
      },
      {
        term: "Max Recovery Steps Cap & Halt Banner",
        badge: "Account Guard",
        meaning:
          "If a losing streak exceeds Max Recovery Steps, stake safely resets back to Base Stake (never runs away to $5,000!). Reaching Target Profit or Stop Loss locks clicks until you press Start New Session.",
        example: "TP +$25 stops the pad automatically to protect your gains.",
      },
    ],
    exampleTitle: "Auto Sniper Example: Best Differs Mode Scanning 12 Live Markets ($1.00 Stake)",
    exampleStream: [
      { label: "Scans 100 Ticks × 12 Markets", tone: "neutral" },
      { label: "Finds Vol 75 Digit 8 @ 4% (Coldest!)", tone: "profit" },
      { label: "Fires Differs 8 (1T) · $1.00", tone: "accent" },
      { label: "Digit 3 lands -> WIN +$0.10!", tone: "profit" },
      { label: "Waits 2.4s Cooldown -> Next Best Snipe", tone: "neutral" },
    ],
    cards: [
      {
        title: "Differs vs Even/Odd vs Matches — Payout Difference",
        badge: "Know Your Odds",
        tone: "accent",
        bullets: [
          "Best Differs (+9.6%): Wins ~90% of the time, small profit per hit, big ~×11.42 recovery jump on loss.",
          "Even / Odd (+95%): Wins ~50% of the time, almost doubles stake, gentle ~×2.06 recovery jump.",
          "Hot Matches (+800%): Wins ~10% of the time, huge 8× payout, needs only ~×1.13 multiplier (often played Fixed or small steps!).",
        ],
      },
      {
        title: "Everything Logged Live",
        badge: "Activity + Journal",
        tone: "profit",
        bullets: [
          "Watch 'Activity Log' & 'Quick Snipes' on the bottom right, plus 'Quick Digit Pad Only' in the Trade Journal.",
          "Hitting Stop Loss or Target Profit pauses all clicks safely until you click 'Start New Session'.",
        ],
      },
    ],
    safetyRules: [
      "In Manual Mode, turn ON 'Select & Confirm Buy' while learning so a stray mouse click on the big grid doesn't fire an accidental trade.",
      "Do NOT mix Martingale streaks across Matches (+800%) and Differs (+9.6%) if you turn off Auto-Match Multiplier — keep Auto-Match ON!",
      "Always start with $0.35–$1.00 Base Stake in Demo / Sandbox mode before using real funds.",
    ],
    tip: "Try 'Vol 10–100 (12)' in Demo with 'Select & Confirm Buy', pick a bright Green Differs cell or >58% EVEN/ODD cell, and watch Quick Snipes track every hit!",
  },

  precisionStrike: {
    title: "Precision Strike — Complete Beginner Guide",
    subtitle: "A smart rotating sniper bot with 3-Stage Sequence Switching, Zigzag 7-Tick Scanning, and a Zero-Risk Virtual Hook Shield.",
    simpleAnalogy:
      "Imagine having a practice test player step onto the field BEFORE you spend real money! With Virtual Hook ON, Precision Strike plays invisible practice rounds first ($0 lost!). Only when the practice rounds lose 1 or 2 times in a row (meaning a win might be due!), YOU step in with a real trade! Plus, instead of repeating the same market forever, it can rotate cleanly across 3 different Stages (e.g. Vol 100 -> Vol 75 -> Bear Index)!",
    visualKey: "precision-strike",
    walkthroughSteps: [
      {
        step: "STEP 1",
        title: "Choose Sequence OR Zigzag 7T (Zone ②)",
        detail:
          "Pick from 7 strategies: 'Sequence' lets you build a 3-Stage playlist (Stage #1, #2, #3). 'Zigzag 7T' automatically reads the last 7 live ticks and trades against the latest spike/streak!",
      },
      {
        step: "STEP 2",
        title: "Configure Stages or Zigzag Market (Zone ③)",
        detail:
          "For Sequence: pick each Stage's side (Rise/Fall, Over/Under, Even/Odd, or Differs), Market (or 'Auto Random'), and Ticks. Pick when to move to the next Stage: Every Trade, On Win, or On Loss.",
      },
      {
        step: "STEP 3",
        title: "Turn Virtual Hook ON or OFF (Zone ④)",
        detail:
          "Leave Virtual Hook OFF for immediate live trading, OR turn it ON and set Virtual Losses Required (e.g. 2) so the bot absorbs 2 simulated losses before risking real/demo funds!",
      },
      {
        step: "STEP 4",
        title: "Set TP/SL, Smart Recovery & Delays, then Start (Zone ⑤)",
        detail:
          "Set Base Stake ($1), Target ($10), Stop Loss ($15), Max Recovery Steps (plus Stop Bot vs Reset to Base), and optional Win/Loss Delays or Auto Stop minutes. Press Start Precision Strike!",
      },
    ],
    buttonGlossary: [
      {
        term: "Virtual Hook Pre-Filter",
        badge: "$0 Practice Shield",
        meaning:
          "Runs simulated 'shadow' trades behind the scenes. Your real/demo balance is NEVER touched while the Execution Gate card says 'VIRTUAL 1/2' (cyan). Only after N virtual losses does it switch to 'REAL ARMED' (green)!",
        example: "Threshold = 2 -> V1 Lost, V2 Lost -> Next trade fires REAL!",
      },
      {
        term: "Return to Virtual vs Stay Real",
        badge: "After Real Win",
        meaning:
          "After your real trade WINS: 'Return to Virtual' puts the shield right back up to wait for another virtual loss streak. 'Stay Real' keeps firing real trades continuously.",
        example: "Beginners: keep 'Return to Virtual' selected for extra protection.",
      },
      {
        term: "3-Stage Sequence & Advance Rules",
        badge: "Stage #1 -> #2 -> #3",
        meaning:
          "Rotates across 3 customizable market/direction setups. Advance 'Every Trade' rotates 1→2→3→1 constantly; 'On Loss' only switches stage to escape a losing market; 'On Win' switches after winning!",
        example: "Stage #1 Rise (Vol 100) loses -> switches to Stage #2 Fall (Vol 75).",
      },
      {
        term: "Zigzag 7T Engine",
        badge: "7-Tick Reader",
        meaning:
          "Waits until 7 live ticks are collected, then checks U/D (Rise/Fall), E/O (Even/Odd), or H/L (Over 3 / Under 6) imbalance and counters the recent streak automatically.",
        example: "Last 7 digits have 5 Evens -> Zigzag automatically fires Digit ODD!",
      },
      {
        term: "When Max Steps Reached: Stop vs Reset",
        badge: "Safety Switch",
        meaning:
          "Choose what happens if losses hit your Max Recovery Steps limit: 'Stop Bot' halts the session immediately; 'Reset to Base' drops stake back to $1 and keeps going.",
        example: "'Stop Bot' guarantees you never chase a streak past Step 4.",
      },
      {
        term: "Win/Loss Delay (s) & Auto Stop (m)",
        badge: "Cooldown & Timer",
        meaning:
          "Adds an optional pause in seconds after every win or loss, and automatically stops the engine after X active running minutes (60 min default).",
        example: "Set Loss Delay = 3s to slow down right after any losing trade.",
      },
    ],
    exampleTitle: "Virtual Hook Walkthrough: Threshold = 2 Losses · After Real Win = Return to Virtual",
    exampleStream: [
      { label: "V1: Shadow LOST (1/2 Virtual · $0 spent)", tone: "neutral" },
      { label: "V2: Shadow LOST (2/2 REAL ARMED!)", tone: "accent" },
      { label: "REAL #1: $1.00 -> WON +$0.95!", tone: "profit" },
      { label: "Returns to Virtual 0/2 Shield!", tone: "neutral" },
    ],
    cards: [
      {
        title: "Cross-Stage Exact Recovery Math",
        badge: "Auto-Adjusted",
        tone: "accent",
        bullets: [
          "If Stage #1 loses on Rise (+85%) and Stage #2 switches to Over 1 (+22%), Precision Strike automatically recalculates the exact stake for Stage #2's payout so a win STILL recovers Stage #1's full loss!",
          "Digit strategies (Even/Odd, Over/Under, Differs) automatically lock Duration to valid 1–10 Ticks and block invalid Over 9 / Under 0.",
        ],
      },
      {
        title: "Output Console & Settled Ledger",
        badge: "Color Coded",
        tone: "profit",
        bullets: [
          "Cyan lines in Output Console = Virtual Hook shadow checks (zero balance change).",
          "Green / Red lines = actual Demo/Real settled orders, also recorded in 'Precision Strike Only' in the bottom Journal.",
        ],
      },
    ],
    safetyRules: [
      "If Target Profit / Stop Loss / Max Level halts the bot, click 'Reset Session' before pressing Start again.",
      "Keep 'When Max Steps Reached' set to 'Stop Bot' until you test how deep losing streaks go in Demo.",
      "Digits strategies only work in Ticks (1–10t); switch to 'Rise / Fall' if you want Seconds (15–300s) or Minutes.",
    ],
    tip: "Test 'Even / Odd · Zigzag 7T' with Virtual Hook ON (Threshold = 1, Return to Virtual on Win) in Demo to see the Cyan shadow logs arming real trades!",
  },

  precisionClassic: {
    title: "Precision Classic — Complete Beginner Guide",
    subtitle: "9 ready-made 'cookbook' trading strategies (Low, Medium & High Risk) you can load with 1 click and run automatically.",
    simpleAnalogy:
      "Think of Precision Classic like a recipe book with 9 chef-tested meals already measured for you! Instead of building a complicated pattern from scratch, you just click a recipe card on the left (like '3. Over 2 Steady' for safe 70% wins, or '5. Rise Trend Rider' to ride winning streaks), check your Stake and Target Profit on the right, and press Run!",
    visualKey: "precision-classic",
    walkthroughSteps: [
      {
        step: "STEP 1",
        title: "Click Any of the 9 Strategy Profiles (Zone ① & ②)",
        detail:
          "Start with a green LOW-risk card like '3. Over 2 Steady' (70% win chance), '4. Under 7 Steady' (70%), or '1. Differs Shield' (90% win chance, no Martingale). Clicking a card fills the settings automatically.",
      },
      {
        step: "STEP 2",
        title: "Pick Your Market & Customize Digit if Desired (Zone ③)",
        detail:
          "Choose a market from the dropdown (e.g. Volatility 100 (1s)). Want Over 1 instead of Over 2? You can freely change Target Digit (0–9) and Ticks (1–10t for Digits; Sec/Min also work for Rise/Fall!).",
      },
      {
        step: "STEP 3",
        title: "Set Stake, Target Profit, Stop Loss & Recovery (Zone ④)",
        detail:
          "Check Base Stake ($1.00), Target Profit ($10), and Stop Loss ($10). Keep Auto-Match Multiplier ON for Martingale presets, or use Anti-Martingale (1.8×) on Rise/Fall Trend Riders!",
      },
      {
        step: "STEP 4",
        title: "Run, Pause, or Stop Anytime (Zone ⑤)",
        detail:
          "Press 'Run Precision Classic Bot'. A live bar shows your progress toward Target Profit. You can Pause or Stop anytime — and once stopped/completed, TP & SL safely reset back to $10!",
      },
    ],
    buttonGlossary: [
      {
        term: "LOW Risk Recipes (#1, #3, #4)",
        badge: "Beginner Friendly",
        meaning:
          "1. Differs Shield (Fixed stake, 90% win). 3. Over 2 Steady (wins on 3–9 = 70%!). 4. Under 7 Steady (wins on 0–6 = 70%!). Great steady win rates!",
        example: "Over 2 Steady ($1 Base) wins +$0.40 on digits 3–9.",
      },
      {
        term: "MEDIUM Risk Recipes (#2, #5, #6, #7)",
        badge: "Balanced Flow",
        meaning:
          "2. Even/Odd Flow (+95%, Martingale). 5 & 6. Rise/Fall Trend Rider (5-tick UP/DOWN using Anti-Martingale 1.8× to grow wins!). 7. Over 4 Balanced (50/50).",
        example: "Rise Trend Rider scales stake 1.8× ONLY when winning!",
      },
      {
        term: "HIGH Risk Recipes (#8, #9)",
        badge: "High Payout / Fast",
        meaning:
          "8. Match Sniper (~+800% huge payout when digit 7 hits, Fixed stake). 9. Odd Scalper Pro (rapid 1-tick Odd with 6-step Martingale cap).",
        example: "Match Sniper $1 wins ~$8.00 when digit 7 lands!",
      },
      {
        term: "Fixed vs Martingale vs Anti-Martingale",
        badge: "Money Rules",
        meaning:
          "Fixed = never changes stake. Martingale = raises stake after a LOSS to recover everything on 1 win. Anti-Martingale = raises stake after a WIN to ride lucky streaks!",
        example: "Anti-Mart loses at most your Base Stake ($1) if a streak ends.",
      },
      {
        term: "Locked While Running Protection",
        badge: "Zero Mix-Up",
        meaning:
          "Once you press Run, the 9 Strategy cards lock so an accidental click cannot overwrite your running bot's form.",
        example: "Press Stop Bot if you want to switch to a different preset.",
      },
      {
        term: "TP / SL Auto-Reset ($10)",
        badge: "Clean Next Run",
        meaning:
          "You can edit Target Profit / Stop Loss before launching. As soon as the bot finishes or stops, TP & SL automatically reset to $10.0 so you don't accidentally reuse an extreme number.",
        example: "Bottom Journal logs every order under 'Precision Classic Only'.",
      },
    ],
    exampleTitle: "Real Money Walkthrough: Recipe #3 'Over 2 Steady' ($1.00 Base · +40% Payout · ×3.50 Martingale)",
    exampleStream: [
      { label: "Trade #1: $1.00 -> Digit 6 (3–9 wins!) -> +$0.40!", tone: "profit" },
      { label: "Trade #2: $1.00 -> Digit 1 (0–2 loses) -> -$1.00", tone: "danger" },
      { label: "Recovery (×3.50): Fires $3.50 -> Digit 8 -> +$1.40!", tone: "profit" },
      { label: "Loss Recovered + Net +$0.80 Total!", tone: "accent" },
    ],
    cards: [
      {
        title: "Rise/Fall vs Digit Presets — Duration Difference",
        badge: "Auto-Enforced",
        tone: "accent",
        bullets: [
          "Digit presets (#1, #2, #3, #4, #7, #8, #9) automatically use Ticks (1–10t) as required by Deriv.",
          "Rise / Fall presets (#5, #6) can run in Ticks (1–10t), Seconds (15–300s), or Minutes (1–60m)!",
        ],
      },
      {
        title: "Server-Backed Execution + Pause/Resume",
        badge: "24/7 Engine",
        tone: "profit",
        bullets: [
          "Runs through the backend session coordinator (`BotSession`) with rate-limiting and $5,000 Deriv cap protection.",
          "Top Session HUD tracks both this session and your lifetime All-Time Precision Classic profit.",
        ],
      },
    ],
    safetyRules: [
      "Start with green LOW-risk profiles (#1 Differs Shield, #3 Over 2 Steady, or #4 Under 7 Steady) on Demo first.",
      "Do NOT set Over 9 or Under 0 — they are impossible outcomes on 0–9 digits and are blocked automatically.",
      "Always keep Max Recovery Steps at 3–5 unless your balance can safely handle deeper streaks.",
    ],
    tip: "Beginners: click '3. Over 2 Steady' or '5. Rise Trend Rider' ($1 Stake, TP $10, SL $10) in Demo and watch the live progress bar & Journal!",
  },

  twinExecution: {
    title: "Twin Execution — Complete Beginner Guide",
    subtitle: "Trap price breakouts in EITHER direction with a CALL (+offset) + PUT (-offset) Straddle Pair — or fire 2 custom trades at once.",
    simpleAnalogy:
      "Normally, you have to guess: will the price go UP or DOWN? With a Straddle, you put TWO safety nets around the price at the exact same time — a Green line slightly ABOVE the price (CALL) and a Red line slightly BELOW the price (PUT)! If the price jumps sharply UP OR drops sharply DOWN, the winning net pays more than 2× — covering BOTH tickets and leaving you profit! You ONLY lose if price stays boringly stuck in the middle.",
    visualKey: "twin-execution",
    walkthroughSteps: [
      {
        step: "STEP 1",
        title: "Choose Volatility Straddle OR Custom Twin Legs (Zone ①)",
        detail:
          "Stay on 'Volatility Straddle (±Barrier)' for the automated breakout net. Or click 'Custom Twin Legs' if you manually want to fire 2 different trades at once (e.g. Over 3 + Under 6).",
      },
      {
        step: "STEP 2",
        title: "Pick Market Speed & Watch the Corridor Chart (Zone ②)",
        detail:
          "Select Vol 1s or Vol 2s and a market (like Vol 100 (1s)). Watch the Compression badge: when it turns Green ('COMPRESSED'), the price is coiling tightly like a spring ready to jump!",
      },
      {
        step: "STEP 3",
        title: "Choose Risk Tier, Stake / Leg & Expiry Ticks (Zone ③)",
        detail:
          "Low Risk = narrow corridor (wins often, ~2.20×). Balanced = medium (~2.65×). Aggressive = wide (~3.30×). Notice Pair Cost is always 2 × Stake/Leg (so $1/leg = $2 pair cost). Pick 5T, 7T, or 10T.",
      },
      {
        step: "STEP 4",
        title: "Execute Manually OR Launch Auto Straddle (Zone ④ & ⑤)",
        detail:
          "Press 'Execute Twin Straddle' for 1 pair, or switch to 'Auto Straddle' and pick 'Wait for Compression' (fires only when squeezed!) or 'Continuous' — with Target Profit, Stop Loss & Max Recovery Steps!",
      },
    ],
    buttonGlossary: [
      {
        term: "CALL (+Offset) & PUT (-Offset)",
        badge: "Dual Breakout Nets",
        meaning:
          "Two trades placed together: CALL wins if spot finishes ABOVE the Green upper line; PUT wins if spot finishes BELOW the Red lower line.",
        example: "Spot 2600 -> CALL +0.91 (2600.91) & PUT -0.91 (2599.09).",
      },
      {
        term: "Stake / Leg vs Pair Cost",
        badge: "2× Cost",
        meaning:
          "Every straddle buys 2 contracts (1 CALL + 1 PUT). So $1.00 Stake/Leg spends $2.00 total per pair.",
        example: "Low Risk 2.20× pays $2.20 on the winning leg -> Net +$0.20 profit!",
      },
      {
        term: "COMPRESSED vs EXPANDING Badge",
        badge: "Spring Meter",
        meaning:
          "Measures how quiet recent ticks are compared to normal. COMPRESSED (Green) means a quiet squeeze that often explodes into a breakout!",
        example: "Auto Rule 'Wait for Compression' fires only during Green COMPRESSED!",
      },
      {
        term: "Breakout Risk Tiers (Low / Balanced / Aggressive)",
        badge: "Width vs Payout",
        meaning:
          "Low Risk places barriers super close (easy to break out, smaller +10% net profit). Aggressive places barriers further apart (harder to break, big +65% net profit!).",
        example: "Beginners: start with Low Risk or Balanced on 7T or 10T.",
      },
      {
        term: "Custom Twin Legs (Mode 2)",
        badge: "Paired Manual",
        meaning:
          "Lets you pick ANY two contracts across any two markets (1–10 Ticks, Over/Under/Differs/Matches/Even/Odd/Rise/Fall) and fire both at the same millisecond.",
        example: "Pair Over 3 ($1) + Under 6 ($1) to cover middle digits!",
      },
      {
        term: "Pair Martingale & Max Steps Reset",
        badge: "Safety Cap",
        meaning:
          "If price gets trapped inside the middle corridor (-$2.00), Smart Recovery scales both legs equally to recover the pair loss. Exceeding Max Steps safely resets back to Base Leg Stake.",
        example: "Keep Max Steps at 2–3 on Low Risk (since +10% net needs big recovery steps).",
      },
    ],
    exampleTitle: "Real Money Walkthrough: $1.00/Leg ($2.00 Pair Cost) · Low Risk (2.20×) · 5 Ticks",
    exampleStream: [
      { label: "Buys CALL +0.90 ($1) + PUT -0.90 ($1) = $2.00", tone: "neutral" },
      { label: "Scenario A: Price jumps UP -> CALL pays $2.20 (Net +$0.20!)", tone: "profit" },
      { label: "Scenario B: Price drops DOWN -> PUT pays $2.19 (Net +$0.19!)", tone: "profit" },
      { label: "Scenario C: Price stays stuck inside -> -$2.00 Loss", tone: "danger" },
    ],
    cards: [
      {
        title: "Why Expiry Ticks (5T / 7T / 10T) Matter",
        badge: "Time to Move",
        tone: "accent",
        bullets: [
          "Price needs enough ticks to travel outside either the Green or Red line! 5T is fast; 7T or 10T gives the market extra ticks to break out.",
          "Twin Execution waits until live spot price arrives before calculating barrier offsets so offsets are always proportional to the market.",
        ],
      },
      {
        title: "Auto Straddle & Settled Pairs Ledger",
        badge: "Full Tracking",
        tone: "profit",
        bullets: [
          "Settled Pairs tab shows whether each pair won via CALL Breakout, PUT Breakout, or lost as a Corridor Trap.",
          "Stopping Auto Straddle automatically resets Target Profit ($10) & Stop Loss ($20) cleanly back to defaults.",
        ],
      },
    ],
    safetyRules: [
      "Remember each trade spends 2 × Stake / Leg! $5/leg = $10 pair cost upfront.",
      "Because Low Risk makes ~+10% net per breakout, Martingale multiplier is high (~×11). Start with $0.35–$1.00/leg and keep Max Recovery Steps at 2–3!",
      "In Custom Twin Legs, Over 9 / Under 0 and >10 Ticks are automatically blocked so your live orders never reject.",
    ],
    tip: "Try 'Auto Straddle' with Low Risk, $0.50/leg ($1.00 pair), 7T expiry, and 'Wait for Compression' in Demo mode!",
  },

  growthEngine: {
    title: "Growth Engine — Complete Beginner Guide (Deriv Accumulator)",
    subtitle: "Grow your stake automatically by 1%–5% on EVERY calm tick inside the tunnel — and auto-sell at your Take Profit!",
    simpleAnalogy:
      "Imagine walking across a narrow glowing bridge while collecting coins (+3% per step!). On every step (tick) where the price stays safely inside the bridge walls, your money grows bigger! If you set Take Profit = 4 steps (ticks), the bot steps off safely and pockets the profit! You ONLY lose if a huge sudden spike knocks the price outside the bridge walls before those 4 steps finish.",
    visualKey: "growth-engine",
    walkthroughSteps: [
      {
        step: "STEP 1",
        title: "Pick a Volatility Market & Watch Streaks (Zone ④ & ⑤)",
        detail:
          "Pick Vol 1s, Vol 2s, or Jump (e.g. Vol 100 (1s)). Look at the 'Streaks Between Breaches' green bars at the bottom right — lots of tall Green bars means price stays calm inside the walls!",
      },
      {
        step: "STEP 2",
        title: "Choose Stake & Growth Rate 1%–5% (Zone ①)",
        detail:
          "Set Stake ($1.00 or $10.00) and pick Growth Rate 1% to 5%. Smaller rates (1%–2%) give WIDER safer walls; higher rates (4%–5%) grow faster per tick but have narrower walls.",
      },
      {
        step: "STEP 3",
        title: "Set Take Profit Per Trade & Check Readout (Zone ②)",
        detail:
          "Type Take Profit per trade or click a quick % chip (e.g. 10% = $0.10 on $1). Watch 'Ticks Needed' (e.g. 4 ticks) and 'Win Chance' (e.g. 90%) update live!",
      },
      {
        step: "STEP 4",
        title: "Buy Manual OR Configure Auto Bot Entry & Recovery (Zone ③)",
        detail:
          "Press 'Buy Accumulator' for 1 trade, or switch to 'Auto Bot', pick Entry Condition (Straight, After Breach, or 3+ Safe Ticks), check Auto-Match Recovery + TP/SL, and press Launch Auto Growth Engine!",
      },
    ],
    buttonGlossary: [
      {
        term: "Growth Rate (1% / 2% / 3% / 4% / 5%)",
        badge: "Tunnel Width",
        meaning:
          "Sets how fast your stake compounds each tick inside the corridor. 1% has the widest safety tunnel (~98.8% survival/tick); 5% has the tightest tunnel (~95.4% survival/tick).",
        example: "$10 at 3% grows: $10.30 -> $10.61 -> $10.93 -> $11.26 (+12.6% in 4 ticks)!",
      },
      {
        term: "Take Profit Per Trade (5%–100% chips)",
        badge: "Auto-Exit Target",
        meaning:
          "Tells the bot WHEN to cash out your profit and exit safely before a knockout spike happens! Smaller targets need fewer ticks and win much more often.",
        example: "10% chip on $1 stake = exits around 4 ticks with +$0.13 profit.",
      },
      {
        term: "Entry Conditions (3 Smart Filters)",
        badge: "Auto Bot Timing",
        meaning:
          "Straight away enters nonstop. 'Right after a barrier breach' waits for a Red spike first, then enters the calm rebound! 'After 3+ safe ticks' confirms calm market movement before entering.",
        example: "'After a barrier breach' avoids jumping right into an active spike.",
      },
      {
        term: "Auto-Match Multiplier + Warning",
        badge: "Exact Recovery",
        meaning:
          "Because 10% profit per trade needs ~×8.97 multiplier to recover a full -100% knockout loss in 1 win, Growth Engine computes the EXACT multiplier for your Growth Rate & Ticks Needed automatically!",
        example: "If you type a smaller multiplier (like ×2), a warning tells you the uncovered shortfall.",
      },
      {
        term: "Tick Stress vs Barrier Meter",
        badge: "Danger Gauge",
        meaning:
          "Shows how close the latest tick jump came to touching the 100% Breach Line (Blue = calm, Amber >=70% = close call, Red = breached!).",
        example: "Watch for mostly Blue bars before pressing Manual Buy.",
      },
      {
        term: "Streaks Between Breaches",
        badge: "Survival Chart",
        meaning:
          "Every Green bar is a streak that survived long enough for your Take Profit! Every Red bar breached early. Median Streak tells you the typical safe run length.",
        example: "If Ticks Needed = 4 and Median Streak = 20, conditions are favorable!",
      },
    ],
    exampleTitle: "Real Money Walkthrough: $10.00 Stake · 3% Growth Rate · Target +$1.25 (Needs 4 Ticks)",
    exampleStream: [
      { label: "Tick 1 Inside: $10.30", tone: "neutral" },
      { label: "Tick 2 Inside: $10.61", tone: "neutral" },
      { label: "Tick 3 Inside: $10.93", tone: "neutral" },
      { label: "Tick 4 Inside: $11.26 (+$1.26) -> Auto-Sells!", tone: "profit" },
      { label: "Spike Hits Wall Before Tick 4 -> -$10.00 Loss", tone: "danger" },
    ],
    cards: [
      {
        title: "Live Auto-Sell Target Sent Straight to Deriv",
        badge: "End-to-End Protected",
        tone: "profit",
        bullets: [
          "Both Manual Buy and Auto Growth Engine pass your exact Target Profit & Ticks Needed directly to the backend so live Deriv Accumulators exit automatically instead of running forever.",
          "Stopping Auto Bot resets Session Target Profit ($5) and Stop Loss ($20) cleanly back to defaults.",
        ],
      },
      {
        title: "$5,000 Deriv Cap & High-Depth Warning",
        badge: "Headroom Guard",
        tone: "accent",
        bullets: [
          "Small TP/trade (like 10%) creates a large recovery multiplier (~×9 to ×11). Check '$5k Max: Xst' next to Max Steps before launching!",
          "If Max Steps hits 0 headroom because Base Stake is too high, lower Base Stake or switch 'After a Loss' to Fixed.",
        ],
      },
    ],
    safetyRules: [
      "Keep 'Take Profit per trade' modest (10%–25%, i.e., 4–8 Ticks Needed) so the market doesn't have to survive 30 ticks without a spike.",
      "Because an Accumulator loss loses 100% of that trade's stake while a short target wins +12% to +25%, recovery steps jump ~×5 to ×10! Start with $0.35–$1.00 Stake and Max Steps = 2–3.",
      "Test in Demo / Sandbox mode first while watching 'Enough for TP' (e.g. 28 of 35 streaks).",
    ],
    tip: "Try Vol 100 (1s) with $1.00 Stake, 2% or 3% Growth Rate, 10% Take Profit per trade (~4 ticks), and Entry = 'Right after a barrier breach' in Demo!",
  },
};
