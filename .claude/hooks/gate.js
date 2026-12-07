#!/usr/bin/env node
// PreToolUse: no deploy of anything people will see without the owner's fresh approval,
// and no tool may write the approval itself. Exit 2 blocks the tool and tells the model why.
const fs = require('fs'), path = require('path');
let input = '';
process.stdin.on('data', (d) => (input += d)).on('end', () => {
  let ev = {};
  try { ev = JSON.parse(input); } catch { process.exit(0); }
  const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
  const tool = ev.tool_name || '', ti = ev.tool_input || {};
  const text = JSON.stringify(ti);
  const block = (why) => { process.stderr.write(why + '\n'); process.exit(2); };

  // only the owner's own words create an approval
  if (/approvals[\\/]+visual\.json|\.claude[\\/]+approvals/.test(text) && !/^(Read|Grep|Glob)$/.test(tool))
    block('Blocked: the approval file is written only by the owner\'s own message (straight-talk rule 5). Show the screenshots and ask.');

  const deploy = /^mcp__.*Vercel__(create_deployment|request_promote|assign_alias|promote)/i.test(tool)
    || (tool === 'Bash' && /\bvercel\b[^|;&]*\b(deploy|--prod|promote|alias)\b|\bnpx\s+vercel\b(?!\s+(ls|list|inspect|logs|whoami))/.test(ti.command || ''));
  if (!deploy) process.exit(0);

  // owner-controlled autopilot: allowed until it expires, and every deploy is logged
  let ap = null;
  try { ap = JSON.parse(fs.readFileSync(path.join(root, '.claude', 'approvals', 'autopilot.json'), 'utf8')); } catch {}
  if (ap && Date.parse(ap.until) > Date.now()) {
    try { fs.appendFileSync(path.join(root, '.claude', 'approvals', 'autopilot-log.txt'), `${new Date().toISOString()} ${tool} ${(ti.command || ti.name || '').toString().slice(0, 200)}\n`); } catch {}
    process.exit(0);
  }

  let ok = null;
  try { ok = JSON.parse(fs.readFileSync(path.join(root, '.claude', 'approvals', 'visual.json'), 'utf8')); } catch {}
  if (!ok) block('Blocked: nothing visual ships without the owner\'s approval (straight-talk rule 5). Show them the screenshots, say plainly what is still weak, and ask. Their message saying "approved" or "ship it" unlocks this, or \"autopilot on\" for unattended work.');

  // any edit to the site after the approval cancels it
  const approvedAt = Date.parse(ok.at), skip = new Set(['.git', 'node_modules', 'dist', '.check', '.claude', '.specify']);
  let newest = 0, newestFile = '';
  (function walk(d, depth) {
    if (depth > 6) return;
    let list = []; try { list = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of list) {
      if (skip.has(e.name)) continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p, depth + 1);
      else { try { const m = fs.statSync(p).mtimeMs; if (m > newest) { newest = m; newestFile = p; } } catch {} }
    }
  })(root, 0);
  if (newest > approvedAt + 1000)
    block(`Blocked: ${path.relative(root, newestFile)} changed after the owner approved (${ok.at}). Show them the new screenshots and get a fresh approval.`);
  process.exit(0);
});
