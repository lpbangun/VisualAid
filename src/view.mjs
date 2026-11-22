export const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const escape = esc;
const doc = (title, body, script = '', navigation = true) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self'; style-src 'self'; script-src 'self'; base-uri 'none'; form-action 'none'">
<title>${escape(title)} · VisualAid</title><link rel="stylesheet" href="studio.css">${script}</head><body>
<header class="top"><div class="wrap top-inner">${navigation ? '<a class="wordmark" href="index.html">' : '<span class="wordmark">'}<span class="logo" aria-hidden="true">◈</span> VisualAid${navigation ? '</a>' : '</span>'}<span class="edition">OFFLINE TEACHING LAB <b> / </b> 01</span></div></header>
${body}<footer class="wrap foot"><span>VISUALAID / PROTOTYPE</span><span>Mechanical checks are not a teaching verdict.</span></footer></body></html>\n`;

export const catalog = [
  ['caption', '01', 'Legibility', 'Same frame. Same words. What changes when the caption treatment changes?', 'typed'],
  ['stripe', '02', 'The stripe game', 'Follow two tokens across two states of the same boundary.', 'typed'],
  ['compost', '03', 'Compost by volume', 'Change equal measures and watch the mixture total update.', 'typed'],
  ['chart', '04', 'Books by shelf', 'Compare three sample counts on a common scale.', 'typed'],
  ['photo', '05', 'Earthrise, annotated', 'Locate Earth and the lunar horizon in a real Apollo photograph.', 'sourced'],
  ['scene', '06', 'Path to the observatory', 'Use a fictional scene to talk about near and far. Simulated adapter only.', 'generated'],
  ['rule', '07', 'A rule in words', 'A control case: read one rule with no visual to decode.', 'text'],
];
const routeName = { typed: 'Typed visual', sourced: 'Sourced photo', generated: 'Generated-scene path', text: 'Text is better' };
export function gallery() {
  return doc('Teaching lab', `<main class="wrap home"><div class="intro"><p class="eyebrow">FIELD GUIDE / 7 LOCAL EXAMPLES</p><h1>See what<br>words alone miss<span>.</span></h1><p class="lede">Seven teaching tasks. Choose the visual that helps with the job—or leave the visual out entirely.</p></div>
<div class="tiles">${catalog.map(([id, num, title, desc, route]) => `<article class="tile ${route}"><p class="tile-meta"><span>${num}</span><span>${routeName[route]}</span></p><h2><a href="${id}.html">${title}<span aria-hidden="true"> ↗</span></a></h2><p>${desc}</p></article>`).join('')}</div>
<section class="policy"><h2>Inspect the decisions</h2><p>Each example has a JSON receipt. The image adapter gates can also be inspected without making a provider call.</p><ul><li><a href="scene-disabled.html">Disabled</a></li><li><a href="scene-unavailable.html">Unavailable</a></li><li><a href="scene-unverified.html">Unverified</a></li><li><a href="scene-no-consent.html">Consent missing</a></li><li><a href="wrong-objective.json">Wrong objective (JSON)</a></li></ul></section></main>`);
}

const captionFrame = `<svg viewBox="0 0 390 220" aria-hidden="true"><rect width="390" height="220" fill="#eed1a6"/><circle cx="277" cy="63" r="32" fill="#f8e1b3"/><path d="M0 135Q64 60 143 122T270 122Q350 58 390 127v93H0z" fill="#8ca698"/><path d="M0 143q95-38 179 20t211-32v89H0z" fill="#b7bb93"/><path d="M0 179q184-18 390-3v44H0z" fill="#c6bd98"/></svg>`;
const task = text => `<p class="task"><strong>Try it</strong> ${text}</p>`;
function captions(s) {
  const words = escape(s.caption);
  return `${task('Compare A and B. Which would be easier to read from the back of a room, and what changed?')}
