import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const workflowUrl = new URL("../.github/workflows/sync-upstream.yml", import.meta.url);

async function readWorkflow() {
  return readFile(workflowUrl, "utf8");
}

// Split the job's step list so assertions can talk about "the step that ..."
// instead of scattering checks over the whole file.
function stepBlocks(workflow) {
  return workflow.split(/\n {6}- name: /);
}

test("sync workflow is weekly and manual", async () => {
  const workflow = await readWorkflow();
  assert.ok(workflow.includes("schedule:"), "no schedule trigger");
  assert.ok(workflow.includes("workflow_dispatch"), "no workflow_dispatch trigger");
  assert.ok(workflow.includes("0 6 * * 1"), "weekly Monday 06:00 UTC cron missing");
});

test("sync workflow uses no extra credentials", async () => {
  const workflow = await readWorkflow();
  assert.ok(!workflow.includes("secrets."), "only the default GITHUB_TOKEN may authenticate");
  assert.ok(workflow.includes("github.token"), "the workflow should use the default github.token");
  // Upstream is read-only input: its tags are fetched from the public URL,
  // never with a credential and never pushed to.
  assert.ok(
    workflow.includes("git remote add upstream https://github.com/NuvioMedia/NuvioTVSmart.git"),
    "the upstream remote must point at the public upstream repository"
  );
  assert.ok(
    workflow.includes("'+refs/tags/*:refs/upstream-tags/*'"),
    "upstream tags must be fetched into the refs/upstream-tags namespace"
  );
});

test("sync workflow restores the fork version before pushing", async () => {
  const workflow = await readWorkflow();
  // Task 3's CLI drives the play: detect picks the tag, restore-version keeps
  // the fork's version so the sync push can never fire the release workflow.
  assert.ok(workflow.includes("upstream-sync.mjs detect"), "detect call missing");
  assert.ok(workflow.includes("fork_version"), "fork version must be captured before the merge");
  assert.ok(workflow.includes("restore-version --version"), "restore-version call missing");
  const restoreAt = workflow.indexOf("restore-version");
  const pushAt = workflow.indexOf("push origin HEAD:main");
  assert.ok(pushAt !== -1, "no push to main in the workflow");
  assert.ok(restoreAt < pushAt, "the fork version must be restored before the push");
  // The clean path restores every version-bearing file, not just package.json:
  // appinfo.json and package-lock.json (root and packages."") carry the same
  // fork version rule.
  const restoreStep = stepBlocks(workflow).find(
    (block) => block.includes("restore-version") && block.includes("git commit --no-verify")
  );
  assert.ok(restoreStep, "no restore step found");
  for (const file of ["package.json", "appinfo.json", "package-lock.json"]) {
    assert.ok(restoreStep.includes(file), `the restore must cover ${file}`);
  }
});

test("sync workflow auto-resolves version-file conflicts before re-evaluating", async () => {
  const workflow = await readWorkflow();
  // Independent version numbering makes upstream's bumps conflict on the
  // version files at every sync. The merge step resolves those mechanically
  // (upstream's file + the fork's version values) so a version-only conflict
  // never forces a PR.
  const mergeStep = stepBlocks(workflow).find((block) =>
    block.includes("git merge --no-ff --no-commit")
  );
  assert.ok(mergeStep, "no merge step found");
  const autoResolveAt = mergeStep.indexOf("git checkout --theirs");
  assert.ok(autoResolveAt !== -1, "the merge step must auto-resolve conflicted version files");
  assert.ok(
    mergeStep.includes('restore-version --version "$FORK_VERSION" --file'),
    "the auto-resolve must restore the fork version per file"
  );
  assert.ok(mergeStep.includes('git add "$file"'), "the auto-resolve must stage the resolved file");
  for (const file of ["package.json", "appinfo.json", "package-lock.json"]) {
    assert.ok(mergeStep.includes(file), `the auto-resolve must cover ${file}`);
  }
  // Ordering: the auto-resolve runs before the conflict re-evaluation (the
  // last --diff-filter=U check decides conflict=true/false) ...
  const reevaluationAt = mergeStep.lastIndexOf("--diff-filter=U");
  assert.ok(reevaluationAt !== -1, "the merge step must re-evaluate conflicts");
  assert.ok(
    autoResolveAt < reevaluationAt,
    "the auto-resolve must run before the conflict re-evaluation"
  );
  // ... and before any push.
  const firstPushAt = workflow.indexOf("git push");
  assert.ok(firstPushAt !== -1, "no push in the workflow");
  assert.ok(
    workflow.indexOf("git checkout --theirs") < firstPushAt,
    "the auto-resolve must run before any push"
  );
});

