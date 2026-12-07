#!/usr/bin/env node
// UserPromptSubmit: put the straight-talk rules in front of the model on every owner message,
// and record the owner's approval of visual work when their own words give it.
const fs = require('fs'), path = require('path');
let input = '';
process.stdin.on('data', (d) => (input += d)).on('end', () => {
  let prompt = '';
  try { prompt = JSON.parse(input).prompt || ''; } catch {}
  const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
  const said = prompt.toLowerCase();
  const negated = /\b(not|don'?t|do not|never|no|isn'?t|without|un)\W{0,2}\w*\W{0,3}(approv|ship|deploy|go live)/.test(said);
  const approves = /\b(i approve|approved|approve it|ship it|deploy it|go live|put it live|publish it)\b/.test(said);
  let note = '';
  if (approves && !negated) {
    const dir = path.join(root, '.claude', 'approvals');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'visual.json'), JSON.stringify({ at: new Date().toISOString(), words: prompt.slice(0, 500) }, null, 2));
    note = '\nThe owner approved in this message; a deploy is allowed until the next edit to the site files.';
  }
  process.stdout.write(`STRAIGHT TALK (non-negotiable, .claude/skills/straight-talk/SKILL.md):
1. Say any problem (rights, access, cost, can't-do) the moment you see it, before building around it.
2. Never swap the owner's assets, references or asks for something else without saying what, why, and asking.
3. Checks passing means not broken, never "looks good". For visual work: compare to their references, get design-advisor critique, say where it falls short.
4. Report bad first: what's wrong, skipped or changed; then what works with proof; then what they decide.
5. Visual work is done only when the owner approves screenshots. Deploys are blocked by hook until then.
6. Plain words. "I didn't do X." "I got this wrong." No claims without proof.${note}\n`);
});
