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
    title: "Digit Pulse — Frequency & Streak Scanner",
    subtitle: "Use rolling 0–9 digit heatmaps to spot temporary under-represented or hot digits.",
    exampleTitle: "Example: 100-Tick Window on Volatility 100 (1s)",
    exampleStream: [
      { label: "Digit 7 at 4.0% (Coldest)", tone: "profit" },
      { label: "Digit 3 at 16.0% (Hottest)", tone: "danger" },
      { label: "Over 2 Share: 74%", tone: "accent" },
    ],
    cards: [
      {
        title: "100 / 500 / 1000 Tick Windows",
        badge: "Radar",
        tone: "profit",
        bullets: [
          "10–50 Ticks reacts fast to micro-streaks; 500–1000 Ticks shows macro balance around 10%.",
          "Coldest Digit (green) pairs naturally with Digit Differs (~90% avoid probability).",
          "Over/Under bar helps pick Over 1 (80%) or Under 8 (80%) when one half dominates.",
        ],
      },
      {
        title: "One-Click + Auto Runner",
        badge: "Dual Mode",
        tone: "accent",
        bullets: [
          "Test manually with 1-click Pad buttons, or arm the Automated Runner with TP/SL & Smart Recovery.",
          "All trades are tracked independently under Digit Pulse in the Journal.",
        ],
      },
    ],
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