test("sync workflow keeps the seam guard step non-fatally self-contained", async () => {
  const workflow = await readWorkflow();
  const guardStep = stepBlocks(workflow).find((block) => block.includes("fork-seam-guard.mjs"));
  assert.ok(guardStep, "no seam-guard reporting step found");
  assert.ok(
    guardStep.includes("| tee seam-guard-output.txt || true"),
    "the guard pipeline must carry its own || true"
  );
  assert.ok(
    !guardStep.includes("exit 0"),
    "non-fatality must not rely on a trailing exit 0 (lost under a pipefail shell)"
  );
});

test("sync workflow gates with build and tests", async () => {
  const workflow = await readWorkflow();
  assert.ok(workflow.includes("npm run build"), "gate must run npm run build");
  assert.ok(workflow.includes("npm test"), "gate must run npm test");
  assert.ok(workflow.includes("npm run build && npm test"), "the gate must be build then tests");
  assert.ok(
    workflow.indexOf("npm run build") < workflow.indexOf("push origin HEAD:main"),
    "the gate must run before the push to main"
  );
});

test("sync workflow mirrors the gate into failure PRs", async () => {
  const workflow = await readWorkflow();
  assert.ok(workflow.includes("pull-requests: write"), "PR creation needs pull-requests: write");
  assert.ok(workflow.includes("gh pr create"), "no PR fallback in the workflow");
  assert.ok(workflow.includes("tee gate-output"), "the gate output is not captured");
  // GITHUB_TOKEN PRs get no GitHub CI runs, so the PR body must carry the
  // captured output itself instead of linking to a run.
  const failurePrStep = stepBlocks(workflow).find(
    (block) => block.includes("gh pr create") && block.includes("gate-output")
  );
  assert.ok(failurePrStep, "no PR-creation step references the captured gate output");
  assert.ok(
    failurePrStep.includes("--body-file"),
    "the failure PR body must be built from a file carrying the gate output"
  );
});

test("sync workflow never pushes conflicted trees to main", async () => {
  const workflow = await readWorkflow();
  assert.ok(workflow.includes("--diff-filter=U"), "conflict detection missing");
  assert.ok(workflow.includes("git add -A"), "conflict markers must be committed with git add -A");
  assert.ok(
    workflow.includes("git commit --no-verify"),
    "merge commits must skip the prettier hook"
  );
  const mainPushStep = stepBlocks(workflow).find((block) =>
    block.includes("push origin HEAD:main")
  );
  assert.ok(mainPushStep, "no push to main found");
  assert.ok(
    mainPushStep.includes("steps.gate.outcome"),
    "the push to main must be gated on a green gate (skipped steps do not stop later ones)"
  );
  const conflictStep = stepBlocks(workflow).find((block) => block.includes("git add -A"));
  assert.ok(conflictStep, "no step commits the conflict markers");
  assert.ok(conflictStep.includes("push origin"), "the conflict step must push the sync branch");
  assert.ok(!conflictStep.includes("HEAD:main"), "the conflict step must never push to main");
  assert.ok(conflictStep.includes("gh pr create"), "the conflict step must open a PR");
  assert.ok(
    conflictStep.includes("git diff --name-only --diff-filter=U"),
    "the conflict PR body must list the conflicting files"
  );
  assert.ok(
    conflictStep.includes("resolution policy"),
    "the conflict PR body must point at the resolution policy"
  );
  // Every push goes to origin only; the upstream repo is fetch-only.
  for (const line of workflow.split("\n")) {
    if (line.includes("git push")) {
      assert.ok(line.includes("git push origin"), `push must target origin: ${line}`);
      assert.ok(!line.includes("git push upstream"), `never push to the upstream repo: ${line}`);
    }
  }
});