<div class="split">${[['A', 'low', 'Low contrast'], ['B', 'high', 'High contrast']].map(([letter, tone, label]) => `<figure class="panel caption-example"><figcaption><b>${letter}</b> ${label}</figcaption><div aria-hidden="true" class="caption-frame">${captionFrame}<span class="sample-caption ${tone}">${words}</span></div></figure>`).join('')}</div>
<p class="equiv"><strong>Text equivalent:</strong> Both show the same landscape and caption: “${words}” A uses pale text over the landscape. B uses white text on an opaque dark backing.</p>`;
}
function stripe(s) {
  const frame = (title, state, suffix) => {
    const pattern = `stripe-${suffix}`;
    return `<figure class="panel"><figcaption>${title}</figcaption><svg class="game" viewBox="0 0 380 205" aria-hidden="true"><defs><pattern id="${pattern}" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><rect width="10" height="10" fill="#fff5de"/><rect width="4" height="10" fill="#23444b"/></pattern></defs>
    <rect x="195" width="185" height="205" fill="#dce9e4"/><path d="M195 0v205" stroke="#24565a" stroke-width="3" stroke-dasharray="7 6"/><g text-anchor="middle" fill="#23444b" font-weight="700" font-size="15"><text x="96" y="25">OUTSIDE</text><text x="284" y="25">INSIDE</text></g>
    ${[['striped', 79, `url(#${pattern})`], ['plain', 151, '#fff5de']].map(([token, y, fill]) => { const x = state[token] === 'inside' ? 284 : 96; return `<circle cx="${x}" cy="${y}" r="20" fill="${fill}" stroke="#23444b" stroke-width="3"/><text x="${x}" y="${y + 38}" text-anchor="middle" fill="#1d3641" font-size="15">${token}</text>`; }).join('')}</svg></figure>`;
  };
  return `${task('After one turn, which token crossed the dashed boundary? Point to where it started and ended.')}
<div class="split">${frame('Before the turn', s.before, 'before')}${frame('After the turn', s.after, 'after')}</div>
<p class="equiv"><strong>Text equivalent:</strong> Before: striped is ${s.before.striped}, plain is ${s.before.plain}. After: striped is ${s.after.striped}, plain is ${s.after.plain}.</p>`;
}
function compost(s) {
  return `${task('Add one measure of browns. What happens to the mixture total and to the cover depth?')}
<div class="panel compost" data-plan="${escape(s.id)}"><p>One outlined container = <strong>1 L</strong>. Filled containers count toward the mixture.</p>
<div class="measures">${['greens', 'browns'].map(kind => `<div class="measure"><label for="${kind}">${kind === 'greens' ? 'Greens' : 'Browns'} (1 L measures)</label><select id="${kind}">${Array.from({length: 7}, (_, i) => `<option${i === s[kind] ? ' selected' : ''}>${i}</option>`).join('')}</select><div class="buckets ${kind}" aria-hidden="true">${Array.from({length: 6}, (_, i) => `<span${i < s[kind] ? ' class="full"' : ''}></span>`).join('')}</div></div>`).join('')}</div>
<div class="totals" aria-live="polite"><div><span>Mixture volume</span><output id="mixture" for="greens browns">${s.greens + s.browns} L</output><p id="breakdown">${s.greens} L greens + ${s.browns} L browns</p></div><div><span>Cover depth · separate</span><strong>${s.coverDepth} cm</strong><p>Length; not added to the volume.</p></div></div>
<button type="button" id="reset-plan">Reset measures</button><small id="storage-status" role="status"></small><noscript><p>JavaScript is off; the initial values are shown and controls do not update the mixture.</p></noscript></div>
<p class="equiv"><strong>Scope:</strong> This is a volume arithmetic exercise, not a compost recipe or evidence that the mixture, ratio or cover is suitable.</p>`;
}
// Shared zero-origin bar geometry; callers validate values and units first.
export function barSvg(value, limit, ticks) {
  return `<svg viewBox="0 0 ${limit} 1" preserveAspectRatio="none" focusable="false"><rect x="0" y="0" width="${value}" height="1" fill="#2f766f"/>${ticks.map(t => `<line x1="${t}" x2="${t}" y1="0" y2="1" stroke="#31565b" opacity=".58" vector-effect="non-scaling-stroke"/>`).join('')}</svg>`;
}
function chart(s) {
  const limit = Math.max(4, Math.ceil(Math.max(...s.rows.map(row => row.value)) / 4) * 4);
  const ticks = Array.from({length: 5}, (_, i) => limit * i / 4);
  return `${task('Which shelf has the most books? How many more books are on that shelf than on the shelf with the fewest?')}
