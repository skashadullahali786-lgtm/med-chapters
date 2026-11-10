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

/** "normal" / "caution" / "alert" colour the interpretation; omit for neutral results. */
export type CalcLevel = "normal" | "caution" | "alert";
export type CalcResult = { label: string; value: string; note?: string; level?: CalcLevel };

export const calculatorGroups = [
  "Paediatrics",
  "Neonatology",
  "Obstetrics",
  "Emergency & critical care",
  "Renal & electrolytes",
  "Haematology",
  "Cardiology",
  "Hepatology & GI",
  "Surgery",
  "General",
] as const;
export type CalculatorGroup = (typeof calculatorGroups)[number];

export type Calculator = {
  id: string;
  title: string;
  group: CalculatorGroup;
  /** "score" adds up points; "formula" computes a value. */
  kind: "score" | "formula";
  /** Who first described it, for readers who want the original. */
  basedOn?: string;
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
    kind: "formula",
    basedOn: "Holliday and Segar, Pediatrics 1957",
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
    kind: "formula",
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
    kind: "formula",
    title: "Endotracheal tube size (child over 1 year)",
    group: "Emergency & critical care",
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
    kind: "score",
    basedOn: "Virginia Apgar, 1953",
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
          level: total >= 7 ? "normal" : total >= 4 ? "caution" : "alert",
        },
      ];
    },
  },
  {
    id: "corrected-age",
    kind: "formula",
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
    kind: "formula",
    basedOn: "Naegele's rule",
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
    kind: "score",
    basedOn: "Teasdale and Jennett, Lancet 1974",
    title: "Glasgow Coma Scale",
    group: "Emergency & critical care",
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
          level: total >= 13 ? "normal" : total >= 9 ? "caution" : "alert",
        },
      ];
    },
  },
  {
    id: "parkland",
    kind: "formula",
    basedOn: "Baxter and Shires, 1968",
    title: "Parkland formula (burns)",
    group: "Emergency & critical care",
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
    kind: "formula",
    title: "Anion gap",
    group: "Renal & electrolytes",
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
    kind: "formula",
    basedOn: "Payne et al., BMJ 1973",
    title: "Corrected calcium",
    group: "Renal & electrolytes",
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
    kind: "formula",
    basedOn: "Katz, NEJM 1973",
    title: "Corrected sodium in hyperglycaemia",
    group: "Renal & electrolytes",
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
    kind: "formula",
    basedOn: "Bazett, 1920",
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
    kind: "formula",
    basedOn: "Mosteller, NEJM 1987",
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
    kind: "formula",
    title: "Body mass index",
    group: "General",
    summary: "Weight for height in adults.",
    inputs: [
      { id: "weight", label: "Weight", type: "number", unit: "kg", min: 10, max: 250, step: 0.1 },
      { id: "height", label: "Height", type: "number", unit: "cm", min: 80, max: 220, step: 0.5 },
    ],
    formula: [
      "BMI = weight (kg) / height (m)²",
      "Indian adults (Asian cut-offs): normal 18.5–22.9, overweight 23–24.9, obese 25 or more",
      "WHO international: normal 18.5–24.9, overweight 25–29.9, obese 30 or more",
    ],
    caution:
      "In children, interpret BMI on age- and sex-specific charts (IAP or WHO), not adult cut-offs.",
    compute: ({ weight, height }) => {
      const bmi = weight / (height / 100) ** 2;
      const indian =
        bmi < 18.5 ? "Underweight" : bmi < 23 ? "Normal" : bmi < 25 ? "Overweight" : "Obese";
      const who =
        bmi < 18.5 ? "Underweight" : bmi < 25 ? "Normal" : bmi < 30 ? "Overweight" : "Obese";
      return [
        {
          label: "BMI",
          value: round(bmi) + " kg/m²",
          note: `Indian cut-offs: ${indian} · WHO international: ${who}`,
          level:
            indian === "Normal"
              ? "normal"
              : indian === "Overweight" || indian === "Underweight"
                ? "caution"
                : "alert",
        },
      ];
    },
  },
  // ---------- Renal & electrolytes ----------
  {
    id: "egfr-ckd-epi",
    kind: "formula",
    basedOn: "CKD-EPI creatinine equation, 2021 (Inker et al., NEJM 2021)",
    title: "eGFR (CKD-EPI 2021, adults)",
    group: "Renal & electrolytes",
    summary:
      "Estimated glomerular filtration rate from serum creatinine, age and sex, with the CKD stage.",
    inputs: [
      {
        id: "scr",
        label: "Serum creatinine",
        type: "number",
        unit: "mg/dL",
        min: 0.1,
        max: 20,
        step: 0.01,
      },
      { id: "age", label: "Age", type: "number", unit: "years", min: 18, max: 110, step: 1 },
      {
        id: "sex",
        label: "Sex",
        type: "select",
        options: [
          { label: "Female", value: 1 },
          { label: "Male", value: 0 },
        ],
      },
    ],
    formula: [
      "eGFR = 142 × min(Scr/κ, 1)^α × max(Scr/κ, 1)^−1.200 × 0.9938^age × 1.012 (if female)",
      "κ = 0.7 (female) or 0.9 (male); α = −0.241 (female) or −0.302 (male); Scr in mg/dL",
    ],
    caution:
      "Valid only in a steady state of creatinine, in adults. Not for acute kidney injury, pregnancy, extremes of muscle mass or drug dosing that specifies Cockcroft–Gault.",
    compute: ({ scr, age, sex }) => {
      const female = sex === 1;
      const k = female ? 0.7 : 0.9;
      const a = female ? -0.241 : -0.302;
      const egfr =
        142 *
        Math.min(scr / k, 1) ** a *
        Math.max(scr / k, 1) ** -1.2 *
        0.9938 ** age *
        (female ? 1.012 : 1);
      const stage =
        egfr >= 90
          ? "G1 (normal or high)"
          : egfr >= 60
            ? "G2 (mildly decreased)"
            : egfr >= 45
              ? "G3a (mild to moderate)"
              : egfr >= 30
                ? "G3b (moderate to severe)"
                : egfr >= 15
                  ? "G4 (severely decreased)"
                  : "G5 (kidney failure)";
      return [
        {
          label: "eGFR",
          value: round(egfr, 0) + " mL/min/1.73 m²",
          note: "CKD stage " + stage + " if persistent over 3 months",
          level: egfr >= 60 ? "normal" : egfr >= 30 ? "caution" : "alert",
        },
      ];
    },
  },
  {
    id: "schwartz",
    kind: "formula",
    basedOn: "Bedside Schwartz equation (Schwartz et al., JASN 2009)",
    title: "eGFR in children (bedside Schwartz)",
    group: "Renal & electrolytes",
    summary: "Estimated GFR in children from height and serum creatinine.",
    inputs: [
      { id: "height", label: "Height", type: "number", unit: "cm", min: 40, max: 200, step: 0.5 },
      {
        id: "scr",
        label: "Serum creatinine",
        type: "number",
        unit: "mg/dL",
        min: 0.1,
        max: 15,
        step: 0.01,
      },
    ],
    formula: ["eGFR (mL/min/1.73 m²) = 0.413 × height (cm) / serum creatinine (mg/dL)"],
    caution:
      "Developed with enzymatic creatinine in children aged 1–16 years with CKD; less reliable in infants, in acute kidney injury and with low muscle mass.",
    compute: ({ height, scr }) => {
      const egfr = (0.413 * height) / scr;
      return [
        {
          label: "eGFR",
          value: round(egfr, 0) + " mL/min/1.73 m²",
          level: egfr >= 90 ? "normal" : egfr >= 60 ? "caution" : "alert",
        },
      ];
    },
  },
  {
    id: "cockcroft-gault",
    kind: "formula",
    basedOn: "Cockcroft and Gault, Nephron 1976",
    title: "Creatinine clearance (Cockcroft–Gault)",
    group: "Renal & electrolytes",
    summary: "Estimated creatinine clearance, still used for many drug-dose adjustments.",
    inputs: [
      { id: "age", label: "Age", type: "number", unit: "years", min: 18, max: 110, step: 1 },
      { id: "weight", label: "Weight", type: "number", unit: "kg", min: 25, max: 250, step: 0.5 },
      {
        id: "scr",
        label: "Serum creatinine",
        type: "number",
        unit: "mg/dL",
        min: 0.1,
        max: 20,
        step: 0.01,
      },
      {
        id: "sex",
        label: "Sex",
        type: "select",
        options: [
          { label: "Female", value: 1 },
          { label: "Male", value: 0 },
        ],
      },
    ],
    formula: [
      "CrCl (mL/min) = (140 − age) × weight (kg) / (72 × serum creatinine in mg/dL)",
      "Multiply by 0.85 for females",
    ],
    caution:
      "Overestimates clearance in obesity and oedema (consider ideal or adjusted body weight) and is unreliable when creatinine is changing.",
    compute: ({ age, weight, scr, sex }) => {
      const crcl = (((140 - age) * weight) / (72 * scr)) * (sex === 1 ? 0.85 : 1);
      return [
        {
          label: "Creatinine clearance",
          value: round(crcl, 0) + " mL/min",
          level: crcl >= 60 ? "normal" : crcl >= 30 ? "caution" : "alert",
        },
      ];
    },
  },
  {
    id: "fena",
    kind: "formula",
    title: "Fractional excretion of sodium (FENa)",
    group: "Renal & electrolytes",
    summary: "Helps separate prerenal from intrinsic renal causes of acute kidney injury.",
    inputs: [
      {
        id: "una",
        label: "Urine sodium",
        type: "number",
        unit: "mEq/L",
        min: 1,
        max: 300,
        step: 1,
      },
      {
        id: "pna",
        label: "Plasma sodium",
        type: "number",
        unit: "mEq/L",
        min: 100,
        max: 180,
        step: 1,
      },
      {
        id: "ucr",
        label: "Urine creatinine",
        type: "number",
        unit: "mg/dL",
        min: 1,
        max: 500,
        step: 0.1,
      },
      {
        id: "pcr",
        label: "Plasma creatinine",
        type: "number",
        unit: "mg/dL",
        min: 0.1,
        max: 20,
        step: 0.01,
      },
    ],
    formula: ["FENa (%) = (urine Na × plasma creatinine) / (plasma Na × urine creatinine) × 100"],
    caution:
      "Unreliable after diuretics (consider fractional excretion of urea) and in chronic kidney disease. Some intrinsic causes (contrast, myoglobinuria) can give a low value.",
    compute: ({ una, pna, ucr, pcr }) => {
      const fena = ((una * pcr) / (pna * ucr)) * 100;
      return [
        {
          label: "FENa",
          value: round(fena, 2) + " %",
          note:
            fena < 1
              ? "Below 1%: suggests a prerenal cause"
              : fena > 2
                ? "Above 2%: suggests intrinsic renal injury (e.g. ATN)"
                : "1–2%: indeterminate",
          level: fena < 1 ? "caution" : fena > 2 ? "alert" : undefined,
        },
      ];
    },
  },
  {
    id: "osmolality",
    kind: "formula",
    title: "Serum osmolality and osmolal gap",
    group: "Renal & electrolytes",
    summary: "Calculated osmolality, and the gap from a measured value (toxic alcohols, mannitol).",
    inputs: [
      { id: "na", label: "Sodium", type: "number", unit: "mEq/L", min: 100, max: 180, step: 1 },
      {
        id: "glucose",
        label: "Glucose",
        type: "number",
        unit: "mg/dL",
        min: 20,
        max: 2000,
        step: 1,
      },
      {
        id: "bun",
        label: "Blood urea nitrogen (BUN)",
        type: "number",
        unit: "mg/dL",
        min: 1,
        max: 250,
        step: 1,
      },
      {
        id: "measured",
        label: "Measured osmolality (0 if not done)",
        type: "number",
        unit: "mOsm/kg",
        min: 0,
        max: 500,
        step: 1,
      },
    ],
    formula: [
      "Calculated osmolality = 2 × Na + glucose/18 + BUN/2.8",
      "Osmolal gap = measured − calculated (normal under about 10)",
      "If your lab reports urea, BUN = urea (mg/dL) / 2.14",
    ],
    caution:
      "Normal ranges vary by laboratory. A normal gap does not exclude toxic alcohol poisoning late after ingestion.",
    compute: ({ na, glucose, bun, measured }) => {
      const calculated = 2 * na + glucose / 18 + bun / 2.8;
      const results: CalcResult[] = [
        { label: "Calculated osmolality", value: round(calculated, 0) + " mOsm/kg" },
      ];
      if (measured > 0) {
        const gap = measured - calculated;
        results.push({
          label: "Osmolal gap",
          value: round(gap, 0) + " mOsm/kg",
          note:
            gap > 10
              ? "Raised: consider toxic alcohols, mannitol, ketoacidosis"
              : "Within the usual range",
          level: gap > 10 ? "alert" : "normal",
        });
      }
      return results;
    },
  },
  {
    id: "winters",
    kind: "formula",
    basedOn: "Winters' formula (Albert, Dell and Winters, 1967)",
    title: "Expected PaCO₂ in metabolic acidosis (Winters' formula)",
    group: "Renal & electrolytes",
    summary: "Checks whether breathing compensation for a metabolic acidosis is appropriate.",
    inputs: [
      { id: "hco3", label: "Bicarbonate", type: "number", unit: "mEq/L", min: 2, max: 30, step: 1 },
      {
        id: "paco2",
        label: "Measured PaCO₂ (0 to skip)",
        type: "number",
        unit: "mmHg",
        min: 0,
        max: 120,
        step: 1,
      },
    ],
    formula: ["Expected PaCO₂ = 1.5 × HCO₃ + 8 (± 2)"],
    caution: "Applies to primary metabolic acidosis only.",
    compute: ({ hco3, paco2 }) => {
      const expected = 1.5 * hco3 + 8;
      const results: CalcResult[] = [
        {
          label: "Expected PaCO₂",
          value: `${round(expected - 2, 0)}–${round(expected + 2, 0)} mmHg`,
        },
      ];
      if (paco2 > 0)
        results.push(
          paco2 > expected + 2
            ? {
                label: "Interpretation",
                value: "Higher than expected",
                note: "Additional respiratory acidosis",
                level: "alert",
              }
            : paco2 < expected - 2
              ? {
                  label: "Interpretation",
                  value: "Lower than expected",
                  note: "Additional respiratory alkalosis",
                  level: "caution",
                }
              : { label: "Interpretation", value: "Appropriate compensation", level: "normal" },
        );
      return results;
    },
  },
  {
    id: "free-water-deficit",
    kind: "formula",
    title: "Free water deficit (hypernatraemia)",
    group: "Renal & electrolytes",
    summary: "Water needed to bring a high sodium back to 140 mEq/L.",
    inputs: [
      {
        id: "na",
        label: "Serum sodium",
        type: "number",
        unit: "mEq/L",
        min: 141,
        max: 200,
        step: 1,
      },
      { id: "weight", label: "Weight", type: "number", unit: "kg", min: 2, max: 200, step: 0.1 },
      {
        id: "factor",
        label: "Patient",
        type: "select",
        options: [
          { label: "Child or adult man (0.6)", value: 0.6 },
          { label: "Adult woman or older man (0.5)", value: 0.5 },
          { label: "Older woman (0.45)", value: 0.45 },
        ],
      },
    ],
    formula: [
      "Total body water = weight × factor",
      "Free water deficit (L) = total body water × (Na / 140 − 1)",
    ],
    caution:
      "Correct slowly: limit the fall in sodium (commonly no more than 10–12 mEq/L in 24 hours) to avoid cerebral oedema; add ongoing losses and follow your unit protocol.",
    compute: ({ na, weight, factor }) => [
      { label: "Free water deficit", value: round(weight * factor * (na / 140 - 1), 1) + " L" },
    ],
  },
  // ---------- Emergency & critical care ----------
  {
    id: "aa-gradient",
    kind: "formula",
    title: "A–a oxygen gradient",
    group: "Emergency & critical care",
    summary:
      "Alveolar–arterial oxygen difference, to separate hypoventilation from lung causes of hypoxaemia.",
    inputs: [
      { id: "fio2", label: "FiO₂", type: "number", unit: "%", min: 21, max: 100, step: 1 },
      { id: "pao2", label: "PaO₂", type: "number", unit: "mmHg", min: 20, max: 600, step: 1 },
      { id: "paco2", label: "PaCO₂", type: "number", unit: "mmHg", min: 10, max: 150, step: 1 },
      { id: "age", label: "Age", type: "number", unit: "years", min: 1, max: 110, step: 1 },
    ],
    formula: [
      "PAO₂ = FiO₂ × (760 − 47) − PaCO₂ / 0.8 (sea level)",
      "A–a gradient = PAO₂ − PaO₂; expected (room air) ≈ age/4 + 4",
    ],
    caution:
      "The normal gradient rises with FiO₂; interpret at room air where possible. Assumes sea-level pressure.",
    compute: ({ fio2, pao2, paco2, age }) => {
      const alveolar = (fio2 / 100) * 713 - paco2 / 0.8;
      const gradient = alveolar - pao2;
      const expected = age / 4 + 4;
      return [
        { label: "Alveolar PAO₂", value: round(alveolar, 0) + " mmHg" },
        {
          label: "A–a gradient",
          value: round(gradient, 0) + " mmHg",
          note: `Expected for age on room air ≈ ${round(expected, 0)} mmHg`,
          level: gradient > expected ? "alert" : "normal",
        },
      ];
    },
  },
  {
    id: "pf-ratio",
    kind: "formula",
    basedOn: "Berlin definition of ARDS, JAMA 2012",
    title: "PaO₂/FiO₂ ratio",
    group: "Emergency & critical care",
    summary: "Oxygenation ratio used to grade acute respiratory distress syndrome.",
    inputs: [
      { id: "pao2", label: "PaO₂", type: "number", unit: "mmHg", min: 20, max: 600, step: 1 },
      { id: "fio2", label: "FiO₂", type: "number", unit: "%", min: 21, max: 100, step: 1 },
    ],
    formula: ["P/F ratio = PaO₂ (mmHg) / FiO₂ (as a fraction)"],
    caution:
      "ARDS grading (Berlin) also requires PEEP or CPAP of at least 5 cmH₂O, onset within a week, bilateral opacities and a non-cardiac cause.",
    compute: ({ pao2, fio2 }) => {
      const ratio = pao2 / (fio2 / 100);
      return [
        {
          label: "P/F ratio",
          value: round(ratio, 0),
          note:
            ratio > 300
              ? "Above 300: not in the ARDS range"
              : ratio > 200
                ? "201–300: mild ARDS range"
                : ratio > 100
                  ? "101–200: moderate ARDS range"
                  : "100 or less: severe ARDS range",
          level: ratio > 300 ? "normal" : ratio > 200 ? "caution" : "alert",
        },
      ];
    },
  },
  {
    id: "qsofa",
    kind: "score",
    basedOn: "Sepsis-3 (Singer et al., JAMA 2016)",
    title: "qSOFA (quick sepsis screen)",
    group: "Emergency & critical care",
    summary: "Bedside prompt for adults with suspected infection at risk of a poor outcome.",
    inputs: [
      score("Respiratory rate 22/min or more", "rr", ["No", "Yes"]),
      score("Altered mentation (GCS below 15)", "mental", ["No", "Yes"]),
      score("Systolic BP 100 mmHg or less", "sbp", ["No", "Yes"]),
    ],
    formula: ["One point each; range 0–3"],
    caution:
      "A screening prompt, not a diagnosis of sepsis; a low score does not exclude it. Not validated in children.",
    compute: ({ rr, mental, sbp }) => {
      const total = rr + mental + sbp;
      return [
        {
          label: "qSOFA",
          value: total + " / 3",
          note:
            total >= 2
              ? "2 or more: higher risk of poor outcome; assess for organ dysfunction"
              : "Below 2: keep reassessing",
          level: total >= 2 ? "alert" : "normal",
        },
      ];
    },
  },
  {
    id: "pgcs",
    kind: "score",
    title: "Paediatric Glasgow Coma Scale (under 2 years)",
    group: "Emergency & critical care",
    summary: "GCS with verbal and motor responses adapted for preverbal children.",
    inputs: [
      score("Eye opening", "e", ["None", "To pain", "To speech or sound", "Spontaneous"], 1),
      score(
        "Verbal response",
        "v",
        ["None", "Moans to pain", "Cries to pain", "Irritable, cries", "Coos and babbles"],
        1,
      ),
      score(
        "Motor response",
        "m",
        [
          "None",
          "Extension to pain",
          "Abnormal flexion to pain",
          "Withdraws from pain",
          "Withdraws from touch",
          "Moves spontaneously and purposefully",
        ],
        1,
      ),
    ],
    formula: ["pGCS = E (1–4) + V (1–5) + M (1–6), range 3–15"],
    caution: "Score the best response; record E, V and M separately.",
    compute: ({ e, v, m }) => {
      const total = e + v + m;
      return [
        {
          label: "pGCS",
          value: `${total} / 15 (E${e} V${v} M${m})`,
          note: total >= 13 ? "13–15: mild" : total >= 9 ? "9–12: moderate" : "8 or less: severe",
          level: total >= 13 ? "normal" : total >= 9 ? "caution" : "alert",
        },
      ];
    },
  },
  {
    id: "blood-volume",
    kind: "formula",
    title: "Estimated blood volume and allowable blood loss",
    group: "Emergency & critical care",
    summary:
      "Blood volume by age and weight, and the loss allowed before transfusion to a target haematocrit.",
    inputs: [
      { id: "weight", label: "Weight", type: "number", unit: "kg", min: 0.5, max: 200, step: 0.1 },
      {
        id: "factor",
        label: "Patient",
        type: "select",
        options: [
          { label: "Preterm neonate (95 mL/kg)", value: 95 },
          { label: "Term neonate (85 mL/kg)", value: 85 },
          { label: "Infant (80 mL/kg)", value: 80 },
          { label: "Child (75 mL/kg)", value: 75 },
          { label: "Adult man (70 mL/kg)", value: 70 },
          { label: "Adult woman (65 mL/kg)", value: 65 },
        ],
      },
      {
        id: "hi",
        label: "Starting haematocrit",
        type: "number",
        unit: "%",
        min: 10,
        max: 70,
        step: 1,
      },
      {
        id: "hf",
        label: "Lowest acceptable haematocrit",
        type: "number",
        unit: "%",
        min: 10,
        max: 60,
        step: 1,
      },
    ],
    formula: [
      "Estimated blood volume (EBV) = weight × mL/kg for age",
      "Allowable blood loss = EBV × (starting Hct − lowest Hct) / starting Hct",
    ],
    caution:
      "mL/kg values differ slightly between textbooks. The lowest acceptable haematocrit depends on the patient, not on this formula.",
    compute: ({ weight, factor, hi, hf }) => [
      { label: "Estimated blood volume", value: round(weight * factor, 0) + " mL" },
      {
        label: "Allowable blood loss",
        value:
          hf < hi
            ? round((weight * factor * (hi - hf)) / hi, 0) + " mL"
            : "Lowest Hct must be below the starting Hct",
      },
    ],
  },
  {
    id: "map-shock-index",
    kind: "formula",
    title: "Mean arterial pressure and shock index",
    group: "Emergency & critical care",
    summary: "MAP from systolic and diastolic pressure, and the shock index from heart rate.",
    inputs: [
      { id: "sbp", label: "Systolic BP", type: "number", unit: "mmHg", min: 30, max: 300, step: 1 },
      {
        id: "dbp",
        label: "Diastolic BP",
        type: "number",
        unit: "mmHg",
        min: 10,
        max: 200,
        step: 1,
      },
      { id: "hr", label: "Heart rate", type: "number", unit: "/min", min: 20, max: 250, step: 1 },
    ],
    formula: ["MAP = (systolic + 2 × diastolic) / 3", "Shock index = heart rate / systolic BP"],
    caution: "Adult thresholds shown; children need age-specific values.",
    compute: ({ sbp, dbp, hr }) => {
      const map = (sbp + 2 * dbp) / 3;
      const index = hr / sbp;
      return [
        {
          label: "Mean arterial pressure",
          value: round(map, 0) + " mmHg",
          note: map < 65 ? "Below 65: below the usual adult target in shock" : undefined,
          level: map < 65 ? "alert" : "normal",
        },
        {
          label: "Shock index",
          value: round(index, 2),
          note:
            index > 1
              ? "Above 1: suggests significant shock"
              : index >= 0.7
                ? "0.7–1: borderline"
                : "Below 0.7: usual adult range",
          level: index > 1 ? "alert" : index >= 0.7 ? "caution" : "normal",
        },
      ];
    },
  },
  {
    id: "curb-65",
    kind: "score",
    basedOn: "Lim et al., Thorax 2003",
    title: "CURB-65 (pneumonia severity)",
    group: "Emergency & critical care",
    summary: "Severity of community-acquired pneumonia in adults, to guide place of care.",
    inputs: [
      score("Confusion (new)", "c", ["No", "Yes"]),
      score("Urea above 7 mmol/L (BUN above 19 mg/dL)", "u", ["No", "Yes"]),
      score("Respiratory rate 30/min or more", "r", ["No", "Yes"]),
      score("BP: systolic below 90 or diastolic 60 mmHg or less", "b", ["No", "Yes"]),
      score("Age 65 years or more", "age", ["No", "Yes"]),
    ],
    formula: ["One point each; range 0–5"],
    caution:
      "Supports, not replaces, clinical judgement (oxygen saturation, comorbidity and social factors also matter).",
    compute: ({ c, u, r, b, age }) => {
      const total = c + u + r + b + age;
      return [
        {
          label: "CURB-65",
          value: total + " / 5",
          note:
            total <= 1
              ? "0–1: low severity; usually home treatment"
              : total === 2
                ? "2: moderate; consider hospital treatment"
                : "3–5: high severity; hospital, consider ICU if 4–5",
          level: total <= 1 ? "normal" : total === 2 ? "caution" : "alert",
        },
      ];
    },
  },
  // ---------- Cardiology ----------
  {
    id: "cha2ds2-vasc",
    kind: "score",
    basedOn: "Lip et al., Chest 2010",
    title: "CHA₂DS₂-VASc (stroke risk in atrial fibrillation)",
    group: "Cardiology",
    summary: "Stroke risk in non-valvular atrial fibrillation, used to decide on anticoagulation.",
    inputs: [
      score("Congestive heart failure or LV dysfunction", "c", ["No", "Yes"]),
      score("Hypertension", "h", ["No", "Yes"]),
      {
        id: "age",
        label: "Age",
        type: "select",
        options: [
          { label: "0 · Under 65", value: 0 },
          { label: "1 · 65–74", value: 1 },
          { label: "2 · 75 or over", value: 2 },
        ],
      },
      score("Diabetes", "d", ["No", "Yes"]),
      {
        id: "s",
        label: "Previous stroke, TIA or thromboembolism",
        type: "select",
        options: [
          { label: "0 · No", value: 0 },
          { label: "2 · Yes", value: 2 },
        ],
      },
      score("Vascular disease (MI, peripheral arterial disease, aortic plaque)", "v", [
        "No",
        "Yes",
      ]),
      score("Sex category: female", "sc", ["No", "Yes"]),
    ],
    formula: [
      "C 1, H 1, A₂ (age 75+) 2, D 1, S₂ (stroke/TIA) 2, V 1, A (65–74) 1, Sc (female) 1; range 0–9",
    ],
    caution:
      "Anticoagulation decisions also weigh bleeding risk and current guideline thresholds, which differ for men and women.",
    compute: ({ c, h, age, d, s, v, sc }) => {
      const total = c + h + age + d + s + v + sc;
      const nonSex = total - sc;
      return [
        {
          label: "CHA₂DS₂-VASc",
          value: total + " / 9",
          note:
            nonSex === 0
              ? "Low risk (score from sex alone or 0)"
              : nonSex === 1
                ? "Intermediate: consider anticoagulation"
                : "2 or more besides sex: anticoagulation generally recommended",
          level: nonSex === 0 ? "normal" : nonSex === 1 ? "caution" : "alert",
        },
      ];
    },
  },
  {
    id: "wells-pe",
    kind: "score",
    basedOn: "Wells et al., Thrombosis and Haemostasis 2000",
    title: "Wells score for pulmonary embolism",
    group: "Cardiology",
    summary: "Pre-test probability of pulmonary embolism, to choose between D-dimer and imaging.",
    inputs: [
      {
        id: "dvt",
        label: "Clinical signs of DVT",
        type: "select",
        options: [
          { label: "0 · No", value: 0 },
          { label: "3 · Yes", value: 3 },
        ],
      },
      {
        id: "likely",
        label: "PE is the most likely diagnosis",
        type: "select",
        options: [
          { label: "0 · No", value: 0 },
          { label: "3 · Yes", value: 3 },
        ],
      },
      {
        id: "hr",
        label: "Heart rate above 100/min",
        type: "select",
        options: [
          { label: "0 · No", value: 0 },
          { label: "1.5 · Yes", value: 1.5 },
        ],
      },
      {
        id: "immob",
        label: "Immobilisation 3+ days or surgery in past 4 weeks",
        type: "select",
        options: [
          { label: "0 · No", value: 0 },
          { label: "1.5 · Yes", value: 1.5 },
        ],
      },
      {
        id: "prior",
        label: "Previous DVT or PE",
        type: "select",
        options: [
          { label: "0 · No", value: 0 },
          { label: "1.5 · Yes", value: 1.5 },
        ],
      },
      score("Haemoptysis", "haem", ["No", "Yes"]),
      score("Active cancer", "cancer", ["No", "Yes"]),
    ],
    formula: ["Sum of points; two-level: more than 4 = PE likely, 4 or less = PE unlikely"],
    caution:
      "Use with a validated pathway (D-dimer when unlikely, CT pulmonary angiography when likely). Not for pregnancy without a pregnancy-specific pathway.",
    compute: (v) => {
      const total = v.dvt + v.likely + v.hr + v.immob + v.prior + v.haem + v.cancer;
      return [
        {
          label: "Wells score",
          value: String(total),
          note: total > 4 ? "PE likely (more than 4)" : "PE unlikely (4 or less)",
          level: total > 4 ? "alert" : "normal",
        },
        {
          label: "Three-level",
          value: total > 6 ? "High" : total >= 2 ? "Moderate" : "Low",
          note: "Low below 2, moderate 2–6, high above 6",
        },
      ];
    },
  },
  // ---------- Haematology ----------
  {
    id: "anc",
    kind: "formula",
    title: "Absolute neutrophil count (ANC)",
    group: "Haematology",
    summary:
      "Neutrophil count from the total white cell count and differential, with the grade of neutropenia.",
    inputs: [
      {
        id: "wbc",
        label: "Total WBC",
        type: "number",
        unit: "cells/µL",
        min: 50,
        max: 200000,
        step: 10,
      },
      {
        id: "neut",
        label: "Neutrophils (segmented)",
        type: "number",
        unit: "%",
        min: 0,
        max: 100,
        step: 1,
      },
      {
        id: "bands",
        label: "Band forms (0 if not reported)",
        type: "number",
        unit: "%",
        min: 0,
        max: 100,
        step: 1,
      },
    ],
    formula: ["ANC = total WBC × (neutrophils % + bands %) / 100"],
    caution:
      "Normal ranges are lower in some healthy people (benign ethnic neutropenia) and differ in neonates.",
    compute: ({ wbc, neut, bands }) => {
      const anc = (wbc * (neut + bands)) / 100;
      return [
        {
          label: "ANC",
          value: round(anc, 0) + " cells/µL",
          note:
            anc < 500
              ? "Below 500: severe neutropenia"
              : anc < 1000
                ? "500–999: moderate neutropenia"
                : anc < 1500
                  ? "1000–1499: mild neutropenia"
                  : "1500 or more: not neutropenic",
          level: anc < 500 ? "alert" : anc < 1500 ? "caution" : "normal",
        },
      ];
    },
  },
  {
    id: "reticulocyte-index",
    kind: "formula",
    title: "Corrected reticulocyte count and reticulocyte production index",
    group: "Haematology",
    summary: "Whether the marrow is responding adequately to anaemia.",
    inputs: [
      {
        id: "retic",
        label: "Reticulocytes",
        type: "number",
        unit: "%",
        min: 0,
        max: 50,
        step: 0.1,
      },
      { id: "hct", label: "Haematocrit", type: "number", unit: "%", min: 5, max: 60, step: 1 },
    ],
    formula: [
      "Corrected reticulocyte % = reticulocyte % × haematocrit / 45",
      "RPI = corrected % / maturation factor (Hct 40+ : 1; 30–39 : 1.5; 20–29 : 2; below 20 : 2.5)",
    ],
    caution:
      "Some texts use 40 instead of 45 as the normal haematocrit. Interpret with the blood film.",
    compute: ({ retic, hct }) => {
      const corrected = (retic * hct) / 45;
      const factor = hct >= 40 ? 1 : hct >= 30 ? 1.5 : hct >= 20 ? 2 : 2.5;
      const rpi = corrected / factor;
      return [
        { label: "Corrected reticulocyte count", value: round(corrected, 2) + " %" },
        {
          label: "Reticulocyte production index",
          value: round(rpi, 2),
          note:
            rpi >= 2
              ? "2 or more: adequate marrow response (e.g. haemolysis, bleeding)"
              : "Below 2: inadequate response (hypoproliferative anaemia)",
          level: rpi >= 2 ? "normal" : "caution",
        },
      ];
    },
  },
  {
    id: "mentzer",
    kind: "formula",
    basedOn: "Mentzer, Lancet 1973",
    title: "Mentzer index",
    group: "Haematology",
    summary: "Screens a microcytic anaemia for thalassaemia trait versus iron deficiency.",
    inputs: [
      { id: "mcv", label: "MCV", type: "number", unit: "fL", min: 40, max: 130, step: 0.1 },
      {
        id: "rbc",
        label: "RBC count",
        type: "number",
        unit: "million/µL",
        min: 1,
        max: 9,
        step: 0.01,
      },
    ],
    formula: ["Mentzer index = MCV (fL) / RBC count (million/µL)"],
    caution:
      "A screening index only: confirm with iron studies and haemoglobin electrophoresis or HPLC. Both conditions can coexist.",
    compute: ({ mcv, rbc }) => {
      const index = mcv / rbc;
      return [
        {
          label: "Mentzer index",
          value: round(index, 1),
          note:
            index < 13
              ? "Below 13: favours thalassaemia trait"
              : index > 13
                ? "Above 13: favours iron deficiency"
                : "13: indeterminate",
          level: "caution",
        },
      ];
    },
  },
  {
    id: "hba1c-eag",
    kind: "formula",
    basedOn: "ADAG study (Nathan et al., Diabetes Care 2008)",
    title: "HbA1c to estimated average glucose",
    group: "General",
    summary: "Converts HbA1c into the average blood glucose it reflects.",
    inputs: [{ id: "a1c", label: "HbA1c", type: "number", unit: "%", min: 4, max: 20, step: 0.1 }],
    formula: ["eAG (mg/dL) = 28.7 × HbA1c − 46.7"],
    caution:
      "HbA1c is misleading in anaemia, haemoglobinopathies, recent transfusion, pregnancy and advanced kidney disease.",
    compute: ({ a1c }) => [
      {
        label: "Estimated average glucose",
        value: round(28.7 * a1c - 46.7, 0) + " mg/dL",
        note:
          a1c >= 6.5
            ? "6.5% or more: diabetes range (confirm)"
            : a1c >= 5.7
              ? "5.7–6.4%: prediabetes range"
              : "Below 5.7%: normal range",
        level: a1c >= 6.5 ? "alert" : a1c >= 5.7 ? "caution" : "normal",
      },
    ],
  },
  // ---------- Hepatology & GI ----------
  {
    id: "child-pugh",
    kind: "score",
    basedOn: "Pugh et al., British Journal of Surgery 1973",
    title: "Child–Pugh score (cirrhosis)",
    group: "Hepatology & GI",
    summary: "Severity of chronic liver disease, from five clinical and laboratory features.",
    inputs: [
      score("Total bilirubin", "bili", ["Below 2 mg/dL", "2–3 mg/dL", "Above 3 mg/dL"], 1),
      score("Albumin", "alb", ["Above 3.5 g/dL", "2.8–3.5 g/dL", "Below 2.8 g/dL"], 1),
      score("INR", "inr", ["Below 1.7", "1.7–2.3", "Above 2.3"], 1),
      score("Ascites", "asc", ["None", "Mild (controlled)", "Moderate to severe"], 1),
      score("Hepatic encephalopathy", "enc", ["None", "Grade 1–2", "Grade 3–4"], 1),
    ],
    formula: ["Each feature scores 1–3; total 5–15", "Class A 5–6, class B 7–9, class C 10–15"],
    caution:
      "Ascites and encephalopathy grading are subjective. For transplant priority, MELD-based scores are used.",
    compute: ({ bili, alb, inr, asc, enc }) => {
      const total = bili + alb + inr + asc + enc;
      return [
        {
          label: "Child–Pugh",
          value: `${total} (class ${total <= 6 ? "A" : total <= 9 ? "B" : "C"})`,
          note:
            total <= 6
              ? "Class A: well-compensated"
              : total <= 9
                ? "Class B: significant functional compromise"
                : "Class C: decompensated",
          level: total <= 6 ? "normal" : total <= 9 ? "caution" : "alert",
        },
      ];
    },
  },
  {
    id: "meld",
    kind: "formula",
    basedOn: "Kamath et al., Hepatology 2001 (original MELD)",
    title: "MELD score (original)",
    group: "Hepatology & GI",
    summary: "Model for End-stage Liver Disease from bilirubin, INR and creatinine.",
    inputs: [
      {
        id: "bili",
        label: "Total bilirubin",
        type: "number",
        unit: "mg/dL",
        min: 0.1,
        max: 60,
        step: 0.1,
      },
      { id: "inr", label: "INR", type: "number", min: 0.5, max: 15, step: 0.01 },
      {
        id: "cr",
        label: "Serum creatinine",
        type: "number",
        unit: "mg/dL",
        min: 0.1,
        max: 15,
        step: 0.01,
      },
      score("Dialysis twice in the past week", "dialysis", ["No", "Yes"]),
    ],
    formula: [
      "MELD = 3.78 × ln(bilirubin) + 11.2 × ln(INR) + 9.57 × ln(creatinine) + 6.43",
      "Values below 1 are set to 1; creatinine is capped at 4 (set to 4 if on dialysis)",
    ],
    caution:
      "Transplant programmes now use MELD-Na or MELD 3.0, which add sodium (and other factors); this is the original formula taught for exams.",
    compute: ({ bili, inr, cr, dialysis }) => {
      const b = Math.max(bili, 1);
      const i = Math.max(inr, 1);
      const c = dialysis ? 4 : Math.min(Math.max(cr, 1), 4);
      const meld = 3.78 * Math.log(b) + 11.2 * Math.log(i) + 9.57 * Math.log(c) + 6.43;
      return [
        {
          label: "MELD",
          value: round(meld, 0),
          note: "Higher scores mean higher 3-month mortality",
          level: meld >= 20 ? "alert" : meld >= 10 ? "caution" : "normal",
        },
      ];
    },
  },
  // ---------- Surgery ----------
  {
    id: "alvarado",
    kind: "score",
    basedOn: "Alvarado, Annals of Emergency Medicine 1986",
    title: "Alvarado score (MANTRELS) for appendicitis",
    group: "Surgery",
    summary: "Likelihood of acute appendicitis from symptoms, signs and white cell count.",
    inputs: [
      score("Migration of pain to the right iliac fossa", "m", ["No", "Yes"]),
      score("Anorexia", "a", ["No", "Yes"]),
      score("Nausea or vomiting", "n", ["No", "Yes"]),
      {
        id: "t",
        label: "Tenderness in the right iliac fossa",
        type: "select",
        options: [
          { label: "0 · No", value: 0 },
          { label: "2 · Yes", value: 2 },
        ],
      },
      score("Rebound tenderness", "r", ["No", "Yes"]),
      score("Elevated temperature (37.3 °C or more)", "e", ["No", "Yes"]),
      {
        id: "l",
        label: "Leucocytosis (WBC above 10,000/µL)",
        type: "select",
        options: [
          { label: "0 · No", value: 0 },
          { label: "2 · Yes", value: 2 },
        ],
      },
      score("Shift to the left (neutrophilia)", "s", ["No", "Yes"]),
    ],
    formula: ["M 1, A 1, N 1, T 2, R 1, E 1, L 2, S 1; total 10"],
    caution:
      "Less accurate in children, women of reproductive age and the elderly; imaging and surgical review decide management.",
    compute: (v) => {
      const total = v.m + v.a + v.n + v.t + v.r + v.e + v.l + v.s;
      return [
        {
          label: "Alvarado score",
          value: total + " / 10",
          note:
            total <= 4
              ? "1–4: appendicitis unlikely"
              : total <= 6
                ? "5–6: possible (equivocal)"
                : total <= 8
                  ? "7–8: probable"
                  : "9–10: very probable",
          level: total <= 4 ? "normal" : total <= 6 ? "caution" : "alert",
        },
      ];
    },
  },
  // ---------- Obstetrics ----------
  {
    id: "bishop",
    kind: "score",
    basedOn: "Bishop, Obstetrics and Gynecology 1964",
    title: "Bishop score (cervical ripeness)",
    group: "Obstetrics",
    summary: "Readiness of the cervix for induction of labour.",
    inputs: [
      score("Dilatation", "dil", ["Closed", "1–2 cm", "3–4 cm", "5 cm or more"]),
      score("Effacement", "eff", ["0–30%", "40–50%", "60–70%", "80% or more"]),
      score("Station of the presenting part", "st", ["−3", "−2", "−1 or 0", "+1 or +2"]),
      score("Consistency", "con", ["Firm", "Medium", "Soft"]),
      score("Position of the cervix", "pos", ["Posterior", "Mid", "Anterior"]),
    ],
    formula: ["Five features scored 0–3 (consistency and position 0–2); total 0–13"],
    caution:
      "Thresholds for 'favourable' differ slightly between guidelines (commonly 8 or more favourable, 6 or less unfavourable).",
    compute: (v) => {
      const total = v.dil + v.eff + v.st + v.con + v.pos;
      return [
        {
          label: "Bishop score",
          value: total + " / 13",
          note:
            total >= 8
              ? "8 or more: favourable cervix; induction likely to succeed"
              : total <= 6
                ? "6 or less: unfavourable; cervical ripening usually needed"
                : "7: intermediate",
          level: total >= 8 ? "normal" : total <= 6 ? "caution" : undefined,
        },
      ];
    },
  },
  // ---------- Paediatrics and neonatology ----------
  {
    id: "weech",
    kind: "formula",
    basedOn: "Weech's formulae",
    title: "Expected weight and height for age (Weech's formulae)",
    group: "Paediatrics",
    summary: "Approximate expected weight and height of a child from age.",
    inputs: [
      { id: "months", label: "Age", type: "number", unit: "months", min: 3, max: 144, step: 1 },
    ],
    formula: [
      "Weight 3–12 months (kg) = (age in months + 9) / 2",
      "Weight 1–6 years (kg) = age in years × 2 + 8",
      "Weight 7–12 years (kg) = (age in years × 7 − 5) / 2",
      "Height 2–12 years (cm) = age in years × 6 + 77",
    ],
    caution:
      "A quick estimate only; plot measured values on WHO (under 5) or IAP (5–18 years) growth charts.",
    compute: ({ months }) => {
      const years = months / 12;
      const weight =
        months <= 12 ? (months + 9) / 2 : years < 7 ? years * 2 + 8 : (years * 7 - 5) / 2;
      const results: CalcResult[] = [{ label: "Expected weight", value: round(weight, 1) + " kg" }];
      if (years >= 2)
        results.push({ label: "Expected height", value: round(years * 6 + 77, 0) + " cm" });
      return results;
    },
  },
  {
    id: "mid-parental-height",
    kind: "formula",
    title: "Mid-parental (target) height",
    group: "Paediatrics",
    summary: "A child's genetic target height from the parents' heights.",
    inputs: [
      {
        id: "father",
        label: "Father's height",
        type: "number",
        unit: "cm",
        min: 120,
        max: 220,
        step: 0.5,
      },
      {
        id: "mother",
        label: "Mother's height",
        type: "number",
        unit: "cm",
        min: 120,
        max: 210,
        step: 0.5,
      },
      {
        id: "sex",
        label: "Child",
        type: "select",
        options: [
          { label: "Boy", value: 13 },
          { label: "Girl", value: -13 },
        ],
      },
    ],
    formula: [
      "Boys: (father + mother + 13) / 2",
      "Girls: (father + mother − 13) / 2",
      "Target range ≈ ± 8.5 cm",
    ],
    caution:
      "Compare with the child's growth chart; growth crossing centile lines needs evaluation whatever the target.",
    compute: ({ father, mother, sex }) => {
      const target = (father + mother + sex) / 2;
      return [
        {
          label: "Mid-parental height",
          value: round(target, 1) + " cm",
          note: `Target range ${round(target - 8.5, 0)}–${round(target + 8.5, 0)} cm`,
        },
      ];
    },
  },
  {
    id: "downes",
    kind: "score",
    basedOn: "Downes et al., Clinical Pediatrics 1970",
    title: "Downes score (neonatal respiratory distress)",
    group: "Neonatology",
    summary: "Severity of respiratory distress in a newborn.",
    inputs: [
      score("Respiratory rate", "rr", ["Below 60/min", "60–80/min", "Above 80/min"]),
      score("Cyanosis", "cy", ["None", "In room air", "In 40% oxygen"]),
      score("Retractions", "ret", ["None", "Mild", "Moderate to severe"]),
      score("Grunting", "gr", ["None", "Audible with stethoscope", "Audible without stethoscope"]),
      score("Air entry", "air", ["Clear", "Decreased", "Barely audible"]),
    ],
    formula: ["Five features scored 0–2; total 0–10"],
    caution:
      "Thresholds for CPAP and ventilation follow your NICU protocol; blood gas and saturation guide decisions.",
    compute: (v) => {
      const total = v.rr + v.cy + v.ret + v.gr + v.air;
      return [
        {
          label: "Downes score",
          value: total + " / 10",
          note:
            total < 4
              ? "Below 4: mild distress; monitor, oxygen if needed"
              : total <= 7
                ? "4–7: moderate distress; needs respiratory support (e.g. CPAP)"
                : "Above 7: impending respiratory failure; blood gas and ventilation",
          level: total < 4 ? "normal" : total <= 7 ? "caution" : "alert",
        },
      ];
    },
  },
  // ---------- General ----------
  {
    id: "ideal-body-weight",
    kind: "formula",
    basedOn: "Devine, 1974 (ideal body weight)",
    title: "Ideal and adjusted body weight",
    group: "General",
    summary: "Ideal body weight for adults, and adjusted weight for drug dosing in obesity.",
    inputs: [
      { id: "height", label: "Height", type: "number", unit: "cm", min: 130, max: 220, step: 0.5 },
      {
        id: "weight",
        label: "Actual weight",
        type: "number",
        unit: "kg",
        min: 30,
        max: 300,
        step: 0.5,
      },
      {
        id: "sex",
        label: "Sex",
        type: "select",
        options: [
          { label: "Male", value: 50 },
          { label: "Female", value: 45.5 },
        ],
      },
    ],
    formula: [
      "Ideal body weight = 50 (men) or 45.5 (women) + 2.3 × (height in inches − 60)",
      "Adjusted body weight = ideal + 0.4 × (actual − ideal)",
    ],
    caution:
      "For adults 152 cm (5 ft) or taller. Check which weight each drug's dosing guidance uses.",
    compute: ({ height, weight, sex }) => {
      const ideal = sex + 2.3 * (height / 2.54 - 60);
      return [
        { label: "Ideal body weight", value: round(ideal, 1) + " kg" },
        {
          label: "Adjusted body weight",
          value:
            weight > ideal
              ? round(ideal + 0.4 * (weight - ideal), 1) + " kg"
              : "Not needed (actual weight is not above ideal)",
        },
      ];
    },
  },
];

export const calculatorById = (id: string) => calculators.find((item) => item.id === id);
