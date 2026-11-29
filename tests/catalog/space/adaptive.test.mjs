import assert from 'node:assert/strict';
import test from 'node:test';
import { compileExpression } from '../../../src/catalog/expr/index.mjs';
import { adaptiveTrace } from '../../../src/catalog/lib/space/adaptive.mjs';
import { mathExpression } from '../../../src/catalog/lib/space/math.mjs';
import { chart } from '../../../src/catalog/lib/spatial/parts.mjs';
import { compile, render } from '../../../src/catalog/index.mjs';
import { examples as functions } from '../../../src/catalog/kinds/space/function-plot.mjs';
import { examples as parametrics } from '../../../src/catalog/kinds/space/parametric-curve.mjs';

const program = f => compileExpression(f, { variables: ['x'] }).program;
test('pixel error subdivides smooth bends and never joins opposite sides of a pole or step', () => {
  const plot = (formula, scale) => adaptiveTrace([program(formula)], 'x', [-2,2], (x,y) => [x*100,y*scale], {window:[[-3,3]]});
  const small = plot('x^2', 8), large = plot('x^2', 750);
  assert.equal(large.length, 1);
  assert.ok(large[0].length > small[0].length);
  for (const [[a,ya],[b,yb]] of large[0].slice(1).map((p,i) => [large[0][i],p])) {
    if (Math.min(ya,yb) > 3) continue;
    const x = (a+b)/2;
    assert.ok(Math.abs(x*x - (ya+yb)/2)*750 <= .12+1e-9);
  }
  for (const f of ['1/(x-0.03)', 'sign(x-0.03)']) {
    const parts = plot(f, 750);
    assert.ok(parts.length >= 2);
    assert.ok(parts.every(part => part.at(-1)[0] < .03 || part[0][0] > .03));
  }
});

test('typeset expressions preserve fractions, powers and the evaluator’s grouping', () => {
  const checked = compileExpression('(-x)^2/(1+2*x)', { variables:['x'] });
  assert.ok(checked.ok);
  const markup = mathExpression(checked.program,'y');
  assert.match(markup,/<mfrac><msup><mrow><mo>\(<\/mo>.*<mo>\)<\/mo><\/mrow><mn>2<\/mn><\/msup>/);
  assert.doesNotMatch(markup.replace(/aria-label="[^"]*"/, ''), /[\^*]/);
});

function wideMarks(result) {
  const markup = render(result).split('<div class="pa-wide pa-layout">')[1];
  return [...markup.matchAll(/<circle data-va-datum="[^"]+" class="pa-mark" cx="([\d.-]+)" cy="([\d.-]+)" r="5"/g)].map(([,x,y]) => [+x,+y]);
}
function verifyMarks(marks, expected) {
  assert.equal(marks.length, expected.length);
  for (const [i,[x,y]] of marks.entries()) assert.ok(Math.hypot(x-expected[i][0],y-expected[i][1]) <= .25, `mark ${i} must sit on its mapped mathematical point`);
}

test('function features and parametric checkpoints sit at their evaluated coordinates', () => {
  const compiled = ({brief,proposal}) => compile(brief,proposal,{capabilities:['compute.expr']});
  const parabola = compiled(functions[0]);
  assert.ok(parabola.ok);
  const p = chart(760,[-3,3],[-6,6],{xTitle:'x',yTitle:'f(x)'});
  verifyMarks(wideMarks(parabola), parabola.spec.plots[0].marks.map(({x}) => p.pos(x,x*x-4)));

  const circle = compiled(parametrics[0]);
  assert.ok(circle.ok);
  const pairs = circle.spec.segments.flat(3);
  const bounds = i => {
    const values = [...pairs.map(p => p[i]), ...circle.spec.points.map(p => p[i ? 'y' : 'x'])];
    const low=Math.min(...values), high=Math.max(...values);
    return [low-.12*(high-low), high+.12*(high-low)];
  };
  const q=chart(760,bounds(0),bounds(1),{equal:true,xTitle:'Horizontal (cm)',yTitle:'Height (cm)'});
  verifyMarks(wideMarks(circle),circle.spec.times.map(t => q.pos(3*Math.cos(t),3*Math.sin(t))));
});
