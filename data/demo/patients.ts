import type { Patient } from '../../lib/types';

// ---------------------------------------------------------------------------
// Three demo patients, fully worked end to end.
//
// These are synthetic but clinically coherent: each one contains at least one
// fact that is only visible when you combine a medicine list with a lab trend.
// That is the thing the demo is selling, so the fixture has to actually have it.
// ---------------------------------------------------------------------------

const MEERA: Patient = {
  id: 'meera',
  tenantId: 't_demo',
  ownerId: 'u_meera',
  careTeamIds: ['u_family'],
  name: 'Meera Sharma',
  age: 58,
  sex: 'F',
  conditions: ['t2dm', 'htn', 'ckd'],
  allergies: ['Sulfa drugs'],
  narrative:
    'Meera is 58, diabetic for eleven years, and sees three different doctors. Each one prescribes something reasonable in isolation. Nobody is holding the whole list.',
  medicines: [
    {
      id: 'm_meera_1',
      brand: 'Glycomet 500',
      molecule: 'Metformin',
      strength: '500 mg',
      form: 'tablet',
      drugClass: 'biguanide',
      startedOn: '2019-04-02',
      prescriber: 'Dr. Rao',
      source: 'demo',
    },
    {
      id: 'm_meera_2',
      brand: 'Telma 40',
      molecule: 'Telmisartan',
      strength: '40 mg',
      form: 'tablet',
      drugClass: 'arb',
      startedOn: '2021-08-15',
      prescriber: 'Dr. Rao',
      source: 'demo',
    },
    {
      id: 'm_meera_3',
      brand: 'Telmisartan 40',
      molecule: 'Telmisartan',
      strength: '40 mg',
      form: 'tablet',
      drugClass: 'arb',
      startedOn: '2026-01-20',
      prescriber: 'Dr. Iyer',
      source: 'demo',
    },
    {
      id: 'm_meera_4',
      brand: 'Atorva 10',
      molecule: 'Atorvastatin',
      strength: '10 mg',
      form: 'tablet',
      drugClass: 'statin',
      startedOn: '2022-02-10',
      prescriber: 'Dr. Rao',
      source: 'demo',
    },
    {
      id: 'm_meera_5',
      brand: 'Zerodol',
      molecule: 'Aceclofenac',
      strength: '100 mg',
      form: 'tablet',
      drugClass: 'nsaid',
      startedOn: '2026-02-05',
      prescriber: 'Dr. Iyer',
      source: 'demo',
    },
    {
      id: 'm_meera_6',
      brand: 'Pan 40',
      molecule: 'Pantoprazole',
      strength: '40 mg',
      form: 'tablet',
      drugClass: 'ppi',
      startedOn: '2026-02-05',
      prescriber: 'Dr. Iyer',
      source: 'demo',
    },
  ],
  labs: [
    {
      code: 'hba1c',
      entries: [
        { date: '2026-03-12', value: 8.1, unit: '%', source: 'report' },
        { date: '2026-06-10', value: 7.4, unit: '%', source: 'report' },
      ],
    },
    {
      code: 'fbs',
      entries: [
        { date: '2026-03-12', value: 152, unit: 'mg/dL', source: 'report' },
        { date: '2026-06-10', value: 128, unit: 'mg/dL', source: 'report' },
      ],
    },
    {
      code: 'egfr',
      entries: [
        { date: '2026-03-12', value: 78, unit: 'mL/min/1.73m²', source: 'report' },
        { date: '2026-06-10', value: 61, unit: 'mL/min/1.73m²', source: 'report' },
      ],
    },
    {
      code: 'creatinine',
      entries: [
        { date: '2026-03-12', value: 1.0, unit: 'mg/dL', source: 'report' },
        { date: '2026-06-10', value: 1.3, unit: 'mg/dL', source: 'report' },
      ],
    },
    {
      code: 'b12',
      entries: [{ date: '2026-06-10', value: 180, unit: 'pg/mL', source: 'report' }],
    },
    {
      code: 'ldl',
      entries: [{ date: '2026-06-10', value: 88, unit: 'mg/dL', source: 'report' }],
    },
    {
      code: 'potassium',
      entries: [{ date: '2026-06-10', value: 4.4, unit: 'mmol/L', source: 'report' }],
    },
  ],
  imaging: [
    {
      id: 'img_meera_1',
      modality: 'Chest X-ray',
      region: 'PA view',
      date: '2026-06-10',
      priorDate: '2026-03-12',
      quality: 'good',
      findings: [
        {
          label: 'New opacity, right lower zone',
          box: [58, 50, 19, 23],
          confidence: 0.79,
          isNew: true,
          note: 'Not present on the 12 March film.',
        },
        {
          label: 'Borderline cardiomegaly',
          box: [21, 38, 58, 33],
          confidence: 0.63,
          isNew: false,
        },
      ],
    },
  ],
  symptoms: [
    {
      id: 'sym_meera_1',
      code: 'dizziness',
      since: '2026-07-02',
      note: 'Worse when standing up quickly',
    },
  ],
};

