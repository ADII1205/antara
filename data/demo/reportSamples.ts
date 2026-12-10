// Realistic report text used by the "paste a report" demo path.
// Keeping these as fixtures means the parser demo never depends on wifi, a
// camera, or OCR. Use the camera when it works; use this when it must work.

export type ReportSample = { id: string; label: string; text: string };

export const REPORT_SAMPLES: ReportSample[] = [
  {
    id: 'meera-sep',
    label: 'Meera — follow-up panel, 10 Sep 2026',
    text: `SRL DIAGNOSTICS - BIOCHEMISTRY
Patient: Meera Sharma          Age/Sex: 58/F
Collected: 10/09/2026           Reported: 11/09/2026

HbA1c (Glycated Haemoglobin)      7.1 %        (Ref 4.0 - 5.6)   HIGH
Fasting Blood Sugar               124 mg/dL    (Ref 70 - 100)
Serum Creatinine                  1.5 mg/dL    (Ref 0.6 - 1.2)   HIGH
eGFR (CKD-EPI)                    56 mL/min/1.73m2
Potassium                         4.6 mmol/L   (Ref 3.5 - 5.1)
LDL Cholesterol                   76 mg/dL
Vitamin B12                       198 pg/mL    (Ref 211 - 911)   LOW`,
  },
  {
    id: 'asha-sep',
    label: 'Asha — thyroid review, 5 Sep 2026',
    text: `METROPOLIS LABORATORIES
Patient: Asha Pillai            Age/Sex: 34/F
Date: 05/09/2026

TSH (Thyroid Stimulating Hormone)   4.9 mIU/L     (Ref 0.4 - 4.0)  HIGH
Haemoglobin                         11.2 g/dL     (Ref 12.0 - 15.0) LOW
Vitamin B12                         310 pg/mL     (Ref 211 - 911)`,
  },
  {
    id: 'ravi-jul',
    label: 'Ravi — renal panel, 18 Jul 2026',
    text: `APOLLO DIAGNOSTICS
Patient: Ravi Menon             Age/Sex: 71/M
Sample collected on 18/07/2026

Serum Creatinine          1.9 mg/dL     (0.7 - 1.3)
eGFR (CKD-EPI)            34 mL/min/1.73m2
Potassium                 6.1 mmol/L    (3.5 - 5.1)   CRITICAL HIGH
Sodium                    136 mmol/L    (135 - 145)
Haemoglobin               10.1 g/dL     (13.0 - 17.0)`,
  },
];
