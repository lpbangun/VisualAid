import { fixed, fmt, particleBox, successChance, tickBox } from './models.mjs';
import { button, chips, circle, describe, f, line, link, panel, part, path, plot, readout, slider, sync, text, update, values, wire } from './ui.mjs';

export const temp = s => slider('temperature','Temperature',1,5,1,s.temperature,'T rel.');
export const density = s => slider('concentration','Concentration',1,4,1,s.concentration,'C₀ rel.');
export const catalystInput = s => slider('catalyst','Catalyst',0,1,.05,s.catalyst,'fraction');
export const chanceLabel = v => `${fixed(v * 100,1)}%`;
const bins = [20,40,60,80,100,120];
const binValues = particles => bins.slice(0,-1).map((lo,i) => particles.filter(p => {
  const speed = Math.hypot(p.vx,p.vy); return p.alive && speed>=lo && speed<bins[i+1];
}).length);
const tx = v => 12+.69*v, ty = v => 42+.82*v;
const units = 'speed (box units/s)';
const groups = box => Object.fromEntries(['A','B','P'].map(v => [v,box.particles.filter(p => p.alive && p.species===v).length]));
function marker(p,i) {
  return `<g data-particle="${i}" data-species="${p.species}" transform="translate(${f(tx(p.x))} ${f(ty(p.y))})">`+
    `<line class="rx-trail" x1="${f(-p.vx*.16)}" y1="${f(-p.vy*.16)}" x2="0" y2="0"/>`+
    circle(0,0,4.8,'rx-a')+path([[-4.5,-4.5],[4.5,-4.5],[4.5,4.5],[-4.5,4.5]],'rx-b',true)+
    path([[0,-6],[5.2,3.6],[-5.2,3.6]],'rx-p',true)+'</g>';
}
function histogram(box) {
  const counts = binValues(box.particles);
  return counts.map((n,i) => {
    const y = 190-n*5;
    return `<rect data-bin="${i}" class="rx-bin" x="${299+i*19}" y="${y}" width="15" height="${n*5}"/>`;
  }).join('');
}
function diagram(box, mode) {
  const [x1,y1,x2,y2] = [tx(0),ty(0),tx(380),ty(190)];
  const grid = [0,5,10,15,20].map(n => line(297,190-n*5,396,190-n*5,n?'grid':'axis')+text(410,194-n*5,n,'rx-tick','text-anchor="end"')).join('');
  return plot(text(12,25,mode==='trial'?'Reaction trial':'Fixed-volume box','gx-direct')+text(297,25,'Speeds','gx-direct')+
    text(297,58,'Particles / bin','gx-sub')+
    `<rect x="${x1}" y="${y1}" width="${f(x2-x1)}" height="${f(y2-y1)}" rx="7" class="box-wall"/>`+
    `<svg x="${x1}" y="${y1}" width="${f(x2-x1)}" height="${f(y2-y1)}" viewBox="${x1} ${y1} ${f(x2-x1)} ${f(y2-y1)}" overflow="hidden">`+
    part('particles',box.particles.map(marker).join(''))+
    `<g data-flash hidden><circle cx="0" cy="0" r="11" class="rx-flash"/><path d="M-14 0H14M0 -14V14" class="rx-flash"/></g></svg>`+
    grid+histogram(box)+text(297,214,'20','rx-tick')+text(345,214,'70','rx-tick','text-anchor="middle"')+text(396,214,'120','rx-tick','text-anchor="end"')+
    text(297,236,'Speed (box u/s)','gx-sub'),245);
}
const stats = (box,m,s) => {
  const rate = box.ticks ? fixed(60*box.hits/box.ticks,1) : '—';
  const seen = box.mixed ? chanceLabel(box.products/box.mixed) : '—';
  return [box.hits,`${rate}${box.ticks?' /s':''}`,box.products,`${chanceLabel(successChance(m,s.temperature,s.catalyst))}`,seen];
};
const metrics = ['Encounters','Encounter rate','Products made','Chance per A+B','Observed success'];
const summary = (box,mode) => mode==='motion' ? `${box.particles.filter(p => p.alive).length} particles · ${fixed(box.ticks/60,1)} s simulated` :
  `${box.hits} new contacts · ${box.mixed} A+B encounters · ${fixed(box.ticks/60,1)} s simulated`;
