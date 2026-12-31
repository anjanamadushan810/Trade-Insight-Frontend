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
    title: "Strategy & Pattern Builder Modes",
    subtitle: "How each strategy family converts live ticks into tokens before triggering.",
    exampleTitle: "Example Triggers Across All 4 Tabs",
    exampleStream: [
      { label: "Odd/Even: OOOOO -> Digit EVEN", tone: "accent" },
      { label: "Over/Under (4): LLL [1,3,0] -> Over 4", tone: "profit" },
      { label: "Rise/Fall: FFF -> Rise", tone: "accent" },
      { label: "Differs: DD [7 -> 7] -> Differs 7", tone: "profit" },
    ],
    cards: [
      {
        title: "Parity & Barriers (O/E & L/H)",
        badge: "~50%–80%",
        tone: "profit",
        bullets: [
          "O = Odd (1,3,5,7,9), E = Even (0,2,4,6,8).",
          "Over/Under: L = Low digit (at or below barrier), H = High digit (above barrier).",
          "Leave pattern blank for Instant continuous mode (fires every 2.2s).",
        ],
      },
      {
        title: "Momentum & Auto-Repeat Differs",
        badge: "R/F & DD",
        tone: "accent",
        bullets: [
          "R = Spot ticked UP vs previous tick; F = Spot ticked DOWN.",
          "Differs DD / DDD automatically watches for ANY digit repeating 2x or 3x (e.g. 4 → 4) and fires Digit Differs on that exact digit!",
        ],
      },
    ],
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
    title: "Multi-Market Strike — 10-Market Synchronized Execution",
    subtitle: "Fire Over/Under or Matches/Differs across all armed synthetic indices in one click or Auto Run.",
    exampleTitle: "Example: 3 Markets Armed ($1.00 Base · Over 2 · +40% Payout · Cycle Recovery ON)",
    exampleStream: [
      { label: "R1: V100 ✓ (+$0.40)", tone: "profit" },
      { label: "R1: V75 ✗ (-$1.00)", tone: "danger" },
      { label: "R1: R100 ✓ (+$0.40)", tone: "profit" },
      { label: "R2: Fires ONLY V75 @ $3.50", tone: "accent" },
      { label: "V75 WON (+$1.40) -> Cycle Reset", tone: "profit" },
    ],
    cards: [
      {
        title: "How Cycle Recovery Protects Capital",
        badge: "Per-Market",
        tone: "profit",
        bullets: [
          "Markets that WIN in Round 1 pause automatically (`Cycle Won`) for the rest of the cycle.",
          "Round 2+ fires ONLY lost markets, calculating exact stake = (Market Cum Loss + Target Win) / Payout.",
          "Once every armed market wins once, the cycle resets back to Base Stake ($1.00).",
        ],
      },
      {
        title: "Manual vs Auto Run",
        badge: "Simultaneous",
        tone: "accent",
        bullets: [
          "Manual Fires 1 synchronized batch across your checked markets whenever you press Fire.",
          "Auto Run repeats cycles on your chosen interval until Session TP/SL or Stop.",
        ],
      },
    ],
  },

  matrixGrid: {
    title: "Matrix Grid — Cycle Recovery & Auto-Fire Guide",
    subtitle: "10-Market Rise/Fall or Digits (Safe/High/Max) with exact per-market break-even recovery.",
    exampleTitle: "Example: Base $2.00 · Rise (+85% = +$1.70) across 10 Markets",
    exampleStream: [
      { label: "R1: 10 Markets × $2.00 ($20 Total)", tone: "neutral" },
      { label: "7 Won (+$11.90) -> Paused ✓", tone: "profit" },
      { label: "3 Lost (-$6.00)", tone: "danger" },
      { label: "R2: Fires ONLY 3 Lost @ $4.36 ea", tone: "accent" },
      { label: "All 3 Win -> Net +$17.00 Cycle Profit!", tone: "profit" },
    ],
    cards: [
      {
        title: "Rise/Fall vs Digits (Safe / High / Max)",
        badge: "Exact Formula",
        tone: "accent",
        bullets: [
          "Rise/Fall pays ~85% (+$1.70 per $2). Digits Safe (Over 0 / Under 9 = 90%) pays ~7%; High = 22%; Max = 60%.",
          "Recovery formula: (Market Cum Loss + Target Win) ÷ Payout Rate, safely capped by Max Steps / Market and $5,000.",
        ],
      },
      {
        title: "Won Markets Stay Paused",
        badge: "Safe Cycle",
        tone: "profit",
        bullets: [
          "Already-won markets show green `✓ Won` and skip Round 2+ so they never risk losing back profits mid-recovery.",
          "Auto-Fire stops automatically once all armed markets win their cycle.",
        ],
      },
    ],
    tip: "Digits Safe (7% payout) scales steeply on rare losses (~15x per step); keep Max Steps at 2–3 or start with $0.35–$2.00 base!",
  },

  quickDigitPad: {
    title: "Quick Digit Pad — Auto Sniper & Multi-Market Keypad",
    subtitle: "Instant manual digit sniping or automated 1-tick scanning across Volatility & Jump indices.",
    exampleTitle: "Auto Sniper Example: Best Differs Mode Scanning 10 Markets",
    exampleStream: [
      { label: "Scans 100 Ticks/Market", tone: "neutral" },
      { label: "Finds R_75 Digit 8 @ 5.2%", tone: "profit" },
      { label: "Fires Differs 8 (R_75)", tone: "accent" },
      { label: "Wait Cooldown -> Next Snipe", tone: "neutral" },
    ],
    cards: [
      {
        title: "Auto Sniper Target Strategies",
        badge: "3 Modes",
        tone: "accent",
        bullets: [
          "Best Differs: Picks the lowest-frequency digit (<=8%) across armed markets (~90% avoid rate).",
          "Even / Odd: Snipes mean-reversion when parity streaks hit extreme imbalance.",
          "Hot Matches: Targets the highest-frequency digit (>13%) for ~800% payout hits.",
        ],
      },
      {
        title: "Tap Keypad + Step Cap Reset",
        badge: "Multi-Leg",
        tone: "profit",
        bullets: [
          "Tap any 0–9 tile (or Even/Odd) to fire simultaneously on all armed markets.",
          "Max Recovery Steps safely resets to Base Stake if exceeded, blocking runaway $5,000 escalation.",
        ],
      },
    ],
  },

  precisionStrike: {
    title: "Precision Strike — Virtual Hook, Zigzag & 3-Stage Rotation",
    subtitle: "Shield live capital with shadow Virtual Losses or rotate contracts across Volatility markets.",
    exampleTitle: "Virtual Loss Hook Example (Threshold = 2 Losses · Back to Virtual on Win)",
    exampleStream: [
      { label: "V1: LOST (1/2 Virtual)", tone: "danger" },
      { label: "V2: LOST (2/2 Armed!)", tone: "accent" },
      { label: "REAL #1: Stake $1 -> WON +$0.95", tone: "profit" },
      { label: "Returns to Virtual 0/2", tone: "neutral" },
    ],
    cards: [
      {
        title: "Virtual Hook Protection",
        badge: "Zero-Risk Filter",
        tone: "profit",
        bullets: [
          "Simulated shadow trades absorb unfavourable streaks WITHOUT risking real funds.",
          "Only after `Threshold` consecutive virtual losses does the bot fire a real/demo order.",
          "`Back to Virtual on Win` re-arms the shield immediately after each real win.",
        ],
      },
      {
        title: "3-Stage Rotation vs Zigzag 7T",
        badge: "2 Engines",
        tone: "accent",
        bullets: [
          "Roll Rotation cycles through Stage #1 → #2 → #3 (Always, If Win, or If Loss) across separate markets/durations.",
          "Zigzag 7T reads the last 7 ticks/digits to counter recent directional dominance.",
        ],
      },
    ],
  },

  precisionClassic: {
    title: "Precision Classic — Curated Strategy Runner",
    subtitle: "Run any of 9 pre-tuned digit or Rise/Fall templates with backend-enforced Martingale caps.",
    exampleTitle: "Example: Over 2 Steady ($1 Base · +40% Payout · Suggested ×3.50)",
    exampleStream: [
      { label: "Over 2: Digits 3–9 Win (70%)", tone: "profit" },
      { label: "0, 1, 2 Lose (-$1.00)", tone: "danger" },
      { label: "Recovery $3.50 -> Over 2 Wins +$1.40", tone: "profit" },
    ],
    cards: [
      {
        title: "Low vs Medium vs High Risk Presets",
        badge: "9 Templates",
        tone: "profit",
        bullets: [
          "Low Risk (`Differs Shield`, `Over 2`, `Under 7`) prioritizes 70%–90% base win rate.",
          "Medium/High (`Even/Odd`, `Match Sniper 9.8x`, `Rise/Fall`) swaps win frequency for higher payouts.",
        ],
      },
      {
        title: "Execution Console & TP/SL",
        badge: "Auto-Stop",
        tone: "accent",
        bullets: [
          "Runs continuously on tick intervals until Target Profit or Stop Loss halts the session.",
        ],
      },
    ],
  },

  twinExecution: {
    title: "Twin Execution — Dual-Barrier Straddle Breakout",
    subtitle: "Places CALL (+offset) and PUT (-offset) simultaneously to profit from sharp breakouts in EITHER direction.",
    exampleTitle: "Example: Spot 1000.00 · Offset ±0.25 · $1.00/Leg ($2.00 Pair Cost) · 5 Ticks",
    exampleStream: [
      { label: "CALL Barrier: 1000.25", tone: "accent" },
      { label: "PUT Barrier: 999.75", tone: "accent" },
      { label: "Break >1000.25 -> +$2.35 Payout", tone: "profit" },
      { label: "Net: +$0.35 Profit!", tone: "profit" },
      { label: "Stays Inside Corridor -> -$2.00", tone: "danger" },
    ],
    cards: [
      {
        title: "Compression Corridor Telemetry",
        badge: "Volatility Squeeze",
        tone: "profit",
        bullets: [
          "Wait for `COMPRESSED` regime (price coiling tightly) before firing so upcoming expansion breaks one barrier!",
          "Both legs execute simultaneously as a 2-leg batch.",
        ],
      },
      {
        title: "Pair Martingale & Step Reset",
        badge: "Dual Risk",
        tone: "accent",
        bullets: [
          "Each pair risks `2 × Leg Stake`. Recovery scales both legs equally to recover trapped corridor losses.",
          "Exceeding Max Recovery Steps safely resets back to Base Leg Stake.",
        ],
      },
    ],
  },

  growthEngine: {
    title: "Growth Engine — Deriv Accumulator Compounding",
    subtitle: "Compounds stake by 1%–5% every tick spot stays inside the dynamic upper/lower corridor.",
    exampleTitle: "Example: $10.00 Stake · 3% Growth Rate · Target +$1.25 (4 Ticks)",
    exampleStream: [
      { label: "T1: $10.30", tone: "neutral" },
      { label: "T2: $10.61", tone: "neutral" },
      { label: "T3: $10.93", tone: "neutral" },
      { label: "T4: $11.26 (+$1.26) -> Auto-Sell!", tone: "profit" },
      { label: "Barrier Touched Before Exit -> -$10.00", tone: "danger" },
    ],
    cards: [
      {
        title: "Growth Rate vs Barrier Width",
        badge: "1% – 5%",
        tone: "accent",
        bullets: [
          "1%–2% gives a WIDER corridor (higher tick survival, slower growth).",
          "4%–5% gives a NARROWER corridor (faster growth, higher knockout risk).",
          "Suggested Martingale Multiplier auto-adjusts to your Growth Rate & Target Profit per trade!",
        ],
      },
      {
        title: "Entry Timing Filters",
        badge: "3 Modes",
        tone: "profit",
        bullets: [
          "Straight: Enters continuously.",
          "After Breach: Waits for a barrier knockout spike before entering the calmer rebound.",
          "3-Tick Streak: Confirms 3 calm inside-corridor ticks before committing stake.",
        ],
      },
    ],
  },
};
