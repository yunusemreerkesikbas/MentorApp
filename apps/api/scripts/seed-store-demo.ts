/**
 * Store screenshot demo (App Store / Play captures, art-source.local/social/reference/store/cekim-listesi.md).
 *
 *   elif@demo.test        Elif Yılmaz · YKS · Premium (FAKE premium-monthly)
 *                         6 TYT mock exams (38,50 → 48,25 net), this week's plan (today 2/4 done),
 *                         last week's 3 focus sessions (120 dk) so the weekly story can open
 *   can@demo.test, mert@demo.test, zeynep@demo.test   desk mates for frame 3 (YKS)
 *
 * Re-runnable: users upsert, rows use stable ids. Run it again on capture day: the plan moves to
 * the current week and every notebook entry Elif added in the app becomes due today.
 * Vision board, notebook photo and mood are done in the app (they need real uploads).
 *
 * Run: pnpm --filter @mentor/api exec ts-node -T scripts/seed-store-demo.ts
 * Someone's existing account instead of Elif: add --email=<address>. Then nothing is created or renamed,
 * no Premium is faked and no desk mates are made; only exams, plan, sessions and due entries are added.
 * Another database than localhost: add --allow-host=<the DATABASE_URL host> (deliberate, never by default).
 */
import "dotenv/config";
import { createHash } from "node:crypto";
import * as argon2 from "argon2";
import { Pool, type PoolClient } from "pg";
import { CURRENT_TERMS_VERSION } from "../src/modules/identity/domain/identity.constants";

const DEMO_PASSWORD = "SandikDemo2026";
const ELIF = { email: "elif@demo.test", name: "Elif Yılmaz", username: "elif_yilmaz" };
const DESK_MATES = [
  { email: "can@demo.test", name: "Can D.", username: "can_d" },
  { email: "mert@demo.test", name: "Mert K.", username: "mert_k" },
  { email: "zeynep@demo.test", name: "Zeynep A.", username: "zeynep_a" },
];

/** Date, correct, wrong of each TYT (120 questions, net = D − Y/4). */
const EXAMS: Array<[string, number, number, string]> = [
  ["2026-10-19", 47, 34, "38.50"],
  ["2026-11-02", 50, 36, "41.00"],
  ["2026-11-16", 49, 35, "40.25"],
  ["2026-11-23", 53, 37, "43.75"],
  ["2026-11-30", 53, 33, "44.75"],
  ["2026-12-07", 56, 31, "48.25"],
];
/** --email mode: leads up to the account's own latest exam (81,75 on 7 Aralık, +3,50 over the last of these). */
const EXAMS_LEADUP: Array<[string, number, number, string]> = [
  ["2026-10-12", 72, 22, "66.50"],
  ["2026-10-26", 75, 24, "69.00"],
  ["2026-11-09", 74, 23, "68.25"],
  ["2026-11-16", 78, 25, "71.75"],
  ["2026-11-23", 79, 25, "72.75"],
  ["2026-11-30", 84, 23, "78.25"],
];
/** TYT subjects with question counts and how strong Elif is in each (share of correct answers). */
const TYT: Array<[string, number, number]> = [
  ["tyt-turkce", 40, 0.47], ["tyt-tarih", 5, 0.55], ["tyt-cografya", 5, 0.5], ["tyt-felsefe", 5, 0.55],
  ["tyt-din", 5, 0.6], ["tyt-matematik", 40, 0.31], ["tyt-fizik", 7, 0.37], ["tyt-kimya", 7, 0.37], ["tyt-biyoloji", 6, 0.42],
];

