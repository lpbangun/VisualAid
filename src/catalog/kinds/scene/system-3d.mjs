import { object, requireAt } from '../../contracts.mjs';
import { sequenceSchema } from '../../reference/sequence.mjs';
import { checkSequence } from '../../lib/process/evidence.mjs';
import { keyedParts } from '../../lib/process/staged-fallback.mjs';
import { part, compileObject, connectionsSchema, objectExample, partsSchema, statesSchema } from '../../lib/scene/models.mjs';
import { objectStyles, renderObject } from '../../lib/scene/object-figure.mjs';
export { mount } from '../../lib/scene/object-mount.mjs';

export const id = 'system-3d';
export const schema = object({ parts: partsSchema, connections: { ...connectionsSchema, minItems: 1 }, states: statesSchema, order: sequenceSchema },
  ['parts', 'connections', 'states']);
export function compile(fields, ctx) {
  const result = compileObject(fields, ctx);
  if (fields.order) {
    const { spec } = checkSequence(fields.order, ctx, '/fields/order');
    requireAt(spec.steps.length === result.spec.states.length && spec.steps.every(({ label, description }, i) =>
      label === result.spec.states[i].label && description === result.spec.states[i].note), '/fields/order',
    'Bind stage entities that describe the same states in the same order.');
  }
  return result;
}
export const render = renderObject;
export const styles = objectStyles(id);

// Emphasis is shown by part, not by live wires. The unchanged source
// alternative contains exactly which routes are live or inactive per state.
export function fallback({ parts, connections, states, order }, spec) {
  const focus = states.map(state => state.highlight);
  if (!order || parts.length < 2 || new Set(spec.solids.map(p => p.label)).size < parts.length ||
      focus.some((ids, i) => i && !ids.length) || new Set(focus.map(ids => [...ids].sort().join('/'))).size !== focus.length) return null;
  return { parts: keyedParts(parts.map(p => p.entity)), relations: connections.filter((_, i) => spec.links[i].route).map(c => c.relation), order, focus };
}