<div class="panel chart"><p><strong>Books per shelf</strong> · illustrative counts, not a survey</p><div class="bar-chart" aria-hidden="true">
${s.rows.map(r => `<div class="bar-row"><b>${escape(r.label)}</b>${barSvg(r.value, limit, ticks)}<span>${r.value}</span></div>`).join('')}
<div class="bar-axis"><span></span><div>${ticks.map(t => `<span>${t}</span>`).join('')}</div></div></div>
<table><caption>Chart data · ${s.unit}</caption><thead><tr><th scope="col">Shelf</th><th scope="col">Books (count)</th></tr></thead><tbody>${s.rows.map(r => `<tr><th scope="row">${escape(r.label)}</th><td>${r.value}</td></tr>`).join('')}</tbody></table></div>`;
}
export function lesson(s, receipt, filename, media, navigation) {
  let body;
  const status = receipt.media?.status;
  switch (s.objective) {
    case 'compare-legibility': body = captions(s); break;
    case 'trace-crossing': body = stripe(s); break;
    case 'adjust-volume': body = compost(s); break;
    case 'compare-counts': body = chart(s); break;
    case 'state-a-rule': body = `<div class="rule"><p>${escape(s.rule)}</p></div>`; break;
    case 'inspect-real-photo': {
      const p = receipt.media.provenance;
      body = status === 'admitted' ? `${task('Find the bright disk of Earth and the edge of the lunar foreground. What lies between them?')}
<figure class="photo panel"><div class="photo-stage"><img src="${media}" width="2400" height="2400" alt="Blue-white Earth above a dark, sloping lunar horizon, with black space between."><svg viewBox="0 0 100 100" aria-hidden="true"><g fill="none" stroke="#ffdb94" stroke-width=".52"><path d="M68 51h11l3-6h12M40 77l-10-7H9"/><circle cx="66" cy="51" r="1.2"/><circle cx="42" cy="78" r="1.2"/></g><g fill="#ffe3ae" font-weight="700" font-size="3.45"><text x="83" y="43">Earth</text><text x="8" y="66.8">Lunar horizon</text></g></svg></div>
<figcaption>${escape(p.attribution)}. <a href="${escape(p.sourceUrl)}">Source and file history</a> · <a href="${escape(p.displayRights.evidenceUrl)}">U.S. public-domain basis</a>. Labels are a separate overlay; local photo bytes are unchanged from the downloaded file.</figcaption></figure>
<p class="equiv"><strong>Text equivalent:</strong> The upper marker identifies Earth. The lower marker identifies the boundary between the Moon’s gray surface and black space. The dark gap is visible; this photo alone does not establish a distance or scale.</p>` : `<div class="policy"><h2>No photo displayed</h2><p>${escape(receipt.media.issue)}</p><p>This task needs an identified real photo. A generated substitute would change the task.</p></div>`;
      break;
    }
    case 'imagine-fictional-scene': {
      const simulation = receipt.media.provenance?.simulation;
      body = status === 'ingested' ? `${task('Which part of the path looks closest? Follow it toward the building and name a visual cue that suggests distance.')}
<figure class="panel scene"><p class="warning">${simulation ? 'SIMULATED ADAPTER · pre-made offline artwork · no provider contacted' : 'GENERATED ILLUSTRATION · fictional · not documentary evidence'}</p><img src="${media}" alt="${simulation ? 'A broad path winds toward a small domed observatory at dusk, narrowing in the distance; tall silhouetted grasses are in the foreground.' : 'Illustration requested for a fictional hilltop observatory. Actual image content has not been verified.'}"><figcaption>${simulation ? 'The path is wider near the viewer and narrows toward the observatory. The artwork contains no teaching labels or measurements.' : 'Check the actual scene independently before using it. No measurements should be inferred from it.'}</figcaption></figure>` : `<div class="policy"><h2>No illustration displayed</h2><p>Scene status: <strong>${escape(status)}</strong>. Adapter called: <strong>${receipt.media.called ? 'yes' : 'no'}</strong>.</p><p>Text alternative: Imagine a wide path in the foreground that narrows as it winds toward a small hilltop observatory. Which end of the path seems closest?</p></div>`;
      break;
    }
  }
  const summary = catalog.find(row => row[0] === s.id);
  return doc(s.title, `<main class="wrap lesson">${navigation ? '<a class="back" href="index.html">← All examples</a>' : ''}
<header class="lesson-head"><p class="eyebrow">${summary ? `${summary[1]} / ` : ''}${routeName[receipt.route]}</p><h1>${escape(s.title)}</h1><p class="lede">${escape(receipt.reason)}</p></header>
${body}<aside class="readout"><span>Validation: <b>${receipt.validation}</b></span><span>Review: <b>${receipt.review}</b></span><a href="${escape(filename)}.json">Open JSON receipt ↗</a></aside></main>`, s.objective === 'adjust-volume' ? '<script src="compost.js" defer></script>' : '', navigation);
}
