"use client";

import { useState } from "react";
import { ArrowRight, BookOpen, Check, Crown, Lock, Stethoscope, Timer, X } from "lucide-react";
import type { HomeData } from "@/lib/home";
import type { Tier } from "@/lib/plans";
import { premiumPlans } from "@/lib/plans";

const plans = [
  {
    name: "Visitor",
    price: "No account",
    items: ["Introduction and first 2 sections", "One sample question"],
  },
  {
    name: "Free account",
    price: "₹0 · Google sign-in",
    items: [
      "Every chapter in full",
      "2 questions + 1 case per chapter",
      "Saved progress and revision",
      "5-question mock test sampler",
    ],
  },
  {
    name: "Premium",
    price: `from ₹${premiumPlans[0].price}/month`,
    items: [
      "Every question and clinical case",
      "Timed mock tests up to 50 questions",
      "Download chapters as PDF",
      "Quick-revision sheets",
      "Early access to new chapters",
    ],
  },
];

/** Landing section above the library: what the site is, a sample question, what's new. */
export default function HomeHero({ home, tier }: { home: HomeData; tier: Tier }) {
  const [chosen, setChosen] = useState<number | null>(null);
  const sample = home.sample;
  const start = home.latest[0];
  const premium = tier === "premium" || tier === "editor";

  return (
    <div className="home">
      <section className="home-hero" aria-labelledby="home-title">
        <div className="home-copy">
          <p className="eyebrow">
            <Stethoscope size={15} aria-hidden="true" /> NEET-PG · INI-CET · MBBS exams
          </p>
          <h1 id="home-title">High-yield medicine, one clear chapter at a time.</h1>
          <p className="home-lede">
            Illustrated notes, flowcharts and exam-style questions with explanations. Every chapter
            is checked by a doctor before it goes live.
          </p>
          <div className="home-actions">
            {start && (
              <a className="primary" href={"/topic/" + start.slug}>
                <BookOpen size={16} aria-hidden="true" /> Start reading
              </a>
            )}
            {tier === "visitor" ? (
              <a className="secondary" href="/signin">
                Sign in free
              </a>
            ) : premium ? (
              <a className="secondary" href="/test">
                <Timer size={16} aria-hidden="true" /> Take a mock test
              </a>
            ) : (
              <a className="secondary" href="/premium">
                <Crown size={16} aria-hidden="true" /> Go Premium
              </a>
            )}
          </div>
          <ul className="home-stats">
            <li>
              <strong>{home.chapters}</strong> {home.chapters === 1 ? "chapter" : "chapters"}
            </li>
            <li>
              <strong>{home.questions}</strong> practice questions
            </li>
            <li>
              <Check size={15} aria-hidden="true" /> Doctor-reviewed
            </li>
          </ul>
        </div>

        {sample && (
          <div className="home-sample" aria-labelledby="sample-title">
            <p className="eyebrow" id="sample-title">
              Try a question
            </p>
            {sample.case && <p className="home-sample-case">{sample.case}</p>}
            <p className="home-sample-question">{sample.question}</p>
            <div className="home-sample-options">
              {sample.options.map((option, index) => {
                const state =
                  chosen === null
                    ? ""
                    : index === sample.answer
                      ? " right"
                      : index === chosen
                        ? " wrong"
                        : "";
                return (
                  <button
                    key={index}
                    className={"test-option" + state}
                    disabled={chosen !== null}
                    onClick={() => setChosen(index)}
                  >
                    <span>{String.fromCharCode(65 + index)}</span>
                    {option}
                    {state === " right" && <Check size={16} aria-label="Correct answer" />}
                    {state === " wrong" && <X size={16} aria-label="Your answer" />}
                  </button>
                );
              })}
            </div>
            {chosen !== null && (
              <div className="home-sample-answer" role="status">
                <strong>{chosen === sample.answer ? "Correct." : "Not quite."}</strong>{" "}
                {sample.explanation}
                <a href={"/topic/" + sample.slug + (tier === "visitor" ? "" : "#practice")}>
                  {tier === "visitor" ? "Read the chapter" : "More questions"}: {sample.chapter}{" "}
                  <ArrowRight size={14} aria-hidden="true" />
                </a>
              </div>
            )}
          </div>
        )}
      </section>

      {home.latest.length > 0 && (
        <section className="home-latest" aria-labelledby="latest-title">
          <h2 id="latest-title">New chapters</h2>
          <div className="home-cards">
            {home.latest.map((chapter) => (
              <a className="home-card" key={chapter.slug} href={"/topic/" + chapter.slug}>
                <span className="home-card-subject">{chapter.subject}</span>
                <strong>{chapter.title}</strong>
                <span className="home-card-summary">{chapter.summary}</span>
                <span className="home-card-meta">
                  {chapter.questions} questions <ArrowRight size={14} aria-hidden="true" />
                </span>
              </a>
            ))}
          </div>
        </section>
      )}

      {!premium && (
        <section className="home-plans" aria-labelledby="plans-title">
          <h2 id="plans-title">Start free, upgrade when you want more practice</h2>
          <div className="home-plan-grid">
            {plans.map((plan) => (
              <div
                key={plan.name}
                className={
                  "home-plan" +
                  (plan.name === "Premium" ? " featured" : "") +
                  ((tier === "visitor" && plan.name === "Visitor") ||
                  (tier === "free" && plan.name === "Free account")
                    ? " current"
                    : "")
                }
              >
                <h3>
                  {plan.name === "Premium" && <Crown size={16} aria-hidden="true" />} {plan.name}
                </h3>
                <p className="muted">{plan.price}</p>
                <ul>
                  {plan.items.map((item) => (
                    <li key={item}>
                      <Check size={14} aria-hidden="true" /> {item}
                    </li>
                  ))}
                </ul>
                {plan.name === "Free account" && tier === "visitor" && (
                  <a className="secondary" href="/signin">
                    Sign in free
                  </a>
                )}
                {plan.name === "Premium" && (
                  <a className="primary" href="/premium">
                    See plans
                  </a>
                )}
                {plan.name === "Visitor" && tier === "visitor" && (
                  <span className="muted home-plan-note">
                    <Lock size={13} aria-hidden="true" /> You are here
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
