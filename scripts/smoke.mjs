// End-to-end smoke test.
//
//   npm run build
//   npm run smoke
//
// It starts its own production server on a free port with a throwaway data
// directory, so a run never touches the records you are developing against.
// Set SMOKE_BASE to test an already-running deployment instead; that target
// will keep the medicine this script adds to the demo record.
//
// It exercises real cookies, tenancy, entitlements, reset/verify, sharing and
// deletion. It creates one throwaway account on the target server and deletes
// it at the end.

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXTERNAL = process.env.SMOKE_BASE;
let BASE = EXTERNAL ?? '';
let server = null;
let dataDir = null;

const stamp = Date.now();
const email = `smoke+${stamp}@example.com`;
const firstPassword = 'SmokeTest-2026!';
const secondPassword = 'SmokeTest-2027!';

let failures = 0;
let checks = 0;

function check(name, condition, detail = '') {
  checks += 1;
  if (condition) {
    console.log(`  ok   ${name}`);
  } else {
    failures += 1;
    console.error(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

async function req(path, { method = 'GET', body, cookie } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    redirect: 'manual',
  });
  const setCookies = res.headers.getSetCookie?.() ?? [];
  const nextCookie = setCookies.length
    ? setCookies.map((c) => c.split(';')[0]).join('; ')
    : cookie;
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    // HTML page.
  }
  return { status: res.status, json, text, cookie: nextCookie };
}

async function signInDemo(account) {
  const res = await req('/api/auth/demo', { method: 'POST', body: { account } });
  check(`demo sign-in: ${account}`, res.status === 200 && !!res.cookie, `status ${res.status}`);
  return res.cookie;
}

function freePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

