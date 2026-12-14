import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const tempOutDir = fs.mkdtempSync(path.join(os.tmpdir(), "desk-shuffle-test-"));
fs.writeFileSync(
  path.join(tempOutDir, "package.json"),
  JSON.stringify({ type: "commonjs" })
);

execFileSync(
  process.execPath,
  [
    path.join(process.cwd(), "node_modules", "typescript", "bin", "tsc"),
    path.join(process.cwd(), "src", "lib", "shuffle.ts"),
    "--outDir",
    tempOutDir,
    "--module",
    "commonjs",
    "--target",
    "es2022",
    "--moduleResolution",
    "node",
    "--skipLibCheck",
  ],
  { stdio: "inherit" }
);

const require = createRequire(import.meta.url);
const shuffleMod = require(path.join(tempOutDir, "shuffle.js"));

test("normalizeDeskId validates Desk-1 through Desk-5", () => {
  assert.equal(shuffleMod.normalizeDeskId("1"), "Desk-1");
  assert.equal(shuffleMod.normalizeDeskId("desk-3"), "Desk-3");
  assert.equal(shuffleMod.normalizeDeskId("DESK 5"), "Desk-5");
  assert.equal(shuffleMod.normalizeDeskId("0"), null);
  assert.equal(shuffleMod.normalizeDeskId("6"), null);
  assert.equal(shuffleMod.normalizeDeskId("abc"), null);
});

test("selectOfficeEmployees excludes Night_WFH and respects 2/1/2 quotas", () => {
  const employees = [
    { emp_id: "E1", name: "M1", current_shift: "Morning" },
    { emp_id: "E2", name: "M2", current_shift: "Morning" },
    { emp_id: "E3", name: "M3", current_shift: "Morning" },
    { emp_id: "E4", name: "G1", current_shift: "General" },
    { emp_id: "E5", name: "A1", current_shift: "Afternoon" },
    { emp_id: "E6", name: "A2", current_shift: "Afternoon" },
    { emp_id: "E7", name: "W1", current_shift: "Night_WFH" },
    { emp_id: "E8", name: "W2", current_shift: "Night_WFH" },
  ];

  const selected = shuffleMod.selectOfficeEmployees(employees, 5);
  assert.equal(selected.length, 5);
  assert.equal(
    selected.some((e) => e.current_shift === "Night_WFH"),
    false
  );
  assert.equal(
    selected.filter((e) => e.current_shift === "Morning").length,
    2
  );
  assert.equal(
    selected.filter((e) => e.current_shift === "General").length,
    1
  );
  assert.equal(
    selected.filter((e) => e.current_shift === "Afternoon").length,
    2
  );
});

test("generateDailyAssignments leaves extra desks Free (Leave) when < 5 office employees", () => {
  const desks = [1, 2, 3, 4, 5].map((n) => ({
    desk_id: `Desk-${n}`,
    qr_url: `https://example.com/desk/${n}`,
  }));
  const employees = [
    { emp_id: "E1", name: "Rahul", current_shift: "Morning" },
    { emp_id: "E2", name: "Priya", current_shift: "General" },
    { emp_id: "E3", name: "Ananya", current_shift: "Night_WFH" },
  ];

  const assignments = shuffleMod.generateDailyAssignments({
    date: "2026-12-15",
    desks,
    employees,
  });

  assert.equal(assignments.length, 5);
  const occupied = assignments.filter((a) => a.status === "Occupied");
  const free = assignments.filter((a) => a.status === "Free (Leave)");
  assert.equal(occupied.length, 2);
  assert.equal(free.length, 3);
  assert.equal(
    occupied.some((a) => a.assigned_to === "Ananya"),
    false
  );
  for (const f of free) {
    assert.equal(f.assigned_to, null);
  }
});

test("cleanup temp dir", () => {
  fs.rmSync(tempOutDir, { recursive: true, force: true });
  assert.ok(true);
});
