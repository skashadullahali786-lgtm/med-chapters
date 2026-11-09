"use client";

import { useState } from "react";
import {
  Activity,
  Baby,
  Bone,
  Brain,
  Ear,
  Eye,
  FlaskConical,
  Hand,
  HeartPulse,
  Microscope,
  Pill,
  Scale,
  ScanLine,
  Scissors,
  Syringe,
  Users,
  ShieldCheck,
  Library,
  Zap,
  ArrowRight,
  BookOpen,
  CalendarCheck,
  Check,
  Crown,
  Flame,
  Lock,
  Sparkles,
  Stethoscope,
  Timer,
  X,
} from "lucide-react";
import { post, message } from "@/lib/client";
import { withoutCitations as clean } from "@/lib/daily";
import { subjectSlug } from "@/lib/subjects";
import ShareButtons from "./share-buttons";
import Confetti from "./confetti";
import Link from "./plain-link";
import type { HomeData } from "@/lib/home";
import type { Tier } from "@/lib/plans";
import type { ProgressMap } from "@/lib/client";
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
      "Tests from your mistakes, progress dashboard and rank",
      "Download chapters as PDF",
      "Quick-revision sheets",
      "Early access to new chapters",
    ],
  },
];

/** Landing section above the library: what the site is, a sample question, what's new. */
/** A simple picture per subject, so the grid can be scanned at a glance. */
const subjectIcons: Record<string, typeof BookOpen> = {
  Paediatrics: Baby,
  Pediatrics: Baby,
  ENT: Ear,
  Medicine: Stethoscope,
  Surgery: Scissors,
  "Obstetrics & Gynaecology": HeartPulse,
  Ophthalmology: Eye,
  Pharmacology: Pill,
  Microbiology: Microscope,
  Pathology: Microscope,
  Anatomy: Bone,
  Orthopaedics: Bone,
  Physiology: Activity,
  Biochemistry: FlaskConical,
  Psychiatry: Brain,
  "Community Medicine": Users,
  "Forensic Medicine": Scale,
  Dermatology: Hand,
  Radiology: ScanLine,
  Anaesthesia: Syringe,
};

const recent = (date?: string) => !!date && Date.now() - new Date(date).getTime() < 21 * 86400000;