const wire = (start,end,via=[],material='blue') => ({ conduit:'wire',radius:.071,start,end,via,material });
const pipe = (start,end,via=[],material='orange') => ({ conduit:'pipe',radius:.095,start,end,via,material });
export const examples = [
  objectExample(id,'introductory',{
    caption:'What stays live when a branch breaker trips?',
    prompt:'Secondary-school physics. Use a simplified distribution board to compare normal operation, one branch tripped, and main switch off. Trace the state of each supply path. Show logical connections, not wiring instructions.',
    parts:[
      ['board','Backplate','A backplate supports the devices in the simplified board.',part('board',[0,0,.04],[5.95,4.40,.20],'neutral')],
      ['feed','Incoming supply','The incoming supply can still be live even when the main switch is off.',part('terminal',[-1.72,1.66,.35],[.68,.60,.47],'amber')],
      ['main','Main switch','The main switch interrupts the supply to both branch breakers.',part('breaker',[0,.47,.49],[1.21,1.22,.70],'orange')],
      ['light','Lighting breaker','The lighting breaker can trip without interrupting the socket branch.',part('breaker',[-1.56,-1.29,.47],[.98,1.32,.66],'teal')],
      ['socket','Socket breaker','The socket branch has a separate breaker.',part('breaker',[1.56,-1.29,.47],[.98,1.32,.66],'violet')],
    ],
    relations:[
      ['incoming','flow','feed','main','The incoming supply reaches the input side of the main switch.',wire([.44,0,0],[0,.44,-.18],[[0,1.66,.35]],'amber')],
      ['lights','flow','main','light','The main switch supplies the lighting circuit when the lighting breaker is closed.',wire([-.19,-.48,-.15],[0,.46,-.16],[[-.23,-.36,.36],[-1.56,-.36,.36]],'teal')],
      ['sockets','flow','main','socket','The main switch supplies the socket circuit when the socket breaker is closed.',wire([.19,-.48,-.15],[0,.46,-.16],[[.23,-.36,.36],[1.56,-.36,.36]],'violet')],
    ],
    states:[
      ['Both on','Both branches are energized. The bands trace supply paths, not electron drift.',['feed','main','light','socket'],['incoming','lights','sockets']],
      ['Lighting tripped','The lighting path opens; sockets still have a live path.',['feed','main','socket'],['incoming','sockets']],
      ['Main off','Neither branch has a live path; the incoming side can still be live.',['feed'],['incoming']],
    ],
  }),
  objectExample(id,'advanced',{
    caption:'Follow the flow in a hydraulic relief loop',
    prompt:'University fluid-power lab. Compare delivery, pressure relief and pump stopped. Show where flow returns to the reservoir and distinguish the bypass from the actuator return.',
    parts:[
      ['tank','Reservoir','The reservoir feeds the pump and collects return fluid. Its sight strip shows fluid level.',part('tank',[-3.08,.73,.89],[1.64,1.53,1.75],'teal')],
      ['pump','Pump','The pump draws fluid from the reservoir into the pressure line.',part('pump',[-.99,.94,.62],[1.32,1.24,1.22],'orange')],
      ['junction','Manifold','The pressure line branches at the manifold.',part('bevelled-block',[.76,1.0,.44],[.70,.70,.62],'amber')],
      ['actuator','Cylinder & rod','Pressure moves the piston and extends its rod. The return path is shown schematically.',part('piston',[2.68,.24,1.08],[1.27,1.24,2.14],'blue')],
      ['relief','Relief valve','The relief valve opens a bypass to the reservoir when delivery is blocked and pressure reaches its set point.',part('valve',[.70,-1.17,.50],[1.08,1.00,1.0],'violet')],
      ['return','Return block','The return block collects fluid from either return path.',part('bevelled-block',[-1.15,-1.85,.33],[.75,.72,.52],'magenta')],
    ],
    relations:[
      ['inlet','flow','tank','pump','The pump draws fluid from the reservoir.',pipe([.37,.18,-.15],[-.53,.05,0],[[-1.97,1.01,.625]],'teal')],
      ['pressure','flow','pump','junction','The pump discharges into the manifold.',pipe([.53,.05,0],[-.48,0,.13],[], 'orange')],
      ['delivery','flow','junction','actuator','The manifold feeds the working actuator.',pipe([.46,0,.18],[-.35,.19,-.23],[[1.86,1,.58],[1.86,.47,.58]])],
      ['load-return','flow','actuator','return','The actuator outlet returns fluid to the return block.',pipe([.24,-.23,.18],[.26,-.40,0],[[3.34,-.05,1.47],[3.34,-.05,.36],[3.34,-2.62,.36],[-.955,-2.62,.36]],'blue')],
      ['bypass','flow','junction','relief','Pressure can open the alternative route through the relief valve.',pipe([0,-.45,.12],[0,.30,-.21],[[.76,.33,.51],[.70,-.49,.30]],'violet')],
      ['relief-return','flow','relief','return','The relief outlet feeds the return block.',pipe([-.36,0,-.21],[.42,.21,0],[[-.21,-1.17,.30],[-.21,-1.70,.32]],'violet')],
      ['outlet','flow','return','tank','Either return path leads back to the reservoir.',pipe([-.46,0,0],[.18,-.42,-.29],[[-2.78,-1.85,.33],[-2.78,-.45,.33]],'blue')],
    ],
    states:[
      ['Delivery','Flow extends the cylinder rod and returns to the reservoir.',['tank','pump','junction','actuator','return'],['inlet','pressure','delivery','load-return','outlet']],
      ['Relief','The actuator is blocked. Flow returns through the relief valve instead.',['tank','pump','junction','relief','return'],['inlet','pressure','bypass','relief-return','outlet']],
      ['Stopped','No route carries flow with the pump stopped in this simplified circuit.',['tank'],[]],
    ],
  }),
];
