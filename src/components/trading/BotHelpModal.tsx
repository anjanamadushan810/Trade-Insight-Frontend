"use client";

import { useEffect, useState } from "react";
import { BookOpen, CheckCircle2, HelpCircle, ShieldAlert, Sparkles, X } from "lucide-react";
import { BotHelpDiagram, type HelpVisualKey } from "@/components/trading/BotHelpDiagrams";

export interface HelpExampleStep {
  label: string;
  tone?: "neutral" | "profit" | "danger" | "accent";
}

export interface HelpGuideCard {
  title: string;
  badge?: string;
  tone?: "profit" | "danger" | "accent" | "neutral";
  bullets: string[];
  footer?: string;
}

export interface HelpWalkthroughStep {
  step: string;
  title: string;
  detail: string;
}

export interface HelpGlossaryItem {
  term: string;
  badge?: string;
  meaning: string;
  example?: string;
}

export interface HelpTopic {
  title: string;
  subtitle: string;
  simpleAnalogy?: string;
  visualKey?: HelpVisualKey;
  walkthroughSteps?: HelpWalkthroughStep[];
  buttonGlossary?: HelpGlossaryItem[];
  exampleTitle?: string;
  exampleStream?: HelpExampleStep[];
  cards: HelpGuideCard[];
  safetyRules?: string[];
  tip?: string;
}

interface HelpTipButtonProps {
  topic: HelpTopic;
  label?: string;
  ariaLabel?: string;
  size?: "xs" | "sm";
}