export default function HomeHero({
  home,
  tier,
  progress = {},
}: {
  home: HomeData;
  tier: Tier;
  progress?: ProgressMap;
}) {
  const reader = home.reader;
  const [chosen, setChosen] = useState<number | null>(reader?.answeredToday ?? null);
  const [streak, setStreak] = useState(reader?.streak ?? 0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const sample = home.daily;
  const due = reader ? reader.due.cards + reader.due.missed + reader.due.topics : 0;

  const [celebrate, setCelebrate] = useState(false);
  async function answer(index: number) {
    setChosen(index);
    if (!reader) return;
    setSaving(true);
    try {
      const result = await post<{ selected: number; streak: number }>("/api/daily", {
        selected: index,
      });
      setChosen(result.selected);
      setStreak(result.streak);
      // Every 7th day in a row earns a little celebration.
      if (result.streak > 0 && result.streak % 7 === 0) setCelebrate(true);
    } catch (failure) {
      setError(message(failure));
    } finally {
      setSaving(false);
    }
  }
  const start = home.latest[0];
  const premium = tier === "premium" || tier === "editor";

  return (
    <div className="home">
      {reader && (
        <Link className="home-due" href="/?view=revision">
          <CalendarCheck size={18} aria-hidden="true" />
          {due ? (
            <span>
              <strong>Due today:</strong>{" "}
              {[
                reader.due.cards && `${reader.due.cards} flashcards`,
                reader.due.missed && `${reader.due.missed} missed questions`,
                reader.due.topics && `${reader.due.topics} topics`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
          ) : (
            <span>Nothing due today. Read a new chapter or take a mock test.</span>
          )}
          {streak > 0 && (
            <span className="home-streak">
              <Flame size={15} aria-hidden="true" /> {streak}-day streak
            </span>
          )}
          {due > 0 && (
            <span className="home-due-go">
              Start revision <ArrowRight size={14} aria-hidden="true" />
            </span>
          )}
        </Link>
      )}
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
          <ul className="trust-strip">
            <li>
              <ShieldCheck size={15} aria-hidden="true" /> Reviewed by doctors before publishing
            </li>
            <li>
              <Library size={15} aria-hidden="true" /> Referenced to standard textbooks and
              guidelines
            </li>
            {(home.weeklyAnswers ?? 0) >= 50 && (
              <li>
                <Zap size={15} aria-hidden="true" /> {home.weeklyAnswers!.toLocaleString("en-IN")}{" "}
                answers this week
              </li>
            )}
          </ul>
        </div>

        {sample && (
          <div className="home-sample" aria-labelledby="sample-title">
            <p className="eyebrow home-daily-head" id="sample-title">
              <Sparkles size={15} aria-hidden="true" /> Question of the day
              {streak > 0 && (
                <span className="home-streak">
                  <Flame size={14} aria-hidden="true" /> {streak}
                </span>
              )}
            </p>
            {sample.case && <p className="home-sample-case">{clean(sample.case)}</p>}
            {sample.image && (
              <img className="question-image" src={sample.image} alt="Question image" />
            )}
            <p className="home-sample-question">{clean(sample.question)}</p>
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
                    disabled={chosen !== null || saving}
                    onClick={() => void answer(index)}
                  >
                    <span>{String.fromCharCode(65 + index)}</span>
                    {clean(option)}
                    {state === " right" && <Check size={16} aria-label="Correct answer" />}
                    {state === " wrong" && <X size={16} aria-label="Your answer" />}
                  </button>
                );
              })}
            </div>
            {error && <p className="error-text">{error}</p>}
            {celebrate && <Confetti />}
            {chosen !== null && (
              <div className="home-sample-answer" role="status">
                {celebrate && <strong className="streak-win">🔥 {streak}-day streak!</strong>}
                <strong>{chosen === sample.answer ? "Correct." : "Not quite."}</strong>{" "}
                {clean(sample.explanation)}
                {reader ? (
                  <span className="muted">
                    {chosen === sample.answer
                      ? "Come back tomorrow to keep your streak."
                      : "Saved to Revision → Missed. Come back tomorrow to keep your streak."}
                  </span>
                ) : (
                  <span className="muted">
                    <a href="/signin">Sign in free</a> to keep a daily streak.
                  </span>
                )}
                <a href={"/topic/" + sample.slug}>
                  Read the chapter: {sample.chapter} <ArrowRight size={14} aria-hidden="true" />
                </a>
                <ShareButtons
                  url={"/topic/" + sample.slug}
                  text={"Question of the day on Med Chapters: " + clean(sample.question)}
                  card={{ question: clean(sample.question), options: sample.options.map(clean) }}
                />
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
                <span className="home-card-subject">
                  {chapter.subject}
                  {progress[chapter.slug]?.completed ? (
                    <span className="card-badge done">
                      <Check size={12} aria-hidden="true" /> Done
                    </span>
                  ) : progress[chapter.slug]?.score != null ? (
                    <span className="card-badge">Score {progress[chapter.slug]!.score}%</span>
                  ) : recent(chapter.reviewedAt) ? (
                    <span className="card-badge new">New</span>
                  ) : null}
                </span>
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

      {home.subjects.length > 0 && (
        <section className="home-subjects" aria-labelledby="subjects-title">
          <h2 id="subjects-title">Browse by subject</h2>
          <div className="home-subject-links">
            {home.subjects.map((subject) => {
              const Icon = subjectIcons[subject.name] ?? BookOpen;
              const done = subject.slugs.filter((slug) => progress[slug]?.completed).length;
              return (
                <span key={subject.name} className="home-subject">
                  <a href={"/subject/" + subjectSlug(subject.name)}>
                    <span className="subject-icon" aria-hidden="true">
                      <Icon size={22} />
                    </span>
                    <span className="subject-text">
                      <strong>{subject.name}</strong>
                      <span className="muted">
                        {subject.chapters} {subject.chapters === 1 ? "chapter" : "chapters"} ·{" "}
                        {subject.questions} questions
                      </span>
                    </span>
                  </a>
                  {reader && (
                    <span
                      className="subject-progress"
                      title={`${done} of ${subject.chapters} chapters done`}
                    >
                      <span style={{ width: (done / subject.chapters) * 100 + "%" }} />
                    </span>
                  )}
                  <a className="home-subject-hy" href={"/high-yield/" + subjectSlug(subject.name)}>
                    High-yield facts <ArrowRight size={13} aria-hidden="true" />
                  </a>
                </span>
              );
            })}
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
