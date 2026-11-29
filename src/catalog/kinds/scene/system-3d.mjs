import { object } from '../../contracts.mjs';
import { box, cylinder, compileObject, connectionsSchema, objectExample, partsSchema, renderObject, statesSchema } from '../../lib/spatial/models.mjs';
import { spatialStyles } from '../../lib/spatial/styles.mjs';
export { mount } from '../../lib/spatial/mount.mjs';

export const id = 'system-3d';
export const schema = object({ parts: partsSchema, connections: { ...connectionsSchema, minItems: 1 }, states: statesSchema });
export const compile = compileObject;
export const render = renderObject;
export const styles = spatialStyles(id);

// Assumed staged-scene schema. Stage references carry the highlights and live
// routes; the registry keeps the original alternative, including inactive routes.
export function fallback({ parts, connections, states }) {
  return { entities: parts.map(p => p.entity), relations: connections.map(c => c.relation),
    stages: states.map(({label,note,highlight,live}) => ({label,note,entities:highlight,relations:live})) };
}

export const examples = [
  objectExample(id,'introductory',{
    caption:'What stays live when a branch breaker trips?',
    prompt:'Secondary-school physics. Use a simplified distribution board to compare normal operation, one branch tripped, and main switch off. Trace the state of each supply path. Show logical connections, not wiring instructions.',
    parts:[
      ['board','Backplate','A backplate supports the devices in the simplified board.',box([0,0,-.38],[6.6,4.4,.24])],
      ['feed','Incoming supply','The incoming supply can still be live even when the main switch is off.',cylinder([-.7,1.54,.1],.22,.42)],
      ['main','Main switch','The main switch interrupts the supply to both branch breakers.',box([-.7,.51,.03],[1.38,.86,.57])],
      ['light','Lighting breaker','The lighting breaker can trip without interrupting the socket branch.',box([-1.82,-1.09,.03],[1.14,.81,.57])],
      ['socket','Socket breaker','The socket branch has a separate breaker.',box([1.14,-1.09,.03],[1.14,.81,.57])],
    ],
    relations:[
      ['incoming','flow','feed','main','The incoming supply reaches the input side of the main switch.'],
      ['lights','flow','main','light','The main switch supplies the lighting circuit when the lighting breaker is closed.',[[-1.82,.38,.35],[-1.82,-.44,.35]]],
      ['sockets','flow','main','socket','The main switch supplies the socket circuit when the socket breaker is closed.',[[1.14,.38,.35],[1.14,-.44,.35]]],
    ],
    states:[
      ['Both on','Both circuit paths conduct.',['main','light','socket'],['incoming','lights','sockets']],
      ['Lighting tripped','The lighting path opens; sockets still have a live path.',['main','socket'],['incoming','sockets']],
      ['Main off','Neither branch has a live path; the incoming side can still be live.',['feed'],['incoming']],
    ],
  }),
  objectExample(id,'advanced',{
    caption:'Follow the flow in a hydraulic relief loop',
    prompt:'University fluid-power lab. Compare delivery, pressure relief and pump stopped. Show where flow returns to the reservoir and distinguish the bypass from the actuator return.',
    parts:[
      ['base','Test bench','The bench carries the closed-loop teaching rig.',box([0,0,-.41],[7.8,5.4,.25])],
      ['tank','Reservoir','The reservoir feeds the pump and collects return fluid.',box([-2.4,.62,.12],[1.48,2.7,.78])],
      ['pump','Pump','The pump draws fluid from the reservoir into the pressure line.',cylinder([-.88,1.53,.12],.43,.78)],
      ['junction','Manifold','The pressure line branches at the manifold.',box([.67,1.46,.09],[.76,.66,.74])],
      ['actuator','Actuator','The actuator is the useful load on the delivery path.',cylinder([2.35,.95,.18],.47,.92)],
      ['relief','Relief valve','The relief valve opens a bypass to the reservoir when delivery is blocked and pressure reaches its set point.',box([.78,-.88,.1],[.92,.88,.71],20)],
      ['return','Return block','The return block collects fluid from either return path.',box([-1.02,-1.52,.07],[.87,.71,.66])],
    ],
    relations:[
      ['inlet','flow','tank','pump','The pump draws fluid from the reservoir.',[[-1.82,1.5,.53]]],
      ['pressure','flow','pump','junction','The pump discharges into the manifold.'],
      ['delivery','flow','junction','actuator','The manifold feeds the working actuator.'],
      ['load-return','flow','actuator','return','The actuator outlet returns fluid to the return block.',[[2.35,-1.9,.64],[-1.02,-1.9,.64]]],
      ['bypass','flow','junction','relief','Pressure can open the alternative route through the relief valve.'],
      ['relief-return','flow','relief','return','The relief outlet feeds the return block.'],
      ['outlet','flow','return','tank','Either return path leads back to the reservoir.',[[-2.43,-1.52,.52]]],
    ],
    states:[
      ['Delivery','Flow passes through the actuator, then returns to the tank.',['pump','actuator','return'],['inlet','pressure','delivery','load-return','outlet']],
      ['Relief','A blocked actuator receives no flow. The pump circulates fluid through the relief valve instead.',['pump','relief','return'],['inlet','pressure','bypass','relief-return','outlet']],
      ['Stopped','No route carries flow with the pump stopped in this simplified circuit.',['tank'],[]],
    ],
  }),
];
