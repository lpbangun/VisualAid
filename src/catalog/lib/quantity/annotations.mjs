import { identifier, list, object, paragraph, requireAt } from '../../contracts.mjs';
import { formatValue } from '../../drawing.mjs';
import { rowIndex } from './data.mjs';

export const annotationFields = {
  events: list(object({ label: identifier, row: rowIndex, series: { type:'integer', minimum:0, maximum:3 } }, ['label','row']), 1, 4),
  band: object({ label: identifier, from: rowIndex, through: rowIndex }),
};

export function bindAnnotations(fields, ctx, series) {
  const alt = [], overlay = {};
  if (fields.events) overlay.events = fields.events.map(({label,row,series:i=0},j) => {
    const at = `/fields/events/${j}`, s = series[i], point = s?.rows[row];
    requireAt(point, `${at}/row`, 'Choose a row in the named series.');
    const name = ctx.claim(label,`${at}/label`);
    alt.push(paragraph(`${name} · ${s.title}: ${formatValue(point.x,s.x.unit)} → ${formatValue(point.value,s.y.unit)}.`));
    return { name, ...point, series: i };
  });
  if (fields.band) {
    const { label, from, through } = fields.band, s = series[0];
    requireAt(from < through && s.rows[through], '/fields/band', 'Choose two increasing row indices in the first series.');
    const start = s.rows[from].x, end = s.rows[through].x, name = ctx.claim(label,'/fields/band/label');
    overlay.band = { start,end,name };
    alt.push(paragraph(`${name} · ${formatValue(start,s.x.unit)} to ${formatValue(end,s.x.unit)}.`));
  }
  return { overlay, alt };
}

export function annotatedExample(example, events, band) {
  const { brief, proposal } = example;
  const claim = (id,text) => {
    brief.claims.push({ ...brief.claims[0], id, text });
    return id;
  };
  proposal.fields.events = events.map(([row,text,i],j) => ({ row,label:claim(`note-${j}`,text),...(i !== undefined && {series:i}) }));
  proposal.fields.band = { from: band[0], through: band[1], label:claim('period',band[2]) };
  example.writerPrompt += `\n\nSource annotations: ${events.map(([row,n,i]) => `${n} (series ${(i??0)+1}, observation ${row+1})`).join('; ')}. ${band[2]} covers observations ${band[0]+1}–${band[1]+1} of the first series.`;
  return example;
}
