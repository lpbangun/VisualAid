import { activation, clamp, concentrationAt, energyAt, fmt, rateConstant, successChance } from './models.mjs';
import { arrow, circle, describe, line, link, panel, part, path, plot, readout, samples, slider, sync, text, update, values, wire } from './ui.mjs';
import { catalystInput, chanceLabel, density, temp } from './particles.mjs';

const axisText = (x,y,v,anchor='start') => text(x,y,v,'tick',`text-anchor="${anchor}"`);
const set = (ctx,key) => v => ctx.set({[key]:+v});
const pyEnergy = e => 213-23*e;
function energyFigure(m,s) {
  const px = p => 55+318*p;
  const peak = activation(m,s.catalyst), base = activation(m,0), chance = successChance(m,s.temperature,s.catalyst);
  const grid = [0,2,4,6].map(v => line(55,pyEnergy(v),373,pyEnergy(v),v?'grid':'axis')+axisText(45,pyEnergy(v)+5,v,'end')).join('');
  const points = c => samples(90,p=>[px(p),pyEnergy(energyAt(m,p,c))]);
  const peakY = pyEnergy(peak);
  const chart = plot(grid+line(55,34,55,213,'axis')+path(points(0),'reference')+path([...points(s.catalyst),[373,213],[55,213]],'energy-fill',true)+path(points(s.catalyst),'curve')+
    part('barrier',arrow(px(.5),213,px(.5),peakY+7,'probe-head')+circle(px(.5),peakY,20,'gx-hit','data-drag="catalyst"')+circle(px(.5),peakY,6,'point no-hit')+
      text(px(.5)+13,peakY+(s.catalyst>.24?1:-11),`Barrier ${fmt(peak)} E`,'note'))+
    (s.catalyst>.24?text(px(.5),pyEnergy(base)-11,'No catalyst','note','text-anchor="middle"'):'')+
    text(55,26,'Energy (relative E)','gx-direct')+axisText(55,240,'Reactants')+axisText(373,240,'Product','end'),257,'data-drag-plot')+
    `<div class="rx-chance" data-link="barrier"><span>Chance an A+B encounter makes product</span><div><i style="width:${100*chance}%"></i></div><strong>${chanceLabel(chance)}</strong></div>`;
  return [chart,`Activation barrier ${fmt(peak)} E · ${chanceLabel(chance)} success per A+B encounter at T = ${s.temperature}`,
    [describe(`Catalyst fraction ${s.catalyst}. Solid route peaks at ${fmt(peak)}; the dashed uncatalyzed route peaks at ${base}. Both start at 0 and end at ${m.product}. Chance an A+B encounter makes product: ${chanceLabel(chance)} at temperature ${s.temperature}.`),
      values(['Progress','Selected energy','No catalyst'],[0,.25,.5,.75,1].map(p=>[`${100*p}%`,fmt(energyAt(m,p,s.catalyst)),fmt(energyAt(m,p,0))]))]];
}
export const energyStage = {
  hue:'orange',family:'Scene and model',glyph:'⬡',model:['kinetics'],params:['catalyst','temperature'],targets:['barrier'],
  render({kinetics:m},s) {
    const [chart,status,alt] = energyFigure(m,s);
    return panel(catalystInput(s),chart,status,alt,`<div class="gx-keys">${link('barrier','↑ Activation barrier')}<span>Drag the peak down or use the slider</span></div>`);
  },mount(root,{kinetics:m},ctx) {
    return wire(root,ctx,()=>{
      const [chart,status,alt] = energyFigure(m,ctx.state);
      sync(root,'catalyst',ctx.state.catalyst);update(root,'chart',chart);readout(root,'status',status);update(root,'alt',alt);
    },{input:{catalyst:set(ctx,'catalyst')},dragFocus:'catalyst',drag:(_x,y)=>{
      const v = clamp((m.barrier-(213-y)/23)/(m.barrier-m.lowered),0,1);
      ctx.set({catalyst:Math.round(v*20)/20});
    }});
  },
};
function rateFigure(m,s,compare) {
  const {temperature:t,concentration:c,catalyst,time} = s;
  const k = rateConstant(m,t,catalyst), baseline = rateConstant(m,t,0), half = 1/(c*k);
  const px = time => 62+316*time/40, py = c => 216-42*c;
  const grid = [0,1,2,3,4].map(v=>line(62,py(v),378,py(v),v?'grid':'axis')+axisText(48,py(v)+5,v,'end')).join('')+
    [0,10,20,30,40].map(v=>line(px(v),38,px(v),216,v?'grid':'axis')+axisText(px(v),240,v,'middle')).join('');
  const curve = rate => samples(100,p=>[px(p*40),py(concentrationAt(c,rate,p*40))]);
  const here = concentrationAt(c,k,time), before = concentrationAt(c,baseline,time);
  const mark = half<=40 ? line(px(half),py(c/2),px(half),216,'probe')+circle(px(half),py(c/2),4.5,'point')+
    text(px(half)+(half>30?-8:8),py(c/2)-10,'½ start','note',half>30?'text-anchor="end"':'') : '';
  const selected = line(px(time),38,px(time),216,'measure-line')+circle(px(time),py(here),5.5,'measure-dot')+
    (compare && catalyst ? circle(px(time),py(before),4.5,'point-second') : '');
  const other = compare ? path(curve(baseline),'reference') : '';
  const chart = plot(grid+path([...curve(k),[378,216],[62,216]],'rate-fill',true)+other+part('curve',path(curve(k),'curve')+mark+selected)+
    text(62,26,'Reactant left (relative C)','gx-direct')+text(377,260,'Time (s)','tick','text-anchor="end"'),269)+
    `<div class="rx-time"><span>At <strong>${time} s</strong></span><span>Selected <strong>${fmt(here,3)} C</strong></span>${compare?`<span>No catalyst <strong>${fmt(before,3)} C</strong></span>`:''}</div>`;
  const status = `Half-life ≈ ${fmt(half,1)} s${half>40?' (off chart)':''} · rate constant ${fmt(k,5)}`;
  const alt = [describe(`${status}. Selected solid curve: C(t) = C₀ / (1 + C₀kt), with C₀ = ${c}, k = ${fmt(k,8)}, relative T ${t}, catalyst fraction ${catalyst}. At ${time} s: ${fmt(here,5)} C remaining.${compare?` Dashed baseline with no catalyst: ${fmt(before,5)} C remaining at this time.`:''}`),
    values(['Time (s)','Selected',...(compare?['No catalyst']:[])],[0,5,10,15,20,25,30,35,40].map(v=>[v,fmt(concentrationAt(c,k,v),5),...(compare?[fmt(concentrationAt(c,baseline,v),5)]:[])]))];
  return [chart,status,alt];
}
function rateStage(compare) {
  const base = {hue:compare?'red':'blue',family:compare?'Probe':'Quantity',glyph:compare?'▲':'■'};
  return {...base,model:['kinetics'],params:['temperature','concentration','catalyst','time'],targets:['curve'],
    render({kinetics:m},s) {
      const [chart,status,alt] = rateFigure(m,s,compare);
      return panel(`<div class="gx-controls-grid">${compare?'':temp(s)+density(s)}${catalystInput(s)}${slider('time','Read at time',0,40,1,s.time,'s')}</div>`,chart,status,alt,
        `<div class="gx-keys">${link('curve','━ Selected curve')}${compare?'<span>– – No catalyst</span>':'<span>Vertical guide: reading time</span>'}</div>`);
    },mount(root,{kinetics:m},ctx) {
      const keys = ['temperature','concentration','catalyst','time'];
      return wire(root,ctx,()=>{
        const [chart,status,alt] = rateFigure(m,ctx.state,compare);
        keys.forEach(k=>sync(root,k,ctx.state[k]));update(root,'chart',chart);readout(root,'status',status);update(root,'alt',alt);
      },{input:Object.fromEntries(keys.map(k=>[k,set(ctx,k)]))});
    },
  };
}
export const curveStage = rateStage(false);
export const compareStage = rateStage(true);