const RAVI: Patient = {
  id: 'ravi',
  tenantId: 't_demo',
  ownerId: 'u_ravi',
  careTeamIds: [],
  name: 'Ravi Menon',
  age: 71,
  sex: 'M',
  conditions: ['htn', 'afib', 'oa', 'ckd'],
  allergies: [],
  narrative:
    'Ravi is 71, on a blood thinner for atrial fibrillation, and his knee has been hurting since March. He added a painkiller from the chemist. His cardiologist and his orthopaedic surgeon have never spoken.',
  medicines: [
    {
      id: 'm_ravi_1',
      brand: 'Ecosprin 75',
      molecule: 'Aspirin',
      strength: '75 mg',
      form: 'tablet',
      drugClass: 'antiplatelet',
      startedOn: '2023-05-01',
      prescriber: 'Dr. Nair',
      source: 'demo',
    },
    {
      id: 'm_ravi_2',
      brand: 'Warf 5',
      molecule: 'Warfarin',
      strength: '5 mg',
      form: 'tablet',
      drugClass: 'anticoagulant',
      startedOn: '2024-02-18',
      prescriber: 'Dr. Nair',
      source: 'demo',
    },
    {
      id: 'm_ravi_3',
      brand: 'Losar 50',
      molecule: 'Losartan',
      strength: '50 mg',
      form: 'tablet',
      drugClass: 'arb',
      startedOn: '2022-11-03',
      prescriber: 'Dr. Pillai',
      source: 'demo',
    },
    {
      id: 'm_ravi_4',
      brand: 'Cardace 5',
      molecule: 'Ramipril',
      strength: '5 mg',
      form: 'tablet',
      drugClass: 'acei',
      startedOn: '2025-09-12',
      prescriber: 'Dr. Rao',
      source: 'demo',
    },
    {
      id: 'm_ravi_5',
      brand: 'Brufen 400',
      molecule: 'Ibuprofen',
      strength: '400 mg',
      form: 'tablet',
      drugClass: 'nsaid',
      startedOn: '2026-03-02',
      prescriber: 'Dr. Pillai',
      source: 'demo',
    },
    {
      id: 'm_ravi_6',
      brand: 'Metolar 25',
      molecule: 'Metoprolol',
      strength: '25 mg',
      form: 'tablet',
      drugClass: 'beta-blocker',
      startedOn: '2021-06-20',
      prescriber: 'Dr. Nair',
      source: 'demo',
    },
    {
      id: 'm_ravi_7',
      brand: 'Pan 40',
      molecule: 'Pantoprazole',
      strength: '40 mg',
      form: 'tablet',
      drugClass: 'ppi',
      startedOn: '2024-02-18',
      prescriber: 'Dr. Nair',
      source: 'demo',
    },
  ],
  labs: [
    {
      code: 'potassium',
      entries: [{ date: '2026-05-14', value: 5.9, unit: 'mmol/L', source: 'report' }],
    },
    {
      code: 'creatinine',
      entries: [{ date: '2026-05-14', value: 1.6, unit: 'mg/dL', source: 'report' }],
    },
    {
      code: 'egfr',
      entries: [{ date: '2026-05-14', value: 41, unit: 'mL/min/1.73m²', source: 'report' }],
    },
    {
      code: 'hemoglobin',
      entries: [{ date: '2026-05-14', value: 10.8, unit: 'g/dL', source: 'report' }],
    },
    {
      code: 'sodium',
      entries: [{ date: '2026-05-14', value: 138, unit: 'mmol/L', source: 'report' }],
    },
  ],
  imaging: [
    {
      id: 'img_ravi_1',
      modality: 'Chest X-ray',
      region: 'AP view',
      date: '2026-05-20',
      quality: 'limited',
      findings: [
        {
          label: 'Possible left basal atelectasis',
          box: [16, 58, 22, 20],
          confidence: 0.46,
          isNew: false,
          note: 'Below the threshold we are willing to call. Repeat film if symptoms persist.',
        },
      ],
    },
  ],
  symptoms: [
    {
      id: 'sym_ravi_1',
      code: 'black-stool',
      since: '2026-06-11',
      note: 'Started about three weeks after the knee tablets',
    },
  ],
};

