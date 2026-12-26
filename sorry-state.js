// Sorry State: rule-based checks for English error messages.
{
  const { $, esc } = RD;
  const SAMPLES = ['Oops! Something went wrong.', 'ERROR: Invalid input. You entered an illegal value!!', 'Request failed with status 500: null reference exception', "We couldn't save your changes because you're offline. Reconnect and try again."];

  const VAGUE = /\b(something went wrong|an? (unknown|unexpected|internal)? ?error (has )?occurr?ed|unknown error|unexpected error|operation failed|request failed|an error)\b/gi;
  const BLAME = /\b(you (failed|forgot|entered|must|did ?n[o']t|cannot|can't)|your (mistake|fault)|illegal|invalid|bad|wrong (value|input|password)|incorrect(ly)?|forbidden|prohibited)\b/gi;
  const JARGON = /\b(0x[\da-f]+|null|undefined|NaN|exception|stack ?trace|(status|code|error) ?:? ?\d{2,}|HTTP|API|JSON|SQL|timeout|timed out|token|payload|server|database|parameter|syntax|fatal|abort(ed)?|authenticat\w+|credentials|[45]\d\d)\b/gi;
  const CUTE = /\b(oops(ie)?|uh[- ]?oh|whoops|yikes|d'oh|oh no|aw,? snap|our bad)\b/gi;
  const ACTION = /\b(try|check|enter|choose|select|add|use|reload|refresh|reconnect|connect|contact|call|email|go to|sign in|log in|update|remove|wait|open|ask|turn on|allow|pick|change|shorten|upload)\b/i;
  const REASON = /\b(because|since|so that|is (full|expired|too|already|missing|offline)|has (expired|ended)|have (expired|ended)|you're offline|too (big|large|long|short|many)|already|no longer|ran out|isn't|aren't|doesn't|didn't match|needs?)\b/i;

  const review = msg => {
    const hits = re => msg.match(re) || [];
    const words = msg.trim().split(/\s+/).filter(Boolean).length;
    const quote = list => [...new Set(list)].slice(0, 3).map(s => `“${s}”`).join(', ');
    const shout = hits(/!{1,}|\b[A-Z]{4,}\b/g).filter(s => !/^(HTTP|JSON|HTML)$/.test(s));
    const vague = hits(VAGUE), blame = hits(BLAME), jargon = hits(JARGON), cute = hits(CUTE);
    const reason = REASON.test(msg) && !(vague.length && words < 7), action = ACTION.test(msg);
    return {
      marks: [...vague, ...blame, ...jargon, ...cute, ...shout],
      checks: [
        { ok: reason, title: 'Says what happened', text: reason ? 'It gives a reason.' : 'Name the thing that failed and why.' },
        { ok: action, title: 'Gives a next step', text: action ? 'It tells people what to do.' : 'This is a dead end. Add one action they can take.' },
        { ok: !vague.length, title: 'Is specific', text: vague.length ? `${quote(vague)} could mean anything.` : 'It avoids stock phrases.' },
        { ok: !blame.length, title: "Doesn't blame", text: blame.length ? `${quote(blame)} can read as an accusation.` : 'It keeps the reader out of trouble.' },
        { ok: !jargon.length, title: 'Uses plain words', text: jargon.length ? `${quote(jargon)} means little to most people. Move it to a details link.` : 'No technical terms found.' },
        { ok: !cute.length, title: "Isn't cute", text: cute.length ? `${quote(cute)} can grate when someone has just lost their work.` : 'It takes the problem seriously.' },
        { ok: !shout.length, title: 'Stays calm', text: shout.length ? 'Remove capitals and exclamation marks.' : 'No shouting.' },
        { ok: words <= 30, title: 'Is short enough', text: `${words} ${words === 1 ? 'word' : 'words'}.${words > 30 ? ' Aim for 30 or fewer.' : ''}` },
      ],
    };
  };
  RD.review = review;

  const mark = (msg, marks) => {
    const uniq = [...new Set(marks)].sort((a, b) => b.length - a.length);
    if (!uniq.length) return esc(msg);
    const re = new RegExp('(' + uniq.map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'g');
    return msg.split(re).map((p, i) => i % 2 ? `<mark>${esc(p)}</mark>` : esc(p)).join('');
  };

  const run = () => {
    const msg = $('ss-msg').value.trim();
    $('ss-mark').hidden = !msg;
    if (!msg) { $('ss-sum').textContent = 'Paste a message to check it'; $('ss-checks').innerHTML = ''; return; }
    const { marks, checks } = review(msg), good = checks.filter(c => c.ok).length;
    $('ss-sum').textContent = `Passes ${good} of ${checks.length} checks`;
    $('ss-mark').innerHTML = mark(msg, marks);
    $('ss-checks').innerHTML = RD.checks([...checks].sort((a, b) => a.ok - b.ok));
  };
  const build = () => {
    $('ss-new').textContent = ['ss-a', 'ss-b', 'ss-c'].map(id => $(id).value.trim()).filter(Boolean).map(s => /[.!?]$/.test(s) ? s : s + '.').join(' ') || 'Fill in the boxes to build a message.';
  };

  $('ss-samples').innerHTML = SAMPLES.map((s, i) => `<button type="button" class="quiet" data-i="${i}">${esc(s.length > 34 ? s.slice(0, 32).trim() + '…' : s)}</button>`).join('');
  $('ss-samples').addEventListener('click', e => { const i = e.target.dataset.i; if (i) { RD.set('ss-msg', SAMPLES[i]); run(); } });
  RD.field('ss-msg', SAMPLES[1]).addEventListener('input', run);
  ['ss-a', 'ss-b', 'ss-c'].forEach(id => RD.field(id).addEventListener('input', build));
  $('ss-copy').addEventListener('click', e => RD.copy(e.target, $('ss-new').textContent));
  RD.show['sorry-state'] = () => { run(); build(); };
}