export function HelpTipButton({
  topic,
  label,
  ariaLabel,
  size = "xs",
}: HelpTipButtonProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        title={topic.title}
        aria-label={ariaLabel ?? `Explain ${topic.title}`}
        className={`inline-flex shrink-0 items-center justify-center gap-1 rounded-full border text-[var(--ti-text-secondary)] transition hover:border-[var(--ti-accent-primary)] hover:text-[var(--ti-accent-primary)] cursor-pointer ${
          label
            ? "px-2 py-0.5 text-[10px] font-bold"
            : size === "sm"
              ? "h-6 w-6"
              : "h-5 w-5"
        }`}
        style={{
          borderColor: "var(--ti-border-strong)",
          backgroundColor: "var(--ti-bg-surface)",
        }}
      >
        <HelpCircle className={size === "sm" ? "h-3.5 w-3.5" : "h-3 w-3"} />
        {label && <span>{label}</span>}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-5 backdrop-blur-sm"
          onClick={() => setOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={topic.title}
        >
          <div
            className={`max-h-[92vh] w-full overflow-y-auto rounded-2xl border p-5 space-y-4 shadow-2xl ${
              topic.visualKey || topic.walkthroughSteps ? "max-w-4xl" : "max-w-2xl"
            }`}
            style={{
              backgroundColor: "var(--ti-bg-surface)",
              borderColor: "var(--ti-border-strong)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div
              className="flex items-start justify-between gap-3 border-b pb-3"
              style={{ borderColor: "var(--ti-border-subtle)" }}
            >
              <div className="flex items-center gap-2.5">
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
                  style={{
                    backgroundColor: "var(--ti-accent-glow)",
                    color: "var(--ti-accent-primary)",
                  }}
                >
                  <HelpCircle className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm font-extrabold text-[var(--ti-text-primary)]">
                    {topic.title}
                  </h3>
                  <p className="text-[11px] text-[var(--ti-text-secondary)]">{topic.subtitle}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close help dialog"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border text-[var(--ti-text-secondary)] hover:border-[var(--ti-accent-primary)] cursor-pointer"
                style={{
                  borderColor: "var(--ti-border-subtle)",
                  backgroundColor: "var(--ti-bg-elevated)",
                }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Plain-English Kid-Friendly Intro */}
            {topic.simpleAnalogy && (
              <div
                className="rounded-xl border p-3.5 space-y-1.5"
                style={{
                  borderColor: "var(--ti-accent-primary)",
                  backgroundColor: "var(--ti-accent-glow)",
                }}
              >
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--ti-accent-primary)]">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>In Simple Words — How This Bot Works</span>
                </div>
                <p className="text-[11.5px] leading-relaxed text-[var(--ti-text-primary)]">
                  {topic.simpleAnalogy}
                </p>
              </div>
            )}

            {/* Annotated Screen Map */}
            {topic.visualKey && <BotHelpDiagram visualKey={topic.visualKey} />}

            {/* Step-by-Step Guide */}
            {topic.walkthroughSteps && topic.walkthroughSteps.length > 0 && (
              <div
                className="rounded-xl border p-3.5 space-y-2.5"
                style={{
                  borderColor: "var(--ti-border-subtle)",
                  backgroundColor: "var(--ti-bg-elevated)",
                }}
              >
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--ti-text-primary)]">
                  <BookOpen className="h-3.5 w-3.5 text-[#FF5416]" />
                  <span>Step-by-Step: How to Use It From Start to Finish</span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {topic.walkthroughSteps.map((st) => (
                    <div
                      key={st.step}
                      className="rounded-lg border p-2.5 space-y-1"
                      style={{
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-surface)",
                      }}
                    >
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-[#FF5416] px-1.5 py-0.5 font-mono-num text-[10px] font-black text-white">
                          {st.step}
                        </span>
                        <span className="text-[11.5px] font-extrabold text-[var(--ti-text-primary)]">
                          {st.title}
                        </span>
                      </div>
                      <p className="text-[11px] leading-relaxed text-[var(--ti-text-secondary)]">
                        {st.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Every Button & Setting Explained */}
            {topic.buttonGlossary && topic.buttonGlossary.length > 0 && (
              <div
                className="rounded-xl border p-3.5 space-y-2.5"
                style={{
                  borderColor: "var(--ti-border-subtle)",
                  backgroundColor: "var(--ti-bg-elevated)",
                }}
              >
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--ti-text-primary)]">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[var(--ti-profit)]" />
                  <span>Every Button &amp; Setting Explained (With Examples)</span>
                </div>
                <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                  {topic.buttonGlossary.map((g) => (
                    <div
                      key={g.term}
                      className="rounded-lg border p-2.5 space-y-1"
                      style={{
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-surface)",
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11.5px] font-extrabold text-[var(--ti-text-primary)]">
                          {g.term}
                        </span>
                        {g.badge && (
                          <span className="rounded bg-[#FF5416]/15 px-1.5 py-0.5 font-mono-num text-[9.5px] font-bold text-[#FF5416]">
                            {g.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] leading-relaxed text-[var(--ti-text-secondary)]">
                        {g.meaning}
                      </p>
                      {g.example && (
                        <p className="font-mono-num text-[10px] font-semibold text-[var(--ti-profit)]">
                          Example: {g.example}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Concrete Visual Example Strip */}
            {topic.exampleStream && topic.exampleStream.length > 0 && (
              <div
                className="rounded-xl border p-3 space-y-2"
                style={{
                  borderColor: "var(--ti-border-subtle)",
                  backgroundColor: "var(--ti-bg-elevated)",
                }}
              >
                {topic.exampleTitle && (
                  <div className="text-[11px] font-bold text-[var(--ti-text-secondary)]">
                    {topic.exampleTitle}
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-1.5 font-mono-num text-[11px] font-black">
                  {topic.exampleStream.map((step, idx) => {
                    const styleMap: Record<NonNullable<HelpExampleStep["tone"]>, React.CSSProperties> = {
                      neutral: {
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-surface)",
                        color: "var(--ti-text-primary)",
                      },
                      profit: {
                        borderColor: "var(--ti-profit)",
                        backgroundColor: "var(--ti-profit-soft)",
                        color: "var(--ti-profit)",
                      },
                      danger: {
                        borderColor: "var(--ti-danger)",
                        backgroundColor: "var(--ti-danger-soft)",
                        color: "var(--ti-danger)",
                      },
                      accent: {
                        borderColor: "var(--ti-accent-primary)",
                        backgroundColor: "var(--ti-accent-glow)",
                        color: "var(--ti-accent-primary)",
                      },
                    };
                    return (
                      <span
                        key={`${step.label}-${idx}`}
                        className="rounded-lg border px-2 py-1"
                        style={styleMap[step.tone ?? "neutral"]}
                      >
                        {step.label}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Breakdown Cards */}
            <div
              className={`grid grid-cols-1 gap-3 ${
                topic.cards.length > 1 ? "md:grid-cols-2" : ""
              }`}
            >
              {topic.cards.map((card) => {
                const borderColor =
                  card.tone === "profit"
                    ? "var(--ti-profit)"
                    : card.tone === "danger"
                      ? "var(--ti-danger)"
                      : card.tone === "accent"
                        ? "#FF5416"
                        : "var(--ti-border-subtle)";
                const titleColor =
                  card.tone === "profit"
                    ? "var(--ti-profit)"
                    : card.tone === "danger"
                      ? "var(--ti-danger)"
                      : card.tone === "accent"
                        ? "var(--ti-accent-primary)"
                        : "var(--ti-text-primary)";
                const badgeBg =
                  card.tone === "profit"
                    ? "var(--ti-profit-soft)"
                    : card.tone === "danger"
                      ? "var(--ti-danger-soft)"
                      : "var(--ti-accent-glow)";

                return (
                  <div
                    key={card.title}
                    className="rounded-xl border p-3.5 space-y-2.5"
                    style={{
                      borderColor,
                      backgroundColor: "var(--ti-bg-elevated)",
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold" style={{ color: titleColor }}>
                        {card.title}
                      </span>
                      {card.badge && (
                        <span
                          className="rounded-md px-2 py-0.5 text-[9.5px] font-extrabold uppercase"
                          style={{ backgroundColor: badgeBg, color: titleColor }}
                        >
                          {card.badge}
                        </span>
                      )}
                    </div>

                    <ul className="space-y-1.5 text-[11px] leading-relaxed text-[var(--ti-text-secondary)]">
                      {card.bullets.map((b, i) => (
                        <li key={i}>&bull; {b}</li>
                      ))}
                    </ul>

                    {card.footer && (
                      <p
                        className="border-t pt-2 text-[10.5px] leading-relaxed text-[var(--ti-text-muted)]"
                        style={{ borderColor: "var(--ti-border-subtle)" }}
                      >
                        {card.footer}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {topic.safetyRules && topic.safetyRules.length > 0 && (
              <div
                className="rounded-xl border p-3.5 space-y-1.5"
                style={{
                  borderColor: "var(--ti-warning)",
                  backgroundColor: "var(--ti-warning-soft)",
                }}
              >
                <div
                  className="flex items-center gap-1.5 text-xs font-extrabold"
                  style={{ color: "var(--ti-warning)" }}
                >
                  <ShieldAlert className="h-3.5 w-3.5" />
                  <span>Important Safety Rules Before Trading Real Money</span>
                </div>
                <ul className="space-y-1 text-[11px] leading-relaxed text-[var(--ti-text-primary)]">
                  {topic.safetyRules.map((rule, idx) => (
                    <li key={idx}>&bull; {rule}</li>
                  ))}
                </ul>
              </div>
            )}

            {topic.tip && (
              <div
                className="rounded-xl border px-3 py-2 text-[11px] text-[var(--ti-text-secondary)]"
                style={{
                  borderColor: "var(--ti-border-subtle)",
                  backgroundColor: "var(--ti-bg-elevated)",
                }}
              >
                <strong className="text-[var(--ti-accent-primary)]">Pro Tip:</strong> {topic.tip}
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-xl border px-4 py-2 text-xs font-bold text-[var(--ti-text-secondary)] hover:border-[var(--ti-accent-primary)] cursor-pointer"
                style={{
                  borderColor: "var(--ti-border-subtle)",
                  backgroundColor: "var(--ti-bg-elevated)",
                }}
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