const ASHA: Patient = {
  id: 'asha',
  tenantId: 't_demo',
  ownerId: 'u_asha',
  careTeamIds: [],
  name: 'Asha Pillai',
  age: 34,
  sex: 'F',
  conditions: ['hypothyroid', 'anemia'],
  allergies: [],
  narrative:
    'Asha is 34, on a thyroid tablet every morning, and was told to take iron and calcium for low haemoglobin. She takes all three together at breakfast because the bottles sit next to each other.',
  medicines: [
    {
      id: 'm_asha_1',
      brand: 'Thyronorm 50',
      molecule: 'Levothyroxine',
      strength: '50 mcg',
      form: 'tablet',
      drugClass: 'thyroid',
      startedOn: '2023-01-10',
      prescriber: 'Dr. Menon',
      source: 'demo',
    },
    {
      id: 'm_asha_2',
      brand: 'Orofer XT',
      molecule: 'Ferrous ascorbate',
      strength: '100 mg',
      form: 'tablet',
      drugClass: 'supplement',
      startedOn: '2026-04-02',
      prescriber: 'Dr. Menon',
      source: 'demo',
    },
    {
      id: 'm_asha_3',
      brand: 'Shelcal 500',
      molecule: 'Calcium carbonate + Vitamin D3',
      strength: '500 mg',
      form: 'tablet',
      drugClass: 'supplement',
      startedOn: '2026-04-02',
      prescriber: 'Dr. Menon',
      source: 'demo',
    },
    {
      id: 'm_asha_4',
      brand: 'Dolo 650',
      molecule: 'Paracetamol',
      strength: '650 mg',
      form: 'tablet',
      drugClass: 'analgesic',
      startedOn: '2026-05-01',
      source: 'demo',
    },
  ],
  labs: [
    {
      code: 'tsh',
      entries: [
        { date: '2026-04-02', value: 6.8, unit: 'mIU/L', source: 'report' },
        { date: '2026-06-01', value: 6.2, unit: 'mIU/L', source: 'report' },
      ],
    },
    {
      code: 'hemoglobin',
      entries: [{ date: '2026-06-01', value: 9.4, unit: 'g/dL', source: 'report' }],
    },
    {
      code: 'b12',
      entries: [{ date: '2026-06-01', value: 245, unit: 'pg/mL', source: 'report' }],
    },
  ],
  imaging: [],
  symptoms: [
    {
      id: 'sym_asha_1',
      code: 'fatigue',
      since: '2026-05-20',
      note: 'Exhausted by the afternoon most days',
    },
  ],
};

export const DEMO_PATIENTS: Patient[] = [MEERA, RAVI, ASHA];

export const PATIENT_STORIES: Record<string, { oneLiner: string; hook: string }> = {
  meera: {
    oneLiner: 'Three doctors, one medicine drawer, a kidney quietly failing.',
    hook: 'The duplicate prescription is the moment the room goes quiet.',
  },
  ravi: {
    oneLiner: 'A blood thinner, a painkiller, and potassium at 5.9.',
    hook: 'Every one of these was prescribed by a different specialist.',
  },
  asha: {
    oneLiner: 'Three tablets at breakfast that cancel each other out.',
    hook: 'No lab test was wrong. The timing was.',
  },
};
