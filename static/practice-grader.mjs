export const MAX_UPLOAD = 512 * 1024;
export const tasks = Object.freeze({
  'beat-the-baseline': {
    seconds: 35 * 60,
    files: /(?:^|\/)buildFeed\.js$/i,
    signals: [
      [/\b(index|lookups?|new map|dictionary|o\(e\s*\+\s*p\))\b/i, 'The handoff describes a lookup strategy or complexity change.', 'Ask how the implementation avoids repeated scans.'],
      [/\b(benchmark|median|timings?)\b\s*(?:[:=-]|results?\b)|\b\d+(\.\d+)?\s*(ms|milliseconds)\b/i, 'The handoff includes benchmark evidence or a labeled benchmark result.', 'Request comparable before-and-after measurements.'],
      [/\b(first.match|duplicate|fall\s*back|unknown author)\b/i, 'The submission addresses an edge case from the existing behavior.', 'Ask how duplicate and missing authors were handled.']
    ]
  },
  'ship-the-fix': {
    seconds: 30 * 60,
    files: /(?:^|\/)billing_export\.py$/i,
    signals: [
      [/\b(zero|0 cents|promotional)\b/i, 'The submission discusses zero-dollar invoices.', 'Ask for evidence that zero-dollar invoices are exported.'],
      [/\b(unittest|regression|assert|tests? passed|acceptance checks?)\b/i, 'The submission mentions acceptance or regression verification.', 'Request acceptance check output and preserved export behavior.'],
      [/\b(rollout|regenerate|reconcile|support)\b/i, 'The handoff considers how to deliver or check the corrected export.', 'Ask for a rollout or post-release verification step.']
    ]
  },
  'launch-a-program': {
    seconds: 45 * 60,
    files: /\.(md|txt)$/i,
    signals: [
      [/\b(approval|approve|decision|sponsor)\b/i, 'The proposal identifies a decision or sponsor.', 'Ask for a specific approval request.'],
      [/\b(milestone|week\s*(?:1|one|3|three)|owner|staffing)\b/i, 'The submission addresses planning or ownership.', 'Request dated milestones and named owners.'],
      [/\b(median|guardrail|measurement|business days|metric)\b/i, 'The proposal identifies a measure of success.', 'Request a measurable outcome and a guardrail.']
    ]
  },
  'recover-a-program': {
    seconds: 40 * 60,
    files: /\.(md|txt)$/i,
    signals: [
      [/\b(security|identity|critical path|blocked|blocker)\b/i, 'The submission identifies a dependency or blocker.', 'Ask for the blocking dependency and its owner.'],
      [/\b(staged|overlap|extension|rollback|cutover)\b/i, 'The plan considers a cutover option or rollback.', 'Ask how cutover and rollback will be handled.'],
      [/\b(escalat\w*|status update|cadence|decision log)\b/i, 'The handoff includes escalation, a status update, or a decision log.', 'Request an escalation trigger and communication owner.']
    ]
  }
});

const filenamePattern = /^[^/\\\u0000-\u001f]{1,160}\.(zip|patch|diff|txt|md|js|py|json|csv)$/i;
const utf8 = new TextDecoder('utf-8', { fatal: true });

function inspectZip(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const signature = (offset, value) => offset >= 0 && offset + 4 <= view.byteLength && view.getUint32(offset, true) === value;
  let end = view.byteLength - 22;
  while (end >= Math.max(0, view.byteLength - 65557)) {
    if (signature(end, 0x06054b50) && end + 22 + view.getUint16(end + 20, true) === view.byteLength) break;
    end--;
  }
  if (end < Math.max(0, view.byteLength - 65557)) throw new Error('The ZIP directory could not be read.');
  const entries = view.getUint16(end + 10, true);
  const length = view.getUint32(end + 12, true);
  let cursor = view.getUint32(end + 16, true);
  if (!entries || entries > 256 || view.getUint16(end + 4, true) || view.getUint16(end + 6, true) ||
      view.getUint16(end + 8, true) !== entries || cursor + length !== end) {
    throw new Error('Upload a standard ZIP with 1–256 files or folders.');
  }
  const filenames = [];
  for (let i = 0; i < entries; i++) {
    if (!signature(cursor, 0x02014b50) || cursor + 46 > end) throw new Error('The ZIP directory is incomplete.');
    const nameLength = view.getUint16(cursor + 28, true);
    const next = cursor + 46 + nameLength + view.getUint16(cursor + 30, true) + view.getUint16(cursor + 32, true);
    if (!nameLength || nameLength > 512 || next > end) throw new Error('The ZIP contains an unreadable path.');
    filenames.push(utf8.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength)));
    cursor = next;
  }
  if (cursor !== end) throw new Error('The ZIP directory is incomplete.');
  return filenames;
}

function inspectArtifact(artifact) {
  if (!artifact) return null;
  if (typeof artifact.name !== 'string' || !filenamePattern.test(artifact.name) ||
      typeof artifact.data !== 'string' || artifact.data.length > Math.ceil(MAX_UPLOAD / 3) * 4) {
    throw new Error('Attach a supported file up to 512 KB.');
  }
  const bytes = Uint8Array.from(atob(artifact.data), (character) => character.charCodeAt(0));
  if (!bytes.length || bytes.length > MAX_UPLOAD) throw new Error('Attach a nonempty file up to 512 KB.');
  const isZip = /\.zip$/i.test(artifact.name);
  return {
    name: artifact.name,
    size: bytes.length,
    filenames: isZip ? inspectZip(bytes) : [artifact.name],
    text: isZip ? '' : utf8.decode(bytes)
  };
}

export function gradeSubmission(submission) {
  if (!submission || !Object.hasOwn(tasks, submission.scenario)) throw new Error('Unknown practice scenario.');
  if (typeof submission.work !== 'string' || submission.work.length > 16000 ||
      typeof submission.evidence !== 'string' || submission.evidence.length > 4000 ||
      !Number.isSafeInteger(submission.elapsed) || submission.elapsed < 0) {
    throw new Error('The submission has invalid fields.');
  }
  const task = tasks[submission.scenario];
  const work = submission.work.trim();
  const evidence = submission.evidence.trim();
  const artifact = inspectArtifact(submission.artifact);
  if (!work && !artifact) throw new Error('Add your solution in the canvas or attach completed work.');

  const strengths = [];
  const flags = [];
  if (work) strengths.push('The candidate included work in the canvas.');
  if (artifact) {
    if (artifact.filenames.some((name) => task.files.test(name))) {
      strengths.push('The attachment lists an expected deliverable file.');
    } else {
      flags.push('The attachment does not list the expected deliverable. Ask where the changes are.');
    }
  }
  if (evidence.length >= 20) strengths.push('The candidate included a written handoff.');
  else flags.push('Verification notes are missing or brief. Ask how the work was checked.');

  const reviewText = [work, evidence, artifact?.text].filter(Boolean).join('\n');
  for (const [pattern, match, missing] of task.signals) {
    if (pattern.test(reviewText)) strengths.push(match);
    else flags.push(missing);
  }
  const late = submission.elapsed >= task.seconds;
  if (late) flags.push('The submission came in after the suggested time limit.');
  return {
    outcome: flags.length ? 'Needs follow-up' : 'Ready for human review',
    late,
    elapsed: submission.elapsed,
    strengths,
    flags,
    artifact: artifact ? { name: artifact.name, size: artifact.size, filenames: artifact.filenames.length } : null
  };
}