function statsMarkup(box,m,s,mode) {
  const all = stats(box,m,s);
  const keys = mode==='trial' ? [2,3,4] : [0,1,2,3];
  return `<div class="rx-meter">${keys.map(i => `<span ${i>=2?'data-link="products"':''}><strong data-rx-value="${i}">${all[i]}</strong><small>${metrics[i]}</small></span>`).join('')}</div>`;
}
const legend = box => {
  const count = groups(box);
  return `<div class="rx-legend"><span>● A <b data-species-count="A">${count.A}</b></span><span>■ B <b data-species-count="B">${count.B}</b></span><span>▲ Product <b data-species-count="P">${count.P}</b></span></div>`;
};
function boxAlt(box,m,s,mode) {
  const count = groups(box), stat = stats(box,m,s);
  return [describe(`${summary(box,mode)}. In the box: ${count.A} reactants A (circles), ${count.B} B (squares), ${count.P} products (triangles), including one starter product. Trail length follows speed. ${metrics.map((v,i) => `${v}: ${stat[i]}`).join('; ')}. A success replaces the pair with one triangle.`),
    values([units,'Particles'],binValues(box.particles).map((n,i) => [`${bins[i]}–${bins[i+1]}`,n])),
    values(['Particle','Kind','x','y','Speed'],box.particles.flatMap((p,i) => p.alive ? [[i+1,p.species,fmt(p.x),fmt(p.y),fmt(Math.hypot(p.vx,p.vy))]] : []))];
}
function makeStage(mode) {
  const hue = {motion:'orange',contacts:'green',trial:'red'}[mode], family = {motion:'Scene and model',contacts:'Process and time',trial:'Probe'}[mode];
  return {hue,family,glyph:{motion:'⬡',contacts:'›',trial:'▲'}[mode],model:['kinetics'],params:['temperature','concentration','catalyst'],targets:['particles','products'],
    render({kinetics:m},s) {
      const box = particleBox(m,s.concentration,s.temperature);
      return panel(`<div class="gx-controls-grid">${temp(s)}${density(s)}${mode==='trial'?catalystInput(s):''}</div>`+
        chips('Particle motion',button('Advance 1 s','advance')+button('Play','play','aria-pressed="false"')+button('Reset','reset')),
        diagram(box,mode)+legend(box)+statsMarkup(box,m,s,mode),summary(box,mode),boxAlt(box,m,s,mode),
        `<div class="gx-keys">${link('particles',mode==='contacts'?'All particle encounters':'Particles in the box')}${link('products','Products made')}<span>Trails show velocity</span></div>`);
    },
    mount(root,{kinetics:m},ctx) {
      let box, settings, playing = false, frame = 0, last = 0, remainder = 0;
      let dots, histogramBars, flash, counts, readings;
      const find = q => root.querySelector(q), all = q => [...root.querySelectorAll(q)];
      const media = matchMedia('(prefers-reduced-motion: reduce)'), play = find('[data-action=play]'), detail = find('details');
      const stop = () => { playing = false; cancelAnimationFrame(frame); last = 0; remainder = 0;play.textContent='Play';play.setAttribute('aria-pressed','false'); };
      const refresh = (exact = false) => {
        const s = ctx.state;
        dots.forEach((el,i) => {
          const p = box.particles[i];
          el.toggleAttribute('hidden',!p.alive);
          if (!p.alive) return;
          el.dataset.species = p.species;
          el.setAttribute('transform',`translate(${f(tx(p.x))} ${f(ty(p.y))})`);
          el.firstElementChild.setAttribute('x1',f(-p.vx*.16)); el.firstElementChild.setAttribute('y1',f(-p.vy*.16));
        });
        const spark = box.flash;
        flash.toggleAttribute('hidden',!spark || (!exact && box.ticks-spark.tick>18));
        if (spark) flash.setAttribute('transform',`translate(${f(tx(spark.x))} ${f(ty(spark.y))})`);
        if (exact || box.ticks%6===0) {
          binValues(box.particles).forEach((n,i) => {histogramBars[i].setAttribute('y',190-n*5);histogramBars[i].setAttribute('height',n*5);});
          const total = groups(box), stat = stats(box,m,s);
          const paint = (n,v) => {if (n.textContent!==String(v)) n.textContent=v;};
          counts.forEach(el=>paint(el,total[el.dataset.speciesCount]));
          readings.forEach(el=>paint(el,stat[+el.dataset.rxValue]));
          readout(root,'status',summary(box,mode));
          if (exact || detail.open) update(root,'alt',boxAlt(box,m,s,mode));
        }
      };
      function reset() {
        stop(); const s = ctx.state;
        box = particleBox(m,s.concentration,s.temperature);
        update(root,'chart',diagram(box,mode)+legend(box)+statsMarkup(box,m,s,mode));
        dots=all('[data-particle]'); histogramBars=all('[data-bin]'); flash=find('[data-flash]'); counts=all('[data-species-count]'); readings=all('[data-rx-value]');
        refresh(true);ctx.highlight();
      }
      const reduced = () => {stop();play.hidden=ctx.reducedMotion||media.matches;if (box) refresh(true);};
      const tick = () => tickBox(box,successChance(m,ctx.state.temperature,ctx.state.catalyst));
      function loop(time) {
        if (!playing) return;
        if (last) remainder += Math.min(60,time-last);
        last=time;
        let n=0;
        while (remainder>=1000/60 && n<4) {tick();remainder-=1000/60;n++;}
        if (n) refresh(); frame=requestAnimationFrame(loop);
      }
      const set = key => v => ctx.set({[key]:+v});
      const cleanup = wire(root,ctx,()=>{
        const s = ctx.state, key = `${s.temperature}:${s.concentration}`;
        if (key!==settings) {settings=key;reset();} else refresh(true);
        for (const k of ['temperature','concentration','catalyst']) sync(root,k,s[k]);
      },{input:{temperature:set('temperature'),concentration:set('concentration'),catalyst:set('catalyst')},actions:{
        advance:()=>{stop();box.flash=null;for (let i=0;i<60;i++) tick();refresh(true);},reset,
        play:()=>{if (ctx.reducedMotion||media.matches) return;if (playing) {stop();refresh(true);return;}
          playing=true;play.textContent='Pause';play.setAttribute('aria-pressed','true');frame=requestAnimationFrame(loop);},
      }});
      reduced();media.addEventListener('change',reduced);
      const accessible = () => {if (detail.open) {stop();refresh(true);}};detail.addEventListener('toggle',accessible);
      const visibility = new IntersectionObserver(([entry])=>{if (!entry.isIntersecting&&playing) {stop();refresh(true);}});visibility.observe(root);
      return ()=>{stop();cleanup();visibility.disconnect();media.removeEventListener('change',reduced);detail.removeEventListener('toggle',accessible);};
    },
  };
}
export const particlesStage = makeStage('motion');
export const collisionStage = makeStage('contacts');
export const trialStage = makeStage('trial');
