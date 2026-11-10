/*
 * Clinical calculators for learning. Each one uses a standard, widely taught formula and
 * shows it on the page. They are study aids: no result here replaces a unit protocol.
 */

export type CalcInput =
  | {
      id: string;
      label: string;
      type: "number";
      unit?: string;
      min: number;
      max: number;
      step?: number;
    }
  | { id: string; label: string; type: "date" }
  | { id: string; label: string; type: "select"; options: { label: string; value: number }[] };

export type CalcResult = { label: string; value: string; note?: string };

export type Calculator = {
  id: string;
  title: string;
  group: "Paediatrics" | "Neonatology" | "Emergency" | "Obstetrics" | "Biochemistry" | "General";
  summary: string;
  inputs: CalcInput[];
  formula: string[];
  caution: string;
  /** Number inputs arrive as numbers, selects as their numeric value, dates as ms timestamps. */
  compute: (values: Record<string, number>) => CalcResult[];
};

const round = (value: number, places = 1) => {
  const factor = 10 ** places;
  return String(Math.round(value * factor) / factor);
};
const day = 86400000;
const date = (ms: number) =>
  new Date(ms).toLocaleDateString("en-IN", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const weeksDays = (days: number) => `${Math.floor(days / 7)} weeks ${Math.floor(days % 7)} days`;
const score = (label: string, id: string, options: string[], from = 0): CalcInput => ({
  id,
  label,
  type: "select",
  options: options.map((text, index) => ({
    label: `${index + from} · ${text}`,
    value: index + from,
  })),
});

export const calculators: Calculator[] = [
  {
    id: "maintenance-fluids",
    title: "Maintenance fluids (Holliday–Segar)",
    group: "Paediatrics",
    summary:
      "Daily and hourly maintenance fluid for a child by weight (the 100-50-20 and 4-2-1 rules).",
    inputs: [
      { id: "weight", label: "Weight", type: "number", unit: "kg", min: 3, max: 80, step: 0.1 },
    ],
    formula: [
      "First 10 kg: 100 mL/kg/day (4 mL/kg/h)",
      "Next 10 kg: 50 mL/kg/day (2 mL/kg/h)",
      "Each kg above 20: 20 mL/kg/day (1 mL/kg/h)",
    ],
    caution:
      "Not for neonates in the first weeks of life. Restrict or adjust in illness with raised ADH, renal or cardiac disease; follow your unit's maximum.",
    compute: ({ weight }) => {
      const daily =
        Math.min(weight, 10) * 100 +
        Math.max(Math.min(weight, 20) - 10, 0) * 50 +
        Math.max(weight - 20, 0) * 20;
      const hourly =
        Math.min(weight, 10) * 4 +
        Math.max(Math.min(weight, 20) - 10, 0) * 2 +
        Math.max(weight - 20, 0);
      return [
        { label: "Daily maintenance", value: round(daily, 0) + " mL/day" },
        { label: "Hourly rate (4-2-1 rule)", value: round(hourly, 0) + " mL/h" },
      ];
    },
  },
  {
    id: "dehydration-deficit",
    title: "Fluid deficit in dehydration",
    group: "Paediatrics",
    summary: "Estimated fluid deficit from weight and percentage dehydration.",
    inputs: [
      { id: "weight", label: "Weight", type: "number", unit: "kg", min: 2, max: 80, step: 0.1 },
      { id: "percent", label: "Dehydration", type: "number", unit: "%", min: 1, max: 15, step: 1 },
    ],
    formula: ["Deficit (mL) = weight (kg) × % dehydration × 10"],
    caution:
      "The percentage is a clinical estimate. Rate and fluid type depend on the cause, sodium and shock; follow WHO/IAP plans and your unit protocol.",
    compute: ({ weight, percent }) => [
      { label: "Estimated deficit", value: round(weight * percent * 10, 0) + " mL" },
    ],
  },
  {
    id: "ett-size",
    title: "Endotracheal tube size (child over 1 year)",
    group: "Emergency",
    summary: "Age-based tube size and oral insertion depth for children.",
    inputs: [
      { id: "age", label: "Age", type: "number", unit: "years", min: 1, max: 14, step: 0.5 },
    ],
    formula: [
      "Uncuffed tube internal diameter (mm) = age/4 + 4",
      "Cuffed tube internal diameter (mm) = age/4 + 3.5",
      "Oral depth at lips (cm) = age/2 + 12",
    ],
    caution:
      "A starting estimate only: keep tubes half a size smaller and larger ready, and confirm position clinically, with capnography and on X-ray.",
    compute: ({ age }) => [
      { label: "Uncuffed tube", value: round(age / 4 + 4) + " mm ID" },
      { label: "Cuffed tube", value: round(age / 4 + 3.5) + " mm ID" },
      { label: "Oral depth at lips", value: round(age / 2 + 12) + " cm" },
    ],
  },
  {
    id: "apgar",
    title: "APGAR score",
    group: "Neonatology",
    summary: "Five-sign newborn score at 1 and 5 minutes.",
    inputs: [
      score("Appearance (colour)", "a", [
        "Blue or pale all over",
        "Body pink, limbs blue",
        "Pink all over",
      ]),
      score("Pulse (heart rate)", "p", ["Absent", "Below 100/min", "100/min or more"]),
      score("Grimace (reflex irritability)", "g", [
        "No response",
        "Grimace",
        "Cry, cough or sneeze",
      ]),
      score("Activity (muscle tone)", "t", ["Limp", "Some flexion", "Active movement"]),
      score("Respiration", "r", ["Absent", "Slow or irregular", "Good, crying"]),
    ],
    formula: ["Sum of five signs, each scored 0, 1 or 2 (maximum 10)"],
    caution:
      "The score describes the baby's condition; it does not decide when to start resuscitation, which follows the NRP algorithm.",
    compute: ({ a, p, g, t, r }) => {
      const total = a + p + g + t + r;
      return [
        {
          label: "APGAR score",
          value: total + " / 10",
          note:
            total >= 7 ? "7–10: reassuring" : total >= 4 ? "4–6: moderately abnormal" : "0–3: low",
        },
      ];
    },
  },
  {
    id: "corrected-age",
    title: "Corrected age for a preterm baby",
    group: "Neonatology",
    summary: "Age adjusted for prematurity, used for growth and development up to about 2 years.",
    inputs: [
      { id: "dob", label: "Date of birth", type: "date" },
      {
        id: "ga",
        label: "Gestation at birth",
        type: "number",
        unit: "weeks",
        min: 22,
        max: 36,
        step: 1,
      },
    ],
    formula: ["Corrected age = chronological age − (40 weeks − gestation at birth)"],
    caution: "Use chronological age for immunisation timing.",
    compute: ({ dob, ga }) => {
      const chronological = Math.floor((Date.now() - dob) / day);
      if (!(chronological >= 0))
        return [{ label: "Corrected age", value: "Enter a past date of birth" }];
      const corrected = chronological - (40 - ga) * 7;
      return [
        { label: "Chronological age", value: weeksDays(chronological) },
        {
          label: "Corrected age",
          value: corrected >= 0 ? weeksDays(corrected) : `${weeksDays(-corrected)} before term`,
        },
      ];
    },
  },
  {
    id: "edd",
    title: "Expected date of delivery (Naegele's rule)",
    group: "Obstetrics",
    summary: "Due date and current gestational age from the last menstrual period.",
    inputs: [{ id: "lmp", label: "First day of last menstrual period", type: "date" }],
    formula: ["EDD = LMP + 280 days (LMP + 9 months + 7 days)"],
    caution:
      "Assumes a regular 28-day cycle. An early dating scan is more reliable when it differs.",
    compute: ({ lmp }) => {
      const days = Math.floor((Date.now() - lmp) / day);
      return [
        { label: "Expected date of delivery", value: date(lmp + 280 * day) },
        {
          label: "Gestational age today",
          value: days >= 0 && days <= 310 ? weeksDays(days) : "LMP is outside a pregnancy's range",
        },
      ];
    },
  },
  {
    id: "gcs",
    title: "Glasgow Coma Scale",
    group: "Emergency",
    summary: "Eye, verbal and motor responses (adult and older child scale).",
    inputs: [
      score("Eye opening", "e", ["None", "To pressure", "To sound", "Spontaneous"], 1),
      score("Verbal response", "v", ["None", "Sounds", "Words", "Confused", "Orientated"], 1),
      score(
        "Best motor response",
        "m",
        [
          "None",
          "Extension",
          "Abnormal flexion",
          "Normal flexion (withdrawal)",
          "Localising",
          "Obeys commands",
        ],
        1,
      ),
    ],
    formula: ["GCS = E (1–4) + V (1–5) + M (1–6), range 3–15"],
    caution:
      "Report the components (E, V, M) as well as the total. Young children need the paediatric verbal scale.",
    compute: ({ e, v, m }) => {
      const total = e + v + m;
      return [
        {
          label: "GCS",
          value: `${total} / 15 (E${e} V${v} M${m})`,
          note:
            total >= 13
              ? "13–15: mild head injury range"
              : total >= 9
                ? "9–12: moderate head injury range"
                : "8 or less: severe head injury range",
        },
      ];
    },
  },
  {
    id: "parkland",
    title: "Parkland formula (burns)",
    group: "Emergency",
    summary: "Crystalloid estimate for the first 24 hours after a major burn.",
    inputs: [
      { id: "weight", label: "Weight", type: "number", unit: "kg", min: 3, max: 150, step: 0.5 },
      {
        id: "tbsa",
        label: "Burn area (partial and full thickness)",
        type: "number",
        unit: "% TBSA",
        min: 1,
        max: 100,
        step: 1,
      },
    ],
    formula: [
      "Fluid in 24 h (mL) = 4 × weight (kg) × % TBSA burned",
      "Half in the first 8 hours from the time of the burn, the rest over the next 16 hours",
    ],
    caution:
      "A starting estimate, titrated to urine output. Children also need maintenance fluid. Do not count superficial (erythema-only) burns.",
    compute: ({ weight, tbsa }) => {
      const total = 4 * weight * tbsa;
      return [
        { label: "Total in first 24 hours", value: round(total, 0) + " mL" },
        { label: "First 8 hours (from time of burn)", value: round(total / 2, 0) + " mL" },
        { label: "Next 16 hours", value: round(total / 2, 0) + " mL" },
      ];
    },
  },
  {
    id: "anion-gap",
    title: "Anion gap",
    group: "Biochemistry",
    summary: "Serum anion gap, with the correction for low albumin.",
    inputs: [
      { id: "na", label: "Sodium", type: "number", unit: "mEq/L", min: 100, max: 180, step: 1 },
      { id: "cl", label: "Chloride", type: "number", unit: "mEq/L", min: 60, max: 140, step: 1 },
      { id: "hco3", label: "Bicarbonate", type: "number", unit: "mEq/L", min: 2, max: 45, step: 1 },
      { id: "albumin", label: "Albumin", type: "number", unit: "g/dL", min: 1, max: 6, step: 0.1 },
    ],
    formula: [
      "Anion gap = Na − (Cl + HCO₃)",
      "Albumin-corrected gap = anion gap + 2.5 × (4 − albumin in g/dL)",
    ],
    caution:
      "Reference ranges vary by laboratory (commonly about 8–12 mEq/L when potassium is not included).",
    compute: ({ na, cl, hco3, albumin }) => {
      const gap = na - (cl + hco3);
      return [
        { label: "Anion gap", value: round(gap) + " mEq/L" },
        {
          label: "Albumin-corrected anion gap",
          value: round(gap + 2.5 * (4 - albumin)) + " mEq/L",
        },
      ];
    },
  },
  {
    id: "corrected-calcium",
    title: "Corrected calcium",
    group: "Biochemistry",
    summary: "Total calcium adjusted for a low or high albumin.",
    inputs: [
      {
        id: "ca",
        label: "Total calcium",
        type: "number",
        unit: "mg/dL",
        min: 3,
        max: 18,
        step: 0.1,
      },
      { id: "albumin", label: "Albumin", type: "number", unit: "g/dL", min: 1, max: 6, step: 0.1 },
    ],
    formula: ["Corrected calcium (mg/dL) = measured calcium + 0.8 × (4 − albumin in g/dL)"],
    caution: "An approximation; ionised calcium is the reliable measure in critical illness.",
    compute: ({ ca, albumin }) => [
      { label: "Corrected calcium", value: round(ca + 0.8 * (4 - albumin), 2) + " mg/dL" },
    ],
  },
  {
    id: "corrected-sodium",
    title: "Corrected sodium in hyperglycaemia",
    group: "Biochemistry",
    summary: "Sodium adjusted for the dilutional effect of high glucose.",
    inputs: [
      {
        id: "na",
        label: "Measured sodium",
        type: "number",
        unit: "mEq/L",
        min: 100,
        max: 180,
        step: 1,
      },
      {
        id: "glucose",
        label: "Glucose",
        type: "number",
        unit: "mg/dL",
        min: 100,
        max: 1500,
        step: 1,
      },
    ],
    formula: ["Corrected Na = measured Na + 1.6 × (glucose − 100) / 100"],
    caution: "Some sources use a factor of 2.4 at very high glucose; state which you used.",
    compute: ({ na, glucose }) => [
      { label: "Corrected sodium", value: round(na + (1.6 * (glucose - 100)) / 100) + " mEq/L" },
    ],
  },
  {
    id: "qtc",
    title: "Corrected QT interval (Bazett)",
    group: "General",
    summary: "QT interval corrected for heart rate.",
    inputs: [
      { id: "qt", label: "QT interval", type: "number", unit: "ms", min: 200, max: 700, step: 1 },
      { id: "hr", label: "Heart rate", type: "number", unit: "/min", min: 30, max: 220, step: 1 },
    ],
    formula: ["QTc = QT / √RR, where RR (seconds) = 60 / heart rate"],
    caution: "Bazett over-corrects at fast heart rates and under-corrects at slow ones.",
    compute: ({ qt, hr }) => [
      { label: "QTc (Bazett)", value: round(qt / Math.sqrt(60 / hr), 0) + " ms" },
    ],
  },
  {
    id: "bsa",
    title: "Body surface area (Mosteller)",
    group: "General",
    summary: "Body surface area from height and weight.",
    inputs: [
      { id: "weight", label: "Weight", type: "number", unit: "kg", min: 1, max: 200, step: 0.1 },
      {
        id: "height",
        label: "Height or length",
        type: "number",
        unit: "cm",
        min: 30,
        max: 220,
        step: 0.5,
      },
    ],
    formula: ["BSA (m²) = √(height in cm × weight in kg / 3600)"],
    caution: "Check any BSA-based dose against the drug's own protocol.",
    compute: ({ weight, height }) => [
      { label: "Body surface area", value: round(Math.sqrt((height * weight) / 3600), 2) + " m²" },
    ],
  },
  {
    id: "bmi",
    title: "Body mass index",
    group: "General",
    summary: "Weight for height in adults.",
    inputs: [
      { id: "weight", label: "Weight", type: "number", unit: "kg", min: 10, max: 250, step: 0.1 },
      { id: "height", label: "Height", type: "number", unit: "cm", min: 80, max: 220, step: 0.5 },
    ],
    formula: ["BMI = weight (kg) / height (m)²"],
    caution: "In children, interpret BMI on age- and sex-specific charts, not adult cut-offs.",
    compute: ({ weight, height }) => [
      { label: "BMI", value: round(weight / (height / 100) ** 2) + " kg/m²" },
    ],
  },
];

export const calculatorById = (id: string) => calculators.find((item) => item.id === id);