async function startServer() {
  if (!fs.existsSync(path.join(ROOT, '.next'))) {
    throw new Error('No build found. Run `npm run build` first.');
  }

  const port = await freePort();
  BASE = `http://127.0.0.1:${port}`;
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'antara-smoke-'));

  const nextBin = path.join(ROOT, 'node_modules', 'next', 'dist', 'bin', 'next');
  const log = [];
  server = spawn(process.execPath, [nextBin, 'start', '-p', String(port)], {
    cwd: ROOT,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      ANTARA_DATA_DIR: dataDir,
      ANTARA_APP_URL: BASE,
      ANTARA_SECRET: `smoke-${stamp}-${Math.random().toString(36).slice(2)}`,
      ANTARA_INSECURE_COOKIE: '1',
      ANTARA_DEV_MAILBOX: '1',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stdout.on('data', (chunk) => log.push(String(chunk)));
  server.stderr.on('data', (chunk) => log.push(String(chunk)));

  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) break;
    try {
      if ((await fetch(`${BASE}/`)).ok) return;
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  throw new Error(`The smoke server did not start.\n${log.join('')}`);
}

async function stopServer() {
  if (server && server.exitCode === null) {
    await new Promise((resolve) => {
      const finish = () => resolve();
      server.once('exit', finish);
      server.kill();
      // Windows can leave the Next child running after the parent exits.
      if (process.platform === 'win32') {
        spawn('taskkill', ['/pid', String(server.pid), '/T', '/F'], { stdio: 'ignore' }).on(
          'exit',
          finish
        );
      }
      setTimeout(finish, 5000).unref?.();
    });
  }
  server = null;
  if (dataDir) {
    fs.rmSync(dataDir, { recursive: true, force: true });
    dataDir = null;
  }
}

async function main() {
  console.log(`Smoke testing ${BASE}\n`);

  const landing = await req('/');
  check('landing page renders', landing.status === 200 && landing.text.includes('Antara'));

  const meera = await signInDemo('meera');
  const meeraPatients = await req('/api/patients', { cookie: meera });
  check(
    'patient sees only their own record',
    meeraPatients.status === 200 &&
      meeraPatients.json?.patients?.length === 1 &&
      meeraPatients.json.patients[0].id === 'meera',
    meeraPatients.text.slice(0, 120)
  );

  const strangerRecord = await req('/api/patients/ravi', { cookie: meera });
  check('cross-patient API read is blocked', strangerRecord.status === 403, `status ${strangerRecord.status}`);

  const strangerPage = await req('/p/ravi', { cookie: meera });
  check('cross-patient page is 404', strangerPage.status === 404, `status ${strangerPage.status}`);

  const anonWrite = await req('/api/patients/meera', {
    method: 'POST',
    body: { type: 'add-symptom', code: 'fatigue' },
  });
  check('anonymous write is rejected', anonWrite.status === 401, `status ${anonWrite.status}`);

  const anonGuide = await req('/api/guide', {
    method: 'POST',
    body: { patientId: 'meera', question: 'What is telmisartan for?' },
  });
  check(
    'public demo guide answers for a fixture',
    anonGuide.status === 200 && anonGuide.json?.answer?.title,
    `status ${anonGuide.status}`
  );

  const medicine = await req('/api/patients/meera', {
    method: 'POST',
    cookie: meera,
    body: {
      type: 'add-medicine',
      medicine: {
        brand: 'Smoke 5',
        molecule: 'Amlodipine',
        strength: '5 mg',
        form: 'tablet',
        drugClass: 'ccb',
      },
    },
  });
  check(
    'owner can write to their record',
    medicine.status === 200 && medicine.json?.patient?.medicines?.some((m) => m.brand === 'Smoke 5'),
    `status ${medicine.status}`
  );

  const share = await req('/api/share', {
    method: 'POST',
    cookie: meera,
    body: { patientId: 'meera' },
  });
  check('share link is created', share.status === 200 && !!share.json?.path, `status ${share.status}`);
  if (share.json?.path) {
    const shared = await req(share.json.path);
    check('share link renders read-only', shared.status === 200, `status ${shared.status}`);
  }
  const badShare = await req('/share/not-a-real-token');
  check('invalid share token is 404', badShare.status === 404, `status ${badShare.status}`);

  const shareOther = await req('/api/share', {
    method: 'POST',
    cookie: meera,
    body: { patientId: 'ravi' },
  });
  check('share cannot be created for a foreign record', shareOther.status === 403, `status ${shareOther.status}`);

  const clinician = await signInDemo('clinician');
  const clinicPatients = await req('/api/patients', { cookie: clinician });
  check(
    'clinician sees the clinic queue',
    clinicPatients.status === 200 && clinicPatients.json?.patients?.length >= 3,
    `status ${clinicPatients.status} count ${clinicPatients.json?.patients?.length}`
  );
  const prep = await req('/clinic/meera', { cookie: clinician });
  check('clinician can open a prep sheet', prep.status === 200, `status ${prep.status}`);

  // --- new tenant ---------------------------------------------------------
  const signup = await req('/api/auth/signup', {
    method: 'POST',
    body: {
      name: 'Smoke Tester',
      email,
      password: firstPassword,
      role: 'patient',
      consent: true,
    },
  });
  check(
    'signup creates a session and a verify link',
    signup.status === 200 && !!signup.cookie && !!signup.json?.verifyUrl,
    `status ${signup.status}`
  );
  const cookie = signup.cookie;

  const empty = await req('/api/patients', { cookie });
  check('new tenant starts with zero records', empty.status === 200 && empty.json?.patients?.length === 0);

  const onboard = await req('/api/onboarding', {
    method: 'POST',
    cookie,
    body: {
      role: 'patient',
      newPatient: { name: 'Smoke Person', age: 41, sex: 'F', conditions: ['htn'] },
    },
  });
  check('onboarding creates a record', onboard.status === 200 && !!onboard.json?.patientId, onboard.text.slice(0, 120));
  const ownId = onboard.json?.patientId;

  const own = await req(`/api/patients/${ownId}`, { cookie });
  check('owner can read the new record', own.status === 200, `status ${own.status}`);

  const anonRealGuide = await req('/api/guide', {
    method: 'POST',
    body: { patientId: ownId, question: 'What is this?' },
  });
  check('anonymous guide is blocked on a real record', anonRealGuide.status === 401, `status ${anonRealGuide.status}`);

  const foreign = await req('/api/patients/meera', { cookie });
  check('new tenant cannot read the demo record', foreign.status === 403, `status ${foreign.status}`);

  const overLimit = await req('/api/onboarding', {
    method: 'POST',
    cookie,
    body: {
      role: 'patient',
      newPatient: { name: 'Second Person', age: 42, sex: 'M', conditions: [] },
    },
  });
  check('free plan enforces one record', overLimit.status === 402, `status ${overLimit.status}`);

  const checkout = await req('/api/billing/checkout', {
    method: 'POST',
    cookie,
    body: { plan: 'care' },
  });
  check(
    'demo billing upgrades the plan',
    checkout.status === 200 && checkout.json?.mode === 'demo',
    checkout.text.slice(0, 120)
  );

  const allowed = await req('/api/onboarding', {
    method: 'POST',
    cookie,
    body: {
      role: 'patient',
      newPatient: { name: 'Second Person', age: 42, sex: 'M', conditions: [] },
    },
  });
  check('care plan allows a second record', allowed.status === 200, `status ${allowed.status}`);

  const exportRes = await req('/api/account/export', { cookie });
  check(
    'data export contains the records',
    exportRes.status === 200 && exportRes.json?.patients?.length === 2,
    `status ${exportRes.status}`
  );

  const sessions = await req('/api/account/sessions', { cookie });
  check('session list is available', sessions.status === 200 && sessions.json?.sessions?.length >= 1);

  const verify = signup.json?.verifyUrl
    ? await req('/api/auth/verify', {
        method: 'POST',
        body: { token: new URL(signup.json.verifyUrl).searchParams.get('token') },
      })
    : null;
  check('email verification token works', verify?.status === 200, `status ${verify?.status ?? 'no link'}`);

  const forgot = await req('/api/auth/forgot', { method: 'POST', body: { email } });
  check(
    'forgot password returns a development reset link',
    forgot.status === 200 && !!forgot.json?.resetUrl,
    `status ${forgot.status}`
  );

  if (forgot.json?.resetUrl) {
    const token = new URL(forgot.json.resetUrl).searchParams.get('token');
    const reset = await req('/api/auth/reset', {
      method: 'POST',
      body: { token, password: secondPassword },
    });
    check('reset changes the password', reset.status === 200, `status ${reset.status}`);

    const oldSession = await req('/api/patients', { cookie });
    check('reset revokes existing sessions', oldSession.status === 401, `status ${oldSession.status}`);

    const oldLogin = await req('/api/auth/login', {
      method: 'POST',
      body: { email, password: firstPassword },
    });
    check('old password no longer works', oldLogin.status === 401, `status ${oldLogin.status}`);

    const newLogin = await req('/api/auth/login', {
      method: 'POST',
      body: { email, password: secondPassword },
    });
    check('new password works', newLogin.status === 200 && !!newLogin.cookie, `status ${newLogin.status}`);

    if (newLogin.cookie) {
      const remove = await req('/api/account/delete', {
        method: 'POST',
        cookie: newLogin.cookie,
        body: { password: secondPassword, confirm: 'DELETE' },
      });
      check('account deletion succeeds', remove.status === 200, `status ${remove.status}`);

      const gone = await req('/api/auth/login', {
        method: 'POST',
        body: { email, password: secondPassword },
      });
      check('deleted account cannot sign in', gone.status === 401, `status ${gone.status}`);
    }
  }

  const webhook = await req('/api/billing/webhook', { method: 'POST', body: {} });
  check('unstubbed webhook refuses unsigned traffic', webhook.status === 503 || webhook.status === 400, `status ${webhook.status}`);

  const pricing = await req('/pricing');
  const privacy = await req('/privacy');
  const terms = await req('/terms');
  const forgotPage = await req('/forgot');
  check('pricing page renders', pricing.status === 200);
  check('privacy page renders', privacy.status === 200);
  check('terms page renders', terms.status === 200);
  check('forgot page renders', forgotPage.status === 200);

  console.log(`\n${checks - failures}/${checks} checks passed`);
  if (failures > 0) process.exitCode = 1;
}

(async () => {
  try {
    if (!EXTERNAL) await startServer();
    await main();
  } catch (err) {
    console.error(err);
    process.exitCode = 1;
  } finally {
    await stopServer();
  }
})();