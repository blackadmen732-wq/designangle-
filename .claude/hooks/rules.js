#!/usr/bin/env node
// UserPromptSubmit: put the straight-talk rules in front of the model on every owner message,
// record the owner's approval of visual work when their own words give it, and switch autopilot
// on or off when the owner says so. Only this hook (the owner's own message) writes these records.
const fs = require('fs'), path = require('path');
let input = '';
process.stdin.on('data', (d) => (input += d)).on('end', () => {
  let prompt = '';
  try { prompt = JSON.parse(input).prompt || ''; } catch {}
  const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
  const dir = path.join(root, '.claude', 'approvals');
  const said = prompt.toLowerCase();
  let note = '';

  // autopilot: "autopilot on" (optionally "for 8 hours"), "autopilot off"
  const off = /\bautopilot\s+(off|stop|end)\b|\bstop\s+autopilot\b/.test(said);
  const on = !off && /\b(autopilot\s+on|turn\s+on\s+autopilot|start\s+autopilot)\b/.test(said);
  if (off) { try { fs.unlinkSync(path.join(dir, 'autopilot.json')); } catch {} note += '\nAutopilot is OFF. Deploys need the owner\'s approval again.'; }
  if (on) {
    const m = said.match(/autopilot[^.]*?\bfor\s+(\d{1,2})\s*(h|hours?)\b/);
    const hours = Math.min(48, Math.max(1, m ? +m[1] : 12));
    fs.mkdirSync(dir, { recursive: true });
    const until = new Date(Date.now() + hours * 3600e3).toISOString();
    fs.writeFileSync(path.join(dir, 'autopilot.json'), JSON.stringify({ at: new Date().toISOString(), until, words: prompt.slice(0, 500) }, null, 2));
    note += `\nAutopilot is ON until ${until}. Keep working without asking; deploys are allowed once the tests and checks pass, and each one is logged for the owner. Still stop for money, rights, legal or irreversible data changes.`;
  }

  const negated = /\b(not|don'?t|do not|never|no|isn'?t|without|un)\W{0,2}\w*\W{0,3}(approv|ship|deploy|go live)/.test(said);
  // an approval is a short message of the owner's own; a long paste that mentions "approved uses"
  // or "go live" somewhere is not one (this misfired on a pasted design brief)
  const approves = prompt.length <= 280 && /\b(i approve|approved\W*$|^\W*approved\b|approve it|ship it|deploy it|go live now|put it live|publish it)\b/.test(said.trim());
  if (approves && !negated) {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'visual.json'), JSON.stringify({ at: new Date().toISOString(), words: prompt.slice(0, 500) }, null, 2));
    note += '\nThe owner approved in this message; a deploy is allowed until the next edit to the site files.';
  }
  process.stdout.write(`STRAIGHT TALK (non-negotiable, .claude/skills/straight-talk/SKILL.md):
1. Say any problem (rights, access, cost, can't-do) the moment you see it, before building around it.
2. Never swap the owner's assets, references or asks for something else without saying what, why, and asking.
3. Checks passing means not broken, never "looks good". For visual work: compare to their references, get design-advisor critique, say where it falls short.
4. Report bad first: what's wrong, skipped or changed; then what works with proof; then what they decide.
5. Visual work ships only with the owner's approval or while the owner has autopilot on.
6. Plain words. "I didn't do X." "I got this wrong." No claims without proof.
7. Work independently: research, decide and fix without asking. Disagree when the owner is wrong, with the reason. Ask only for money, rights, legal or irreversible changes.${note}\n`);
});