const id = (seed: string): string => {
  const h = createHash("sha256").update(`store-demo:${seed}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
};

/** Spread `total` over slots by weight (largest remainder), never past each slot's cap. */
export function spread(total: number, weights: number[], caps: number[]): number[] {
  const out = caps.map(() => 0);
  let left = total;
  while (left > 0) {
    const open = caps.map((cap, i) => (out[i]! < cap ? i : -1)).filter((i) => i >= 0);
    if (!open.length) throw new Error(`Cannot place ${left} more answers.`);
    const sum = open.reduce((s, i) => s + weights[i]!, 0);
    const want = open.map((i) => ({ i, w: (left * weights[i]!) / sum }));
    let placed = 0;
    for (const { i, w } of want) {
      const add = Math.min(Math.floor(w), caps[i]! - out[i]!);
      out[i]! += add;
      placed += add;
    }
    if (placed === 0) {
      const best = want.sort((a, b) => (b.w % 1) - (a.w % 1))[0]!.i;
      out[best]! += 1;
      placed = 1;
    }
    left -= placed;
  }
  return out;
}

/** Calendar date in Istanbul, the app's day. */
const istanbulDay = (d = new Date()): string => new Date(d.getTime() + 3 * 3_600_000).toISOString().slice(0, 10);
const addDays = (day: string, n: number): string =>
  new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const monday = (day: string): string => addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));

async function upsertUser(c: PoolClient, u: { email: string; name: string; username: string }, hash: string, examType: string): Promise<string> {
  const found = await c.query<{ id: string }>("select id from users where lower(email) = lower($1)", [u.email]);
  if (found.rows[0]) {
    await c.query("update users set display_name = $2, exam_type = $3, updated_at = now() where id = $1", [found.rows[0].id, u.name, examType]);
    return found.rows[0].id;
  }
  return (await c.query<{ id: string }>(
    `insert into users (email, password_hash, display_name, username, exam_type, email_verified_at,
       kvkk_accepted_at, terms_accepted_at, terms_version, age_eligibility_confirmed_at)
     values ($1, $2, $3, $4, $5, now(), now(), now(), $6, now()) returning id`,
    [u.email, hash, u.name, u.username, examType, CURRENT_TERMS_VERSION],
  )).rows[0]!.id;
}

async function main(): Promise<void> {
  const url = new URL(process.env.DATABASE_URL ?? "");
  const allowed = process.argv.find((a) => a.startsWith("--allow-host="))?.slice("--allow-host=".length);
  if (!["localhost", "127.0.0.1"].includes(url.hostname) && allowed !== url.hostname) {
    throw new Error(`Refusing ${url.hostname}. Pass --allow-host=${url.hostname} if this database is meant for the demo.`);
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const c = await pool.connect();
  try {
    await c.query("begin");
    await c.query("select set_config('app.role','SERVICE',true)");
    const target = process.argv.find((a) => a.startsWith("--email="))?.slice("--email=".length);
    let elif: string;
    if (target) {
      const found = (await c.query<{ id: string }>("select id from users where lower(email) = lower($1) and status = 'ACTIVE'", [target])).rows[0];
      if (!found) throw new Error(`No active user ${target}.`);
      elif = found.id;
    } else {
      const hash = await argon2.hash(DEMO_PASSWORD);
      elif = await upsertUser(c, ELIF, hash, "YKS");
      for (const mate of DESK_MATES) await upsertUser(c, mate, hash, "YKS");
    }

    const hasSub = await c.query("select 1 from subscriptions where user_id = $1 and status = 'ACTIVE'", [elif]);
    if (!target && !hasSub.rows[0]) await c.query(
      `insert into subscriptions (user_id, plan_id, status, provider, provider_ref, current_period_start, current_period_end)
       values ($1, 'premium-monthly', 'ACTIVE', 'FAKE', $2, now(), now() + interval '30 days')`,
      [elif, `fake_store_demo_${elif}`],
    );

    // Mock exams.
    const exam = (await c.query<{ id: string }>("select id from exams where family = 'YKS' and is_current = true order by created_at desc limit 1")).rows[0];
    if (!exam) throw new Error("No current YKS exam: run the content seed first.");
    const caps = TYT.map(([, n]) => n);
    for (const [day, correct, wrong, net] of target ? EXAMS_LEADUP : EXAMS) {
      const cs = spread(correct, TYT.map(([, n, s]) => n * s), caps);
      const ws = spread(wrong, TYT.map(([, n, s]) => n * (1 - s)), caps.map((n, i) => n - cs[i]!));
      const total = cs.reduce((s, x) => s + x, 0) - ws.reduce((s, x) => s + x, 0) / 4;
      if (total.toFixed(2) !== net) throw new Error(`${day}: net ${total} ≠ ${net}`);
      const examId = id(`${elif}:exam:${day}`);
      await c.query(
        `insert into mock_exams (id, user_id, exam_id, taken_at, total_net, publisher_name) values ($1, $2, $3, $4, $5, null)
         on conflict (id) do update set taken_at = excluded.taken_at, total_net = excluded.total_net, updated_at = now()`,
        [examId, elif, exam.id, `${day}T07:00:00Z`, net],
      );
      await c.query("delete from mock_exam_subjects where mock_exam_id = $1", [examId]);
      for (const [i, [ref, n]] of TYT.entries()) {
        await c.query(
          "insert into mock_exam_subjects (id, mock_exam_id, subject_ref, correct, wrong, blank, net) values ($1, $2, $3, $4, $5, $6, $7)",
          [id(`${examId}:${ref}`), examId, ref, cs[i], ws[i], n - cs[i]! - ws[i]!, (cs[i]! - ws[i]! / 4).toFixed(2)],
        );
      }
    }

    // This week's plan: one done task on each past day, today's four (two done), one open on each later day.
    const today = istanbulDay();
    const week = Array.from({ length: 7 }, (_, i) => addDays(monday(today), i));
    // Drop this seed's tasks from the last 8 weeks (its stable ids), never the user's own tasks.
    const earlier = Array.from({ length: 56 }, (_, i) => addDays(week[0]!, -56 + i))
      .flatMap((day) => [0, 1, 2, 3].map((order) => id(`${elif}:task:${day}:${order}`)));
    await c.query("delete from plan_tasks where user_id = $1 and id = any($2::uuid[])", [elif, earlier]);
    const tasks: Array<[string, string, string, number, boolean, number]> = [];
    for (const day of week) {
      if (day < today) tasks.push([day, "Paragraf · 20 soru", "Türkçe", 25, true, 0]);
      if (day > today) tasks.push([day, "Problemler · 20 soru", "TYT Matematik", 30, false, 0]);
    }
    tasks.push(
      [today, "Problemler · 30 soru", "TYT Matematik", 40, true, 0],
      [today, "Paragraf · 25 soru", "Türkçe", 30, true, 1],
      [today, "Elektrik · konu tekrarı", "AYT Fizik", 35, false, 2],
      [today, "Üslü sayılar · kısa tekrar", "Matematik", 15, false, 3],
    );
    for (const [day, title, subject, minutes, done, order] of tasks) {
      await c.query(
        `insert into plan_tasks (id, user_id, task_date, title, subject, status, sort_order, duration_minutes) values ($1, $2, $3, $4, $5, $6, $7, $8)
         on conflict (id) do update set status = excluded.status, title = excluded.title, subject = excluded.subject, updated_at = now()`,
        [id(`${elif}:task:${day}:${order}`), elif, day, title, subject, done ? "DONE" : "PENDING", order, minutes],
      );
    }

    // Last week's focus: 3 sessions, 120 dk, longest 45, two days in a row.
    const lastMonday = addDays(week[0]!, -7);
    for (const [offset, minutes, subject] of [[1, 45, "TYT Matematik"], [2, 45, "Türkçe"], [4, 30, "AYT Fizik"]] as const) {
      const start = new Date(`${addDays(lastMonday, offset)}T14:00:00Z`);
      await c.query(
        `insert into study_sessions (id, user_id, started_at, ended_at, preset, planned_focus_minutes, actual_focus_seconds, subject, status)
         values ($1, $2, $3, $4, 'custom', $5, $6, $7, 'COMPLETED') on conflict (id) do nothing`,
        [id(`${elif}:session:${lastMonday}:${offset}`), elif, start, new Date(start.getTime() + minutes * 60_000), minutes, minutes * 60, subject],
      );
    }

    // Notebook entries added in the app for the capture (last 3 days): due today, as if added two days ago.
    const due = await c.query(
      `update mistake_notebook_entries set created_at = now() - interval '2 days', next_review_at = now() - interval '1 minute',
         review_count = 0, last_reviewed_at = null, status = 'ACTIVE', updated_at = now()
       where user_id = $1 and created_at > now() - interval '3 days'`,
      [elif],
    );

    await c.query("commit");
    console.log(`Ready: ${target ?? `${ELIF.email} (+${DESK_MATES.length} desk mates)`} · week ${week[0]}…${week[6]}, today ${today} · ${due.rowCount} notebook entries due`);
  } catch (error) {
    await c.query("rollback");
    throw error;
  } finally {
    c.release();
    await pool.end();
  }
}

if (require.main === module) void main().catch((e: unknown) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
