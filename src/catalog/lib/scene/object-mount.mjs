// This entry point travels verbatim in the standalone atlas. Keep the mesh,
// camera and paint helpers inside it, with no imports or dynamically loaded code.
export function mount(root, spec, runtime) {
  const TAU = Math.PI * 2;
  const add = (a,b) => a.map((x,i) => x+b[i]);
  const sub = (a,b) => a.map((x,i) => x-b[i]);
  const mul = (a,s) => a.map(x => x*s);
  const mix = (a,b,t) => add(a,mul(sub(b,a),t));
  const dot = (a,b) => a.reduce((d,x,i) => d+x*b[i],0);
  const cross = ([x,y,z],[a,b,c]) => [y*c-z*b,z*a-x*c,x*b-y*a];
  const norm = v => Math.hypot(...v);
  const unit = v => mul(v,1/(norm(v)||1));
  const clamp = (t,a,b) => Math.max(a,Math.min(b,t));
  const spin = ([x,y,z], a) => [x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a),z];
  const pitch = ([x,y,z], a) => [x,y*Math.cos(a)-z*Math.sin(a),y*Math.sin(a)+z*Math.cos(a)];
  const matrixPoint = (p, q) => add(p.at,spin(pitch(q,(p.tilt||0)*TAU/360),(p.turn||0)*TAU/360));
  const rgb = hex => [1,3,5].map(i => parseInt(hex.slice(i,i+2),16)/255);
  const cycle = ['blue','green','violet','amber','magenta','orange','teal','red'];
  const ink = 'ink-3', edge = 'ink-2', shadow = 'ink', white = 'paper', silver = 'grid';
  const names = spec.solids.map((p,i) => p.material ?? cycle[i%cycle.length]);
  const material = (name,step='mark') => name === 'neutral' ? (step === 'mark' ? 'muted' : step === 'tint' ? silver : edge) : `${name}-${step}`;
  const leaf = spec.solids.some(p=>p.shape==='palisade');
  const defaults = { yaw: spec.assembly ? -.95 : -.99, elevation: spec.assembly ? .30 : leaf ? .29 : .56 };
  const worldScale = Math.max(.001,...spec.solids.flatMap(p => p.size ?? [p.height || 0, (p.radius || 0)*2]),
    ...[0,1,2].map(k => Math.max(...spec.solids.map(p => p.at[k]))-Math.min(...spec.solids.map(p => p.at[k]))),
    ...spec.solids.flatMap(p => (p.path ?? p.outline ?? []).map(v => norm(v))),
    ...spec.links.flatMap(l => l.route ? [norm(sub(l.route[0],l.route.at(-1)))] : []));

  // Each vertex carries an object-local position, a normal, a material slot,
  // baked crease occlusion and, only for tubes, arc length and circumference.
  function build(detail) {
    const resolution = detail ? 48 : 28;
    function bucket(p, color, moving = '', route = false) {
      const triangles = [];
      const node = { p, color, moving, route, triangles };
      const v = (x,n,ao=1,u=0,w=0) => ({x,n,ao,u,w});
      const tri = (a,b,c,paint) => {
        if (norm(cross(sub(b.x,a.x),sub(c.x,a.x))) > 1e-12) triangles.push({ v:[a,b,c], paint });
      };
      const quad = (a,b,c,d,paint) => { tri(a,b,c,paint); tri(a,c,d,paint); };
      const face = (a,b,c,d,paint,ao) => {
        const n = unit(cross(sub(b,a),sub(c,a)));
        quad(v(a,n,ao),v(b,n,ao),v(c,n,ao),v(d,n,ao),paint);
      };
      // Bevel ring around a rectangle. A true chamfer adds highlight strips at
      // the edges instead of relying on flat rectangles with painted borders.
      function box([x,y,z],[w,d,h],paint=color,bevel=.08) {
        const f = Math.min(w,d,h)*bevel;
        const ring = (k,l,j) => [[-k+f,-l],[k-f,-l],[k,-l+f],[k,l-f],[k-f,l],[-k+f,l],[-k,l-f],[-k,-l+f]].map(([a,b])=>[x+a,y+b,z+j]);
        const layers = [ring(w/2-f*.65,d/2-f*.65,-h/2),ring(w/2,d/2,-h/2+f),ring(w/2,d/2,h/2-f),ring(w/2-f*.65,d/2-f*.65,h/2)];
        layers.slice(1).forEach((upper,k) => {
          const lower = layers[k];
          lower.forEach((a,i) => { const j=(i+1)%lower.length; face(a,lower[j],upper[j],upper[i],paint,k===0?.86:1); });
        });
        for (const [k,sign] of [[0,-1],[3,1]]) {
          const center = v([x,y,z+sign*h/2],[0,0,sign]);
          layers[k].forEach((a,i,ring) => { const b=ring[(i+1)%ring.length]; tri(center,v(sign>0?a:b,center.n),v(sign>0?b:a,center.n),paint); });
        }
      }
      // Revolve a closed section in (radius, height) along Z. Keeping the
      // profile edges hard gives real ring lips, grooves and inset interiors.
      function lathe(profile, [x,y,z]=[0,0,0], [sx,sy,sz]=[1,1,1], paint=color, axis=0, steps=resolution, teeth=0, smooth=false) {
        const swivel = a => axis ? pitch(a,axis) : a;
        const slopes = profile.slice(1).map(([r,h],i) => unit([h-profile[i][1], profile[i][0]-r]));
        profile.slice(1).forEach(([r,z2],k) => {
          const [r0,z0] = profile[k], current=slopes[k];
          const n0 = smooth && slopes[k-1] ? unit(add(current,slopes[k-1])) : current;
          const n1 = smooth && slopes[k+1] ? unit(add(current,slopes[k+1])) : current;
          if (!norm(current)) return;
          const ao = r < .001 || r0 < .001 ? .97 : (r < r0 && z2 < z0 || current[0]<0 ? .73 : 1);
          const ring = (i,radius,h,normal) => {
            const a = TAU * i/steps, c=Math.cos(a), s=Math.sin(a);
            const tooth = teeth && radius > .34 ? ([.84,1,1,.84][i%4]) : 1;
            return v(add([x,y,z],mulAxes(swivel([radius*c*tooth,radius*s*tooth,h]),[sx,sy,sz])),
              unit(swivel([c*normal[0],s*normal[0],normal[1]]).map((a,i)=>a/[sx,sy,sz][i])),ao);
          };
          for (let i=0;i<steps;i++) quad(ring(i,r0,z0,n0),ring(i+1,r0,z0,n0),ring(i+1,r,z2,n1),ring(i,r,z2,n1),paint);
        });
      }
      function cylinder(at, size, paint=color, axis=0, steps=resolution) {
        lathe([[0,-.5],[.45,-.5],[.5,-.43],[.5,.43],[.45,.5],[0,.5]],at,size,paint,axis,steps);
      }
      const sphere = (at,size,paint=color) => {
        const ring = Array.from({length:detail?19:11},(_,i)=>i);
        const n = ring.length-1;
        lathe(ring.map(i => [.5*Math.sin(Math.PI*i/n),-.5*Math.cos(Math.PI*i/n)]),at,size,paint,0,detail?32:16,0,true);
      };
      function extrude(outline, caps, z, paint=color) {
        const b = outline.map(([x,y])=>[x,y,-z/2]), t=outline.map(([x,y])=>[x,y,z/2]);
        outline.forEach((_,i) => { const j=(i+1)%outline.length; face(b[i],b[j],t[j],t[i],paint); });
        for (const [a,j,c] of caps) {
          tri(...[a,j,c].map(i=>v(t[i],[0,0,1])),paint);
          tri(...[c,j,a].map(i=>v(b[i],[0,0,-1])),paint);
        }
      }
      function tube(points,r,paint=color,rounded=true) {
        const curve = rounded ? elbows(points,r,detail?8:5) : points;
        let along = 0, previous, basis;
        const steps = detail ? 24 : 12;
        curve.forEach((p,i) => {
          if (i) along += norm(sub(p,curve[i-1]));
          const tangent = unit(sub(curve[Math.min(i+1,curve.length-1)],curve[Math.max(i-1,0)]));
          if (!basis) basis = Math.abs(tangent[2])>.85 ? [0,1,0] : [0,0,1];
          const a = unit(sub(basis,mul(tangent,dot(basis,tangent))));
          const b = cross(tangent,a); basis = a;
          const ring = Array.from({length:steps+1},(_,j) => {
            const theta = TAU*j/steps, n=add(mul(a,Math.cos(theta)),mul(b,Math.sin(theta)));
            return v(add(p,mul(n,r)),n,.96,along/worldScale*12,j/steps);
          });
          if (previous) for (let j=0;j<steps;j++) quad(previous[j],previous[j+1],ring[j+1],ring[j],paint);
          previous = ring;
        });
      }
      return { node, box, lathe, cylinder, sphere, extrude, tube };
    }
    const mulAxes = (p,s) => p.map((x,i)=>x*s[i]);
    const ring = [[.35,-.5],[.47,-.5],[.5,-.36],[.5,.36],[.46,.5],[.35,.5],[.325,.30],[.325,-.30],[.35,-.5]];
    const cup = [[0,-.5],[.38,-.5],[.46,-.32],[.47,.35],[.5,.37],[.5,.46],[.46,.5],[.39,.5],[.37,.38],[.33,-.22],[0,-.22]];
    const spool = [[0,-.50],[.46,-.5],[.50,-.40],[.50,-.29],[.28,-.26],[.27,.26],[.50,.29],[.50,.40],[.46,.5],[0,.5]];
    const flange = [[0,-.50],[.46,-.5],[.50,-.33],[.50,.18],[.46,.26],[.27,.26],[.26,.48],[0,.48]];
    const body = (p,i) => {
      const base = material(names[i]), light=material(names[i],'tint'), dark=material(names[i],'ink');
      const part = bucket(p,base,'',p.shape==='pipe-run'||p.shape==='wire');
      const {box,lathe,cylinder,extrude,sphere,tube} = part;
      const [w,d,h] = p.size ?? [1,1,1];
      const nodes = [part.node];
      const mover = (style, at=[0,0,0]) => {
        const b=bucket(p,base,style); b.node.pivot=at; nodes.push(b.node); return b;
      };
      const screws = (at,sz,ms=16) => { for (const [x,y,z] of at) cylinder([x,y,z],[sz,sz,sz*.25],edge,0,ms); };
      const pads = (z,xy=.38) => [[-xy*w,-xy*d,z],[xy*w,-xy*d,z],[xy*w,xy*d,z],[-xy*w,xy*d,z]];
      switch(p.shape) {
        case 'box': case 'bevelled-block':
          box([0,0,0],[w,d,h],base,p.shape==='box'?.055:.19); break;
        case 'cylinder': cylinder([0,0,0],[2*p.radius,2*p.radius,p.height]); break;
        case 'extrusion': extrude(p.ring.map(j=>p.outline[j]),p.caps.map(t=>t.map(j=>p.ring.indexOf(j))),p.height); break;
        case 'tank':
          lathe([[0,-.46],[.39,-.46],[.46,-.34],[.48,-.24],[.48,.22],[.43,.34],[.31,.40],[0,.40]],[0,0,0],[w,d,h]);
          for (const z of [-.27,.28]) lathe(ring,[0,0,z*h],[w*1.02,d*1.02,h*.063],dark,0);
          cylinder([0,0,h*.42],[w*.31,d*.31,h*.18],edge);
          cylinder([0,0,h*.50],[w*.23,d*.23,h*.055],silver,0,24);
          box([0,-d*.482,0],[.17*w,.10*d,.56*h],dark,.17);
          box([0,-d*.537,.015*h],[.075*w,.06*d,.43*h],light,.16);
          for(let j=-2;j<=2;j++) box([.095*w,-d*.515,j*h*.078],[.042*w,.044*d,.020*h],silver);
          for (const x of [-.28,.28]) box([x*w,0,-h*.46],[w*.22,.91*d,h*.13],edge); break;
        case 'pump':
          box([0,0,-h*.43],[w*.91,d,h*.16],edge);
          cylinder([0,.08*d,.01*h],[w*.90,d*.65,h*.84],base,Math.PI/2);
          cylinder([0,-.29*d,.01*h],[w*.79,d*.15,h*.69],dark,Math.PI/2);
          for(let j=0;j<6;j++) {const a=TAU*j/6;cylinder([w*.32*Math.cos(a),-.38*d,h*.30*Math.sin(a)],[w*.08,d*.07,h*.07],silver,Math.PI/2,12);}
          cylinder([0,-d*.43,0],[w*.36,d*.16,h*.34],ink,Math.PI/2);
          {
            const fan=mover('fan',[0,-d*.47,0]);
            fan.cylinder([0,-d*.47,0],[w*.27,d*.09,h*.27],light,Math.PI/2,20);
            fan.box([0,-d*.52,0],[w*.19,d*.06,h*.045],dark);
          }
          for (const x of [-.47,.47]) {
            // Y-axis lathe rotated ninety degrees around the world Z by an
            // equivalent tube and ring of scalloped mounting studs.
            tube([[x*w-w*.12,.05*d,0],[x*w+w*.12,.05*d,0]],d*.19,dark,false);
          } break;
        case 'valve':
          box([0,0,-h*.23],[w*.78,d*.69,h*.48],base,.18);
          cylinder([0,0,h*.08],[w*.46,d*.46,h*.27],dark);
          cylinder([0,0,h*.22],[w*.18,d*.18,h*.21],silver);
          {
            const wheel=mover('valve');
            wheel.lathe(ring,[0,0,h*.34],[w,d,h*.18],base);
            wheel.box([0,0,h*.34],[w*.77,d*.095,h*.12],base);
            wheel.box([0,0,h*.34],[w*.095,d*.77,h*.12],base);
            wheel.cylinder([0,0,h*.36],[w*.20,d*.20,h*.15],edge,0,16);
          } break;
        case 'piston':
          box([0,0,-h*.45],[w,d,h*.10],edge);
          cylinder([0,0,-h*.10],[w*.76,d*.76,h*.65],base);
          for (const z of [-.38,.20]) {
            cylinder([0,0,h*z],[w*.96,d*.96,h*.115],dark);
            screws(pads(h*(z+.057),.31),Math.min(w,d)*.081);
          }
          lathe(ring,[0,0,h*.26],[w*.57,d*.57,h*.10],ink);
          {
            const rod=mover('piston');
            rod.cylinder([0,0,h*.34],[w*.34,d*.34,h*.47],silver);
            rod.cylinder([0,0,h*.56],[w*.57,d*.57,h*.09],edge);
          } break;
        case 'motor':
          box([0,0,-.42*h],[w,d,h*.15],edge);
          cylinder([0,0,0],[w*.79,d*.76,h*.80],base,Math.PI/2);
          for(let j=0;j<9;j++) {
            const a=TAU*j/9;
            box([w*.389*Math.cos(a),0,h*.385*Math.sin(a)],[w*.080,d*.58,h*.075],dark);
          }
          cylinder([0,-d*.37,0],[w*.75,d*.16,h*.75],edge,Math.PI/2);
          const rotor=mover('fan',[0,-d*.40,0]);
          rotor.cylinder([0,-d*.52,0],[w*.36,d*.35,h*.36],silver,Math.PI/2);
          rotor.box([0,-d*.66,0],[w*.27,d*.045,h*.066],dark);
          box([0,0,h*.448],[w*.46,d*.45,h*.15],base); break;
        case 'gear': {
          const rotor=mover('spin');
          rotor.lathe(ring,[0,0,0],[w,d,h*.82],base,0,64,16);
          rotor.lathe(ring,[0,0,0],[w*.73,d*.73,h],dark);
          rotor.box([w*.24,0,h*.18],[w*.24,d*.085,h*.23],light); break;
        }
        case 'shaft': {
          const axle=mover('spin');
          axle.lathe([[0,-.5],[.32,-.5],[.34,-.38],[.50,-.36],[.5,-.21],[.40,-.19],[.40,.30],[.32,.33],[.32,.5],[0,.5]],[0,0,0],[w,d,h]);
          axle.box([w*.376,0,h*.1],[w*.061,d*.15,h*.41],dark); break;
        }
        case 'coil': {
          cylinder([0,0,0],[w*.54,d*.54,h],edge);
          const points = Array.from({length:193},(_,i)=>{const a=i*TAU/32;return [w*.42*Math.cos(a),d*.42*Math.sin(a),h*(i/192-.5)*.88];});
          tube(points,Math.min(w,d,h)*.058,base,false); break;
        }
        case 'board':
          box([0,0,0],[w,d,h*.66],base);
          screws(pads(h*.34,.435),Math.min(w,d)*.035,12);
          if(p.material!=='neutral') {
            for(let j=-2;j<=2;j++) {
              box([w*.1,j*d*.11,h*.35],[w*.65,d*.014,h*.04],light);
              box([w*.39,j*d*.11,h*.37],[w*.055,d*.032,h*.054],silver);
            }
          } else {
            for(const y of [-.22,.22]) box([0,y*d,h*.37],[w*.86,d*.095,h*.16],silver);
          } break;
        case 'chip':
          box([0,0,0],[w*.79,d*.76,h*.77],base);
          box([0,0,h*.409],[w*.34,d*.34,h*.083],dark);
          for(let j=-3;j<=3;j++) for(const x of [-.45,.45]) box([x*w,j*d*.102,-h*.10],[w*.155,d*.055,h*.21],silver); break;
        case 'battery':
          cylinder([0,0,-h*.04],[w,d,h*.89],base);
          for(const z of [-.46,.39]) cylinder([0,0,h*z],[w*1.005,d*1.005,h*.075],edge);
          cylinder([0,0,h*.465],[w*.39,d*.39,h*.13],silver); break;
        case 'lens':
          lathe([[0,-.49],[.15,-.476],[.29,-.41],[.42,-.265],[.479,-.12],[.485,0],[.479,.12],[.42,.265],[.29,.41],[.15,.476],[0,.49]],
            [0,0,0],[w,d,h],light,0,resolution,0,true);
          lathe([[.468,-.14],[.488,-.14],[.50,-.085],[.50,.085],[.488,.14],[.468,.14],[.468,-.14]],[0,0,0],[w,d,h],base); break;
        case 'cell':
          sphere([0,0,0],[w,d,h],base);
          sphere([w*.2,-d*.29,h*.25],[w*.31,d*.31,h*.31],dark); break;
        case 'membrane':
          box([0,0,-h*.18],[w,d,h*.50],base,.18);
          for(let y=-2;y<=2;y++) for(let x=-3;x<=3;x++) sphere([w*x*.134,d*y*.168,h*.04],[w*.166,d*.228,h*.90],light); break;
        case 'leaf-tissue': case 'palisade':
          // Open spaces between cells are intentional, not translucent solid.
          // A sparse cut face shows the cell bodies along both exposed sides.
          for(let y=0;y<4;y++) for(let x=0;x<7;x++) {
            const tall=p.shape==='palisade' || h < .32, pad=(x+2*y)%3;
            const xx=w*((x-3)*.138+(y%2)*.009), yy=d*(y-1.5)*.236;
            if (!tall && pad===1 && x>0 && x<6) continue;
            const zz = tall ? 0 : h*(pad-1)*.10;
            const s=[w*(tall?.154:.176),d*(tall?.27:.28),h*(tall?.93:.79)];
            if(tall) box([xx,yy,zz],s,base,.28);
            else sphere([xx,yy,zz],s,pad===2?dark:base);
          } break;
        case 'sphere': sphere([0,0,0],[w,d,h]); break;
        case 'cone': lathe([[0,-.5],[.47,-.5],[.50,-.43],[.023,.49],[0,.5]],[0,0,0],[w,d,h]); break;
        case 'lathe': {
          const section = ({
            ring:[[.35,-.5],[.46,-.5],[.5,-.39],[.464,-.32],[.5,-.20],[.464,-.09],[.5,.035],[.5,.36],[.46,.5],[.35,.5],[.325,.30],[.325,-.30],[.35,-.5]],
            'drain-pot':[[.14,-.5],[.30,-.5],[.33,-.43],[.43,.26],[.5,.29],[.5,.42],[.464,.50],[.414,.50],[.402,.30],[.27,-.39],[.14,-.39],[.14,-.5]],
            saucer:[[0,-.50],[.37,-.5],[.46,-.33],[.50,.35],[.48,.50],[.43,.42],[.39,-.17],[0,-.17]],
            screen:ring,cup,spool,flange,
          })[p.profile];
          lathe(section,[0,0,0],[w,d,h]);
          if(p.profile==='screen') for(let k=-2;k<=2;k++) {
            const m=Math.sqrt(.34**2-(k*.11)**2)*2;
            box([k*.11*w,0,0],[w*.042,m*d,h*.39],base);
            box([0,k*.11*d,0],[m*w,d*.042,h*.39],base);
          }
          break;
        }
        case 'extrude': {
          const ring = ({chamfer:[[-.33,-.5],[.33,-.5],[.5,-.33],[.5,.33],[.33,.5],[-.33,.5],[-.5,.33],[-.5,-.33]],
            bracket:[[-.5,-.5],[.5,-.5],[.5,-.15],[-.15,-.15],[-.15,.5],[-.5,.5]],
            hex:[[-.25,-.5],[.25,-.5],[.5,0],[.25,.5],[-.25,.5],[-.5,0]],plate:[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]]})[p.profile];
          const cap = p.profile==='bracket' ? [[0,1,3],[1,2,3],[0,3,5],[3,4,5]] : ring.slice(2).map((_,i)=>[0,i+1,i+2]);
          extrude(ring.map(([x,y])=>[x*w,y*d]),cap,h); break;
        }
        case 'breaker':
          box([0,0,-h*.05],[w,d,h*.91],base,.12);
          for (const y of [-.32,.32]) {
            box([0,y*d,h*.412],[w*.66,d*.255,h*.12],light);
            cylinder([0,y*d,h*.48],[w*.215,w*.215,h*.087],ink,0,20);
            box([0,y*d,h*.526],[w*.124,w*.04,h*.02],silver);
          }
          box([0,0,h*.437],[w*.66,d*.37,h*.145],edge);
          mover('switch',[0,0,.51*h]).box([0,0,h*.543],[w*.38,d*.29,h*.19],silver,.16); break;
        case 'terminal':
          box([0,0,-h*.08],[w,d,h*.78],base);
          cylinder([0,0,h*.31],[w*.51,d*.51,h*.27],dark);
          box([0,0,h*.452],[w*.36,d*.075,h*.037],silver); break;
        case 'socket':
          box([0,0,0],[w,d,h*.74],base,.14);
          cylinder([0,0,h*.372],[w*.68,d*.68,h*.19],light);
          for(const x of [-.12,.12]) box([w*x,0,h*.477],[w*.085,d*.235,h*.05],edge);
          cylinder([0,d*.20,h*.477],[w*.10,d*.10,h*.05],edge,0,20); break;
        case 'pipe-run': case 'wire': tube(p.path,p.radius); break;
      }
      return nodes;
    };
    const groups = spec.solids.map(body);
    const routes = spec.links.map((l,i) => {
      if (!l.route) return null;
      const color = material(l.material ?? (l.conduit === 'wire' ? ['blue','amber','teal','violet'][i%4] : ['teal','orange','orange','blue','violet','blue','blue'][i%7]));
      const node = bucket({at:[0,0,0]},color,'',l.kind==='flow');
      node.tube(l.route,l.radius);
      return node.node;
    });
    return {groups,routes};
  }
  function elbows(points,r,n) {
    const result=[points[0]];
    for(let i=1;i<points.length-1;i++) {
      const a=points[i-1], b=points[i], c=points[i+1];
      const u=unit(sub(a,b)), v=unit(sub(c,b)), half=Math.acos(clamp(dot(u,v),-1,1))/2;
      if (half>1.565) { result.push(b); continue; }
      // Circular fillet tangent to the adjoining straight segments. Limit the
      // setback on both segments so nearby elbows never consume their join.
      const d=Math.min(norm(sub(a,b))*.44,norm(sub(c,b))*.44,r*3/Math.tan(half));
      const start=add(b,mul(u,d)), end=add(b,mul(v,d));
      const center=add(b,mul(unit(add(u,v)),d/Math.cos(half)));
      const s=sub(start,center), t=sub(end,center), angle=Math.PI-2*half;
      for(let j=0;j<=n;j++) {
        const f=j/n;
        result.push(add(center,mul(add(mul(s,Math.sin((1-f)*angle)),mul(t,Math.sin(f*angle))),1/Math.sin(angle))));
      }
    }
    return [...result,points.at(-1)];
  }

  const scene = build(Boolean(root));
  const labelScene = root && !spec.assembly ? build(false) : scene;
  const bounds = triangles => {
    const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
    for(const p of triangles) for(let k=0;k<3;k++) { min[k]=Math.min(min[k],p[k]); max[k]=Math.max(max[k],p[k]); }
    return {min,max,center:mix(min,max,.5)};
  };
  const samples = node => node.triangles.flatMap(t=>t.v.map(v=>matrixPoint(node.p,v.x)));
  const groups = scene.groups.map(nodes => {
    const pts=nodes.flatMap(samples), box=bounds(pts);
    // A bounded set of true mesh vertices for label-attachment and fit.
    const vertices = pts.filter((_,i) => i%Math.max(1,Math.floor(pts.length/235))===0);
    return {...box,vertices,nodes};
  });
  const routePoints = spec.links.flatMap(l=>l.route ?? []);
  const overall = bounds([...groups.flatMap(g=>[g.min,g.max]),...routePoints]);
  const floor = overall.min[2]-worldScale*.012;
  const seated = spec.assembly && spec.solids.at(-1).profile==='cup';
  const offset = (i,t) => [0,0,spec.assembly ? t*((groups.length-1-i)*clamp(worldScale*1.60/groups.length,.32,.59)+(seated&&i<groups.length-1 ? .76 : 0)) : 0];
  const framePoints = t => [...routePoints,...groups.flatMap((g,i)=>g.vertices.map(p=>add(p,offset(i,t))))];
  function camera(w,h,yaw,elevation,zoom=1,pan=[0,0],t=0) {
    const upZ=[0,0,1], dir=[Math.cos(yaw)*Math.cos(elevation),Math.sin(yaw)*Math.cos(elevation),Math.sin(elevation)];
    const right=unit(cross(upZ,dir)), up=cross(dir,right);
    const points=framePoints(spec.assembly ? 1 : t);
    let loX=Infinity,hiX=-Infinity,loY=Infinity,hiY=-Infinity;
    for(const p of points) { const x=dot(right,p),y=dot(up,p); loX=Math.min(loX,x);hiX=Math.max(hiX,x);loY=Math.min(loY,y);hiY=Math.max(hiY,y); }
    const current=spec.assembly ? framePoints(t).map(p=>[dot(right,p),dot(up,p)]) : null;
    const center=[(hiX+loX)*.5,(hiY+loY)*.5,dot(dir,overall.center)];
    if (current) for (const i of [0,1]) {
      const a=current.map(p=>p[i]); center[i]=(Math.min(...a)+Math.max(...a))*.5;
    }
    const modelW=Math.max(.001,hiX-loX), modelH=Math.max(.001,hiY-loY);
    const margin=leaf ? (w<440 ? 166 : 290) : w<440 ? 48 : 200;
    const vertical=w<440 ? 130 : 118;
    const k=Math.min((w-margin)/modelW,(h-vertical)/modelH)*zoom;
    const shift=[w*.5-(leaf ? margin*(w<440 ? .44 : .36) : 0)+pan[0]-center[0]*k,h*.5+pan[1]+center[1]*k];
    const depth=Math.max(worldScale,norm(sub(overall.max,overall.min)))*12;
    const project = p => [shift[0]+dot(right,p)*k,shift[1]-dot(up,p)*k,dot(dir,p)-center[2]];
    const matrix=new Float32Array([
      2*k/w*right[0],2*k/h*up[0],-dir[0]/depth,0, 2*k/w*right[1],2*k/h*up[1],-dir[1]/depth,0,
      2*k/w*right[2],2*k/h*up[2],-dir[2]/depth,0, 2*shift[0]/w-1,1-2*shift[1]/h,center[2]/depth,1,
    ]);
    return {dir,right,up,project,matrix,k,w,h};
  }

  // Attach to a real mesh vertex near the outward-facing side of the group.
  // Using projected depth breaks ties in favour of the surface facing us.
  function placement(cam,w,h,dims,t,allowOffscreen) {
    const small=w<480;
    const mask=visibilityMap(cam,t);
    const blobs=groups.map((g,i)=>{
      const projected=g.vertices.map(v=>cam.project(add(v,offset(i,t))));
      const p=mask.boundary(i);
      const box=bounds(p.length ? p : projected);
      return {p,box,a:box.center};
    });
    const boxes=[], leaders=[], result=[];
    const exposedRoutes=spec.links.flatMap((l,index)=>l.route ? l.route.slice(1).flatMap((b,j)=>{
      const a=l.route[j], radius=clamp(l.radius*cam.k,2,14), steps=clamp(Math.ceil(norm(sub(b,a))*cam.k/14),2,28);
      return Array.from({length:steps},(_,k)=>cam.project(mix(a,b,(k+.5)/steps))).flatMap(([x,y,z])=>
        mask.visible(-1-index,[x,y,z+l.radius]) ? [[x-radius,y-radius,2*radius,2*radius]] : []);
    }) : []);
    const overlap=(a,b,pad=0)=>Math.max(0,Math.min(a[0]+a[2]+pad,b[0]+b[2])-Math.max(a[0]-pad,b[0]))*Math.max(0,Math.min(a[1]+a[3]+pad,b[1]+b[3])-Math.max(a[1]-pad,b[1]));
    const area = (a,b,c) => (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    const crosses = (a,b,c,d) => area(a,b,c)*area(a,b,d)<0 && area(c,d,a)*area(c,d,b)<0;
    const obscures=(box,a,b)=>{
      const [x,y,w,h]=box, p=[x,y],q=[x+w,y],r=[x+w,y+h],s=[x,y+h];
      return crosses(a,b,p,q)||crosses(a,b,q,r)||crosses(a,b,r,s)||crosses(a,b,s,p);
    };
    const railX=Math.max(...blobs.map(({box})=>box.max[0]))+14;
    const layered=leaf && railX+Math.max(...dims.map(([w])=>w))+6<w;
    const sorted=blobs.map((_,i)=>i).sort((a,b)=>layered ? a-b : dims[b][0]-dims[a][0]);
    for(const i of sorted) {
      const {box,a,p}=blobs[i], [bw,bh]=dims[i];
      if(allowOffscreen && (box.max[0]<1 || box.min[0]>w-1 || box.max[1]<1 || box.min[1]>h-1)) continue;
      const [x,y]=a;
      const ys=[box.min[1]-14-bh,box.max[1]+14, y-bh*.5,y-bh-16,y+16,8,h-bh-8,36,h-bh-36];
      const xs=[x-bw*.5,box.min[0]-15-bw,box.max[0]+15,x-bw-28,x+28,8,w-bw-8,(w-bw)/2];
      // Give dense phone models side slots and two full bands above/below.
      for(let u=8;u+bw<w-8;u+=small?18:32) xs.push(u);
      for(let v=8;v+bh<h-8;v+=small?21:27) ys.push(v);
      let best=Infinity, chosen;
      const candidates = [];
      const railY=h*(small ? .54 : .50)+(i-(blobs.length-1)/2)*30-bh/2;
      for(const y0 of layered ? [railY-2,railY,railY+2] : ys) for(const x0 of layered ? [railX] : xs) {
        const q=[clamp(x0,6,Math.max(6,w-bw-6)),clamp(y0,6,Math.max(6,h-bh-6)),bw,bh];
        if (!mask.clear(q,5) || boxes.some(r=>overlap(q,r,5)) || leaders.some(([c,d])=>obscures(q,c,d)) ||
          (layered && (q[0]<x || boxes.length && q[1]<boxes.at(-1)[1]+bh+4))) continue;
        const center=[q[0]+bw*.5,q[1]+bh*.5];
        const v=[x-center[0],y-center[1]];
        const k=1/Math.max(Math.abs(v[0])/(bw/2),Math.abs(v[1])/(bh/2));
        const b=[center[0]+k*v[0],center[1]+k*v[1]];
        const gap=Math.hypot(x-b[0],y-b[1]);
        const score=gap*1.4 + Math.hypot(x-center[0],y-center[1])*.20 + (gap<10 ? 100:0) +
          12*blobs.reduce((cost,{box})=>cost+overlap(q,[box.min[0],box.min[1],box.max[0]-box.min[0],box.max[1]-box.min[1]],5),0) +
          .66*exposedRoutes.reduce((cost,route)=>cost+overlap(q,route,4),0) +
          100*leaders.reduce((cost,[c,d])=>cost+(crosses(a,b,c,d)?1:0)+(obscures(q,c,d)?8:0),0)+
          810*boxes.filter(q=>obscures(q,a,b)).length + (small ? Math.abs(b[1]-y)*.02 : 0);
        candidates.push({q,b,score});
      }
      for (const {q,score} of candidates.sort((a,b)=>a.score-b.score).slice(0,120)) {
        const center=[q[0]+bw/2,q[1]+bh/2];
        const startFor = ([u,v]) => {
          const dx=u-center[0],dy=v-center[1],k=1/Math.max(Math.abs(dx)/(bw/2),Math.abs(dy)/(bh/2));
          return [center[0]+k*dx,center[1]+k*dy];
        };
        const blocked = (a,b) => boxes.some(q=>obscures(q,a,b)) || leaders.some(([c,d])=>crosses(a,b,c,d));
        // A visible part must use its own silhouette. Only a truly hidden
        // part may point to the first assembly pixel on the sightline.
        const blockedByHousing = spec.assembly && t < .06 && !p.length;
        const hiddenPoint = mask.seen.has(i) && !blockedByHousing ? null : mask.edge(startFor(a),a);
        for (const target of hiddenPoint ? [hiddenPoint] : p) {
          const b=startFor(target);
          const distance=Math.hypot(target[0]-b[0],target[1]-b[1]);
          const cost=distance + .06*score + (layered ? .55*Math.abs(target[1]-b[1]) : 0);
          if(distance<7 || distance>120 || cost>=best || blocked(target,b) || (!hiddenPoint && mask.crossesInk(target,b,i))) continue;
          best=cost; chosen={q,b,target,occluded:!!hiddenPoint};
        }
      }
      if (!chosen) continue;
      boxes.push(chosen.q); leaders.push([chosen.target,chosen.b]); result[i]=chosen;
    }
    return result;
  }

  // Orthographic static projection and capability-free exploded enhancement.
  // A back-face test removes exterior rear faces, while the winding of a
  // clockwise inner lathe wall leaves the visible half of its bore open.
  const key = unit([-.47,-.53,.71]), fill = unit([.66,.31,.68]);
  const meshes = (source) => {
    const flatten = (nodes,i) => nodes.flatMap(node=>{
      const p=node.p;
      return node.triangles.map(({v,paint})=>({
        world:v.map(a=>matrixPoint(p,a.x)), normals:v.map(a=>spin(pitch(a.n,(p.tilt||0)*TAU/360),(p.turn||0)*TAU/360)),
        tone:v.map(a=>a.ao),paint,i,
      }));
    });
    return [...source.groups.flatMap(flatten),...source.routes.flatMap((node,i)=>node ? flatten([node],-1-i) : [])];
  };
  const lean=meshes(labelScene);
  function polygons(cam,t) {
    return lean.flatMap(({world,normals,tone,paint,i})=>{
      const projected=world.map(p=>cam.project(add(p,offset(i,t))));
      if(!facing(projected)) return [];
      const colors=normals.map((n,j)=>clamp((.62 + .32*Math.max(0,dot(n,key))+.13*Math.max(0,dot(n,fill)))*tone[j],.37,1.12));
      return [{projected,tone:colors.reduce((a,b)=>a+b,0)/3,colors,paint,depth:projected.reduce((s,p)=>s+p[2],0)/3,i}];
    }).sort((a,b)=>a.depth-b.depth);
  }
  const facing = ([a,b,c]) => (b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]) < -.00001;
  function raster(ring,w,h,scale,hit) {
    const [[ax,ay,az],[bx,by,bz],[cx,cy,cz]]=ring;
    const l=Math.max(0,Math.ceil(scale*Math.min(ax,bx,cx)-.5)), r=Math.min(w-1,Math.floor(scale*Math.max(ax,bx,cx)-.5));
    const top=Math.max(0,Math.ceil(scale*Math.min(ay,by,cy)-.5)), bottom=Math.min(h-1,Math.floor(scale*Math.max(ay,by,cy)-.5));
    const det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
    if(l>r || top>bottom || Math.abs(det)<1e-7) return;
    const a0=(by-cy)/det,b0=(cy-ay)/det,a1=(cx-bx)/det,b1=(ax-cx)/det;
    const da=a0/scale,db=b0/scale;
    for(let y=top;y<=bottom;y++) {
      const xx=(l+.5)/scale-cx, yy=(y+.5)/scale-cy;
      let a=a0*xx+a1*yy,b=b0*xx+b1*yy,j=y*w+l;
      for(let x=l;x<=r;x++,j++,a+=da,b+=db) {
        if(a>=-1e-6 && b>=-1e-6 && a+b<=1.000001) hit(j,cz+a*(az-cz)+b*(bz-cz),a,b);
      }
    }
  }
  let faceVisibility;
  function visibilityMap(cam,t) {
    if(faceVisibility?.cam===cam && faceVisibility.t===t) return faceVisibility;
    const scale=cam.density??1, w=Math.ceil(cam.w*scale), h=Math.ceil(cam.h*scale);
    const depth=new Float32Array(w*h).fill(-Infinity), owner=new Int8Array(w*h).fill(-127);
    const shifts = groups.map((_,i)=>offset(i,t));
    for(const {world,i} of lean) {
      const p=world.map(v=>cam.project(i>=0 ? add(v,shifts[i]) : v));
      if(facing(p)) raster(p,w,h,scale,(j,z)=>{ if(z>depth[j]) { depth[j]=z; owner[j]=i; } });
    }
    const visible=(i,[x,y,z])=>{
      const ix=Math.floor(x*scale),iy=Math.floor(y*scale);
      if(ix<1||iy<1||ix>=w-1||iy>=h-1) return false;
      const j=iy*w+ix, tolerance=2.1/cam.k;
      if(depth[j]>z+tolerance && owner[j]!==i) return false;
      return [0,-1,1,w,-w].some(a=>owner[j+a]===i && depth[j+a]<z+3*tolerance);
    };
    const mountPlate = spec.solids.findIndex(p=>p.shape==='board');
    const borders = groups.map(() => []);
    const seen = new Set();
    const hop = Math.max(1,Math.round(scale*2));
    for (let y=1;y<h-1;y+=hop) for(let x=1;x<w-1;x+=hop) {
      const j=y*w+x,id=owner[j];
      if(id<0) continue;
      seen.add(id);
      if([j-hop,j+hop,j-hop*w,j+hop*w].some(k=>owner[k]===-127 || (id!==mountPlate && owner[k]===mountPlate)))
        borders[id].push([(x+.5)/scale,(y+.5)/scale,depth[j]]);
    }
    const boundary=i=>borders[i];
    function crossesInk(a,b,id) {
      const steps=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])*scale);
      // Start just outside the attachment's antialiased edge.
      for (let k=Math.ceil(2*scale); k<=steps; k++) {
        const x=Math.floor((a[0]+(b[0]-a[0])*k/steps)*scale), y=Math.floor((a[1]+(b[1]-a[1])*k/steps)*scale);
        if(x<0||y<0||x>=w||y>=h) continue;
        const part=owner[y*w+x];
        // Pieces mounted on the board are visible even though the board
        // surrounds them in projection. Other parts and conduits block leaders.
        if(part!==-127 && (part!==mountPlate || id===mountPlate || mountPlate<0)) return true;
      }
      return false;
    }
    const at = (x,y) => {
      const i=Math.floor(x*scale),j=Math.floor(y*scale);
      return i<0||i>=w||j<0||j>=h ? -127 : owner[j*w+i];
    };
    // Conservative tile occupancy makes label clearance checks independent
    // of mesh density and catches outlines even where the camera crops a part.
    const tile=4, cols=Math.ceil(cam.w/tile), rows=Math.ceil(cam.h/tile);
    let occupancy;
    const clear=([x,y,bw,bh],margin)=>{
      if (!occupancy) {
        occupancy=new Uint8Array(cols*rows);
        for(let j=0;j<h;j++) for(let i=0;i<w;i++) if(owner[j*w+i]!==-127) {
          occupancy[Math.floor(j/(tile*scale))*cols+Math.floor(i/(tile*scale))]=1;
        }
      }
      for(let j=Math.max(0,Math.floor((y-margin)/tile));j<Math.min(rows,Math.ceil((y+bh+margin)/tile));j++) {
        for(let i=Math.max(0,Math.floor((x-margin)/tile));i<Math.min(cols,Math.ceil((x+bw+margin)/tile));i++) {
          if(occupancy[j*cols+i]) return false;
        }
      }
      return true;
    };
    const nearest=(id,[x,y])=>{
      const pad=Math.ceil(scale);
      const interior=i=>owner[i]===id && owner[i-pad]===id && owner[i+pad]===id && owner[i-pad*w]===id && owner[i+pad*w]===id;
      const ix=Math.floor(x*scale), iy=Math.floor(y*scale);
      if(ix>=pad&&ix<w-pad&&iy>=pad&&iy<h-pad&&interior(iy*w+ix)) return [x,y];
      let best=Infinity, found, nearestInk=Infinity, ink;
      for(let j=pad;j<h-pad;j++) {
        const py=(j+.5)/scale, dy=(py-y)**2;
        if(dy>=best) continue;
        for(let i=pad;i<w-pad;i++) if(owner[j*w+i]===id) {
          const px=(i+.5)/scale, d=(px-x)**2+dy;
          if(d<nearestInk) {nearestInk=d; ink=[px,py];}
          if(d<best&&interior(j*w+i)) {best=d; found=[px,py];}
        }
      }
      return found??ink;
    };
    const edge=(a,b)=>{
      const steps=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])*scale);
      for(let j=0;j<=steps;j++) { const p=mix(a,b,j/(steps||1)); if(at(...p)!==-127) return p; }
    };
    // Trace directed pixel edges at canvas resolution. Positive loops are
    // external boundaries; holes and tiny isolated raster fragments are not
    // useful focus targets. Round the remaining corners in the SVG path.
    let outlines;
    function outline(id) {
      if (!outlines) {
        outlines=new Map();
        const stride=w+1, lists=new Map();
        const add=(id,a,b)=>{
          if(id===-127) return;
          if(!lists.has(id)) lists.set(id,new Map());
          const list=lists.get(id); if (!list.has(a)) list.set(a,[]); list.get(a).push(b);
        };
        for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
          const i=y*w+x, id=owner[i], a=y*stride+x;
          if(id===-127) continue;
          if(!y||owner[i-w]!==id) add(id,a,a+1);
          if(x===w-1||owner[i+1]!==id) add(id,a+1,a+stride+1);
          if(y===h-1||owner[i+w]!==id) add(id,a+stride+1,a+stride);
          if(!x||owner[i-1]!==id) add(id,a+stride,a);
        }
        const xy=k=>[k%stride/scale,Math.floor(k/stride)/scale];
        const fmt=p=>p.map(v=>v.toFixed(2)).join(' ');
        for(const [id,edges] of lists) {
          const paths=[];
          for(const start of edges.keys()) {
            let next=start; const loop=[];
            do {
              const out=edges.get(next); if(!out) break;
              loop.push(xy(next)); const end=out.pop(); if(!out.length) edges.delete(next); next=end;
            } while(next!==start);
            if(next!==start||loop.length<4) continue;
            const area=loop.reduce((sum,p,j)=>{const q=loop[(j+1)%loop.length];return sum+p[0]*q[1]-p[1]*q[0];},0);
            if(area<10) continue;
            const n=loop.length, smoothed=loop.flatMap((p,j)=>j%2?[]:[mix(mix(loop[(j+n-1)%n],loop[(j+1)%n],.5),p,.35)]);
            let d=`M${fmt(mix(smoothed.at(-1),smoothed[0],.5))}`;
            smoothed.forEach((p,j)=>{d+=`Q${fmt(p)} ${fmt(mix(p,smoothed[(j+1)%smoothed.length],.5))}`;});
            paths.push(`${d}Z`);
          }
          if(paths.length) outlines.set(id,paths.join(''));
        }
      }
      return outlines.get(id);
    }
    faceVisibility={cam,t,visible,crossesInk,boundary,seen,at,edge,nearest,outline,clear}; return faceVisibility;
  }
  function arrows(cam, live, highlight=[]) {
    const result=[];
    const paths=[...live.flatMap(index=>{
      const {route,radius}=spec.links[index]; return route ? [{id:-1-index,route,radius}] : [];
    }), ...highlight.flatMap(index=>{
      const p=spec.solids[index];return p.path ? [{id:index,route:p.path.map(v=>matrixPoint(p,v)),radius:p.radius}] : [];
    })];
    for(const {id,route,radius} of paths) {
      for(let i=1;i<route.length;i++) {
        const aa=route[i-1],bb=route[i],a=cam.project(aa),b=cam.project(bb);
        const space=Math.hypot(b[0]-a[0],b[1]-a[1]);
        if (space < 14) continue;
        const mid=mix(a,b,.52);
        const dir=unit([b[0]-a[0],b[1]-a[1]]), side=[-dir[1],dir[0]];
        if(!visibilityMap(cam,0).visible(id,[mid[0],mid[1],mid[2]+radius])) continue;
        const f=clamp(radius*cam.k*.94,3.15,6.2), v=add(mid.slice(0,2),mul(dir,f)), back=add(mid.slice(0,2),mul(dir,-f*.64));
        result.push([add(back,mul(side,f*.79)),v,add(back,mul(side,-f*.79))]);
      }
    }
    return result;
  }
  if (!root) return { camera, defaults, polygons, placement, arrows };

  const panel = root.querySelector('.va3');
  if (!panel) return () => {};
  const doc=panel.ownerDocument, view=doc.defaultView, stage=panel.querySelector('.sp-stage');
  const forced=view.matchMedia('(forced-colors: active)'), reduction=view.matchMedia('(prefers-reduced-motion: reduce)');
  const reduce = () => reduction.matches || runtime?.reducedMotion === true || panel.dataset.motion === 'still';
  const canvas=doc.createElement('canvas');
  canvas.className=spec.assembly ? 'va3-canvas' : 'va3-canvas sp-canvas';
  canvas.tabIndex=0;
  canvas.setAttribute('role','img');
  canvas.setAttribute('aria-label','3D scene. Arrow keys rotate, Shift plus arrow keys pan, plus or minus zoom, Home resets.');
  const ctx = spec.assembly ? canvas.getContext('2d', {alpha:false}) : canvas.getContext('webgl', {antialias:true, alpha:false, preserveDrawingBuffer:true});
  if (!ctx) return () => {};
  const computed=view.getComputedStyle(root);
  const colors=new Map();
  const token = name => {
    if(!colors.has(name)) colors.set(name,rgb(computed.getPropertyValue(`--va-${name}`).trim()));
    return colors.get(name);
  };
  const css = color => `rgb(${color.map(v=>Math.round(clamp(v,0,1)*255)).join(',')})`;
  // Keep manual test hosts without the stylesheet readable without injecting
  // a different palette: the catalogue wrapper includes the same token table.
  for(const [name,value] of Object.entries(JSON.parse(panel.dataset.palette))) colors.set(name,rgb(value));

  function gpu(gl) {
    const vertex=`
      attribute vec3 aPoint, aNormal, aColor;
      attribute vec3 aDetail;
      uniform mat4 uCamera;
      uniform mat3 uPose;
      uniform vec3 uOffset;
      uniform mediump float uOutline;
      varying mediump vec3 vPoint, vNormal, vColor, vDetail;
      void main(){
        vPoint=uPose*aPoint+uOffset;
        vNormal=uPose*aNormal;
        vColor=aColor;
        vDetail=aDetail;
        gl_Position=uCamera*vec4(vPoint+vNormal*uOutline,1.0);
      }`;
    const fragment=`
      precision mediump float;
      varying vec3 vPoint, vNormal, vColor, vDetail;
      uniform vec3 uEye,uPaper,uFloor,uFade,uRule,uInk,uWhite;
      uniform vec3 uKey,uFill;
      uniform float uOutline,uGhost,uLive,uRoute,uPhase,uGround,uScale;
      uniform vec4 uContact[12];
      uniform vec4 uDepth[12];
      void main(){
        if(uGround>0.5){
          float shade=0.;
          for(int i=0;i<12;i++){
            vec4 a=uContact[i], b=uDepth[i];
            vec2 q=(vPoint.xy-a.xy)/max(a.zw,vec2(0.00001));
            float base=exp(-1.48*dot(q,q))*b.x;
            vec2 r=q-vec2(.36,.28);
            float diffuse=exp(-.78*dot(r,r))*b.x*.37;
            shade=max(shade,base+diffuse);
          }
          vec2 cell=abs(fract(vPoint.xy/uScale*12.+.5)-.5);
          float grid=1.-smoothstep(.004,.027,min(cell.x,cell.y));
          vec3 paper=mix(uPaper,uFloor,.60+grid*.28);
          gl_FragColor=vec4(mix(paper,uInk,clamp(shade,0.,.22)),1.);
        }else if(uOutline>0.){
          gl_FragColor=vec4(mix(uRule,uFloor,uGhost),1.);
        }else{
          vec3 n=normalize(vNormal);
          // Two area-light approximations, baked cavity occlusion and a
          // restrained broad specular lobe so silhouettes stay readable.
          float d=max(0.,dot(n,uKey)), f=max(0.,dot(n,uFill));
          float rim=1.-max(0.,dot(n,uEye));
          float sheen=pow(max(0.,dot(n,normalize(uKey+uEye))),24.)*.19
                     +pow(max(0.,dot(n,normalize(uFill+uEye))),38.)*.09;
          vec3 color=mix(vColor,uInk,clamp((.29-d*.26-f*.16)+(1.-vDetail.x)*.30+pow(rim,7.)*.18,0.,.50));
          color=mix(color,uWhite,clamp(sheen+d*.14,0.,.42));
          if(uRoute>.5){
            color=mix(color,uFade,.45*(1.-uLive));
            if(uPhase<0.){
              color=mix(color,uInk,.12*uLive);
            }else{
            float phase=fract(vDetail.y*(uRoute>1.5?1.0:.82)-uPhase);
            float d1=smoothstep(.12,.16,phase)*(1.-smoothstep(.58,.62,phase));
            float d2=smoothstep(.22,.25,phase)*(1.-smoothstep(.48,.52,phase));
            color=mix(color,uInk,d1*uLive*.94);
            color=mix(color,uWhite,d2*uLive);
            }
          }
          gl_FragColor=vec4(mix(color,uFloor,uGhost),1.);
        }
      }`;
    const program=gl.createProgram();
    const shaders=[];
    const buffers=[];
    const dispose=()=>{ buffers.forEach(b=>gl.deleteBuffer(b)); shaders.forEach(s=>gl.deleteShader(s)); gl.deleteProgram(program); };
    for(const [type,code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const s=gl.createShader(type); shaders.push(s);
      gl.shaderSource(s,code); gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); dispose(); return null; }
      gl.attachShader(program,s);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(program)); dispose(); return null; }
    gl.useProgram(program);
    const u=Object.fromEntries(['Camera','Pose','Offset','Eye','Paper','Floor','Fade','Rule','Ink','White','Key','Fill','Outline','Ghost','Live','Route','Phase','Ground','Scale','Contact[0]','Depth[0]'].map(name=>[name,gl.getUniformLocation(program,`u${name}`)]));
    const a=['Point','Normal','Color','Detail'].map(name=>gl.getAttribLocation(program,`a${name}`));
    const paint=(size,name,value)=>gl[`uniform${size}fv`](u[name],value);
    const number=(name,v)=>gl.uniform1f(u[name],v);
    const identity=[1,0,0,0,1,0,0,0,1];
    const transform = (node,i,t,angle,level) => {
      const p = node.p, pivot=node.pivot ?? [0,0,0];
      const local = v => node.moving==='fan' ? pitchXZ(v,angle) : node.moving==='switch' ? pitch(v,.22-.56*level) :
        node.moving==='valve' ? spin(v,level*.85) : node.moving==='spin' ? spin(v,angle) : v;
      const rotate = v => spin(pitch(v,(p.tilt||0)*TAU/360),(p.turn||0)*TAU/360);
      const matrix=[[1,0,0],[0,1,0],[0,0,1]].flatMap(v=>rotate(local(v)));
      const slides = node.moving==='piston' ? [0,0,p.size[2]*.26*level] : [0,0,0];
      const origin = add(add(p.at,offset(i,t)),rotate(add(sub(pivot,local(pivot)),slides)));
      return [matrix,origin];
    };
    const pitchXZ = ([x,y,z], a) => [x*Math.cos(a)-z*Math.sin(a),y,x*Math.sin(a)+z*Math.cos(a)];
    function upload(node) {
      const buffer=gl.createBuffer(); buffers.push(buffer);
      const data=new Float32Array(node.triangles.length*36);
      let j=0;
      for(const {v,paint} of node.triangles) {
        const c=token(paint);
        for(const {x,n,ao,u,w} of v) { data.set([...x,...n,...c,ao,u,w],j); j+=12; }
      }
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer); gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
      return {buffer,count:data.length/12};
    }
    const figures=scene.groups.map(nodes=>nodes.map(node=>({node,...upload(node)})));
    const plumbing=scene.routes.map(node=>node && ({node,...upload(node)}));
    const ground=worldScale*28;
    const [x,y]=overall.center;
    const floorPts=[[x-ground,y-ground,floor],[x+ground,y-ground,floor],[x+ground,y+ground,floor],[x-ground,y+ground,floor]].map(x=>({x,n:[0,0,1],ao:1,u:0,w:0}));
    const floorDraw=upload({triangles:[[0,1,2],[0,2,3]].map(t=>({v:t.map(i=>floorPts[i]),paint:'paper-2'}))});
    function batch({buffer,count}) {
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      a.forEach((location,i)=>{ gl.enableVertexAttribArray(location); gl.vertexAttribPointer(location,3,gl.FLOAT,false,48,i*12); });
      gl.drawArrays(gl.TRIANGLES,0,count);
    }
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
    paint(3,'Paper',token('paper-2')); paint(3,'Floor',token('paper-3')); paint(3,'Ink',token(shadow));
    paint(3,'Fade',token('rule')); paint(3,'Rule',token(edge)); paint(3,'White',token(white));
    paint(3,'Key',key); paint(3,'Fill',fill); number('Scale',worldScale);
    function draw(cam,t,selected,partLife,linkLife,angles,phase) {
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clearColor(...token('paper-2'),1); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(u.Camera,false,cam.matrix); paint(3,'Eye',cam.dir);
      const hot=new Float32Array(48), power=new Float32Array(48);
      groups.forEach(({min,max,center},i)=>{
        const broad=spec.solids[i].shape==='board' && norm(sub(max,min))>.7*worldScale;
        const rx=(max[0]-min[0])*.66+(min[2]-floor)*.26;
        const ry=(max[1]-min[1])*.66+(min[2]-floor)*.26;
        hot.set([center[0],center[1],rx,ry],i*4);
        power[i*4]=Math.exp(-Math.max(0,min[2]-floor)*6/worldScale) * (broad?.19:.18) * (selected===null || i===selected ? 1 : .3);
      });
      paint(4,'Contact[0]',hot); paint(4,'Depth[0]',power);
      number('Ground',1); number('Outline',0); number('Ghost',0);
      gl.uniformMatrix3fv(u.Pose,false,identity); paint(3,'Offset',[0,0,0]);
      gl.disable(gl.CULL_FACE); batch(floorDraw); gl.enable(gl.CULL_FACE);
      number('Ground',0); number('Phase',phase);
      const passes=[];
      const addPass=(item,i,ghost,live,route=0)=>{
        const [rot,at]=transform(item.node,i,t,angles[i] ?? 0,partLife[i] ?? 0);
        passes.push({item,rot,at,ghost,live,route,focus:selected!==null && i===selected});
      };
      figures.forEach((items,i)=>items.forEach(item=>addPass(item,i,
        selected===null || selected===i ? (operative(i) && !item.node.route ? .24*(1-partLife[i]) : 0) : .92,
        partLife[i],item.node.route && spec.states.length ? (item.node.p.shape==='wire'?2:1) : 0)));
      plumbing.forEach((item,i)=>{ if(item) {
        const l=spec.links[i];
        const inactive=spec.states.length ? .43*(1-linkLife[i]) : 0;
        addPass(item,-1,selected===null ? inactive : (l.from===selected || l.to===selected ? .55 : .92),linkLife[i],item.node.route ? (l.conduit==='wire'?2:1) : 0);
      } });
      // Inverted hull silhouettes are slightly expanded in world space, so
      // they stay close to a pixel at every zoom and do not trace tessellation.
      let isolated=false;
      for(const pass of passes.sort((a,b)=>Number(a.focus)-Number(b.focus))) {
        const {item,rot,at,ghost,live,route,focus}=pass;
        if(focus&&!isolated) { gl.clear(gl.DEPTH_BUFFER_BIT); isolated=true; }
        gl.uniformMatrix3fv(u.Pose,false,rot); paint(3,'Offset',at);
        number('Ghost',ghost); number('Live',live); number('Route',route);
        if(!route && ghost<.8) {
          gl.cullFace(gl.FRONT); number('Outline',.63/cam.k); batch(item);
        }
        gl.cullFace(gl.BACK); number('Outline',0); batch(item);
      }
    }
    return {draw,dispose};
  }

  let engine;
  if (!spec.assembly) { engine=gpu(ctx); if(!engine) return () => {}; }
  else {
    const layer=doc.createElement('canvas'), flatCtx=layer.getContext('2d');
    let image,depth;
    engine={ dispose(){}, draw(cam,t,selected) {
      const {w,h}=cam;
      ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
      ctx.fillStyle=css(token('paper-3')); ctx.fillRect(0,0,w,h);
      const center=cam.project([overall.center[0],overall.center[1],floor]);
      const radius=cam.k*worldScale*.53;
      ctx.save();ctx.translate(...center.slice(0,2));ctx.scale(1,.42);
      const gradient=ctx.createRadialGradient(0,0,0,0,0,radius);
      gradient.addColorStop(0,css(mix(token('paper-3'),token('ink'),.23)));
      gradient.addColorStop(1,css(token('paper-3')));
      ctx.fillStyle=gradient;ctx.fillRect(-radius,-radius,2*radius,2*radius);ctx.restore();
      if(t>.007) {
        ctx.beginPath();groups.forEach((g,i)=>{
          const a=cam.project(g.center), b=cam.project(add(g.center,offset(i,t)));
          ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);
        });
        ctx.setLineDash([4,4]);ctx.lineWidth=1.4;ctx.strokeStyle=css(token('muted'));ctx.stroke();ctx.setLineDash([]);
      }
      const {width,height}=canvas;
      if(layer.width!==width||layer.height!==height||!image) {
        layer.width=width; layer.height=height;
        image=flatCtx.createImageData(width,height); depth=new Float32Array(width*height);
      }
      depth.fill(-Infinity);image.data.fill(0);
      const density=width/cam.w;
      for(const {projected,colors,paint,i} of polygons(cam,t)) {
        const base=token(paint), ghost=selected!==null && selected!==i;
        const rgb=colors.map(tone=>{
          const lit=tone<.79 ? mix(base,token('ink'),(.79-tone)*.9) : mix(base,token('paper'),(tone-.79)*.89);
          return mul(ghost ? mix(lit,token('paper-3'),.9) : lit,255);
        });
        const [a,b,c]=rgb, da=sub(a,c), db=sub(b,c);
        raster(projected,width,height,density,(j,z,u,v)=>{
          if(i===selected) z+=worldScale*20;
          if(z<=depth[j]) return;
          depth[j]=z;
          const k=j*4;
          for(let m=0;m<3;m++) image.data[k+m]=c[m]+da[m]*u+db[m]*v;
          image.data[k+3]=255;
        });
      }
      flatCtx.putImageData(image,0,0);ctx.drawImage(layer,0,0,w,h);
    } };
  }

  const NS='http://www.w3.org/2000/svg', svg=doc.createElementNS(NS,'svg');
  svg.setAttribute('aria-hidden','true'); svg.classList.add('va3-leaders');
  svg.setAttribute('data-va-plot','xy'); svg.setAttribute('data-va-projected','');
  svg.setAttribute('aria-label','Model parts and conduits');
  const html=panel.querySelector('.va3-live-key');
  const controls=panel.querySelector('[data-va3-controls]'), reset=panel.querySelector('[data-va3-reset]');
  const detail=panel.querySelector('[data-sp-detail]'), status=panel.querySelector('[data-va3-status]');
  const picker=panel.querySelector('[data-va3-parts]'), slider=panel.querySelector('[data-va3-slider]');
  const partChoices=[...picker.querySelectorAll('[data-part-choice]')], pickerSummary=picker.querySelector('summary');
  const setPicker=i=>{
    picker.querySelector('[data-part-current]').textContent=i===null?'All parts':spec.solids[i].label;
    partChoices.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===(i===null?0:i+1))));
  };
  const sliderLabel=()=>{
    slider.setAttribute('aria-valuetext',`${slider.value}% separated`);
    slider.parentElement.querySelector('output').textContent=`${slider.value}%`;
  };
  const note=panel.querySelector('[data-sp-state-note]'), keys=[...panel.querySelectorAll('[data-va3-state]')];
  const pause=panel.querySelector('[data-va3-pause]'), motionNote=panel.querySelector('[data-va3-motion-note]');
  const still=panel.querySelector('.sp-static');
  const flat=spec.assembly ? panel.nextElementSibling : null;
  const passive=panel.querySelector('[data-va3-static]');
  let selected=null, current=0, paused=false, dead=false, lost=false, yaw=defaults.yaw, elevation=defaults.elevation, zoom=1, pan=[0,0];
  let slide=slider ? +slider.value/100 : 0, inertia=[0,0,0,0,0], raf=0, last=0, phase=0, onscreen=true;
  const abort=new AbortController(), {signal}=abort;
  const on=(node,name,fn,options={})=>node?.addEventListener(name,fn,{signal,...options});
  const states=spec.states;
  const operative=i=>states.some(s=>s.highlight.includes(i));
  const initialPart=i=>states.length && states[0].highlight.includes(i) ? 1 : 0;
  const partLife=groups.map((_,i)=>initialPart(i));
  const posed=partLife.slice(), angles=groups.map(()=>0);
  const linkLife=spec.links.map((_,i)=>states.length && states[0].live.includes(i) ? 1 : 0);
  const calloutLayer=doc.createElementNS(NS,'g');
  calloutLayer.setAttribute('data-va-callout-layer','');
  svg.append(calloutLayer);
  const dots=groups.map((_,i)=>{
    const {label,description}=spec.solids[i];
    const line=doc.createElementNS(NS,'path'), dot=doc.createElementNS(NS,'circle'), badge=doc.createElementNS(NS,'text'), backing=doc.createElementNS(NS,'rect');
    backing.setAttribute('class','va3-tag'); backing.setAttribute('rx','5');
    const callout=doc.createElementNS(NS,'g');callout.dataset.vaInspectKey=i;
    line.setAttribute('class','va3-leader'); dot.setAttribute('r','4'); dot.setAttribute('class','va3-dot');
    badge.setAttribute('class','va3-badge');badge.setAttribute('text-anchor','middle');badge.textContent=label;
    dot.dataset.vaDatum=JSON.stringify({key:i,order:i,series:0,x:0,y:0,name:label,rows:[['Part',description]],glyph:'square',neutral:names[i]==='neutral',hue:names[i]==='neutral'?'blue':names[i]});
    callout.append(backing,badge);calloutLayer.append(line,dot,callout);
    on(callout,'click',()=>select(selected===i?null:i));
    return {line,dot,badge,backing,callout};
  });
  const wireMarks=spec.links.flatMap((link,i)=>{
    if(!link.route?.length) return [];
    const el=doc.createElementNS(NS,'path');
    el.setAttribute('fill','none'); el.setAttribute('stroke','transparent'); el.setAttribute('stroke-width','6');
    el.dataset.vaDatum=JSON.stringify({key:100+i,order:100+i,x:0,y:0,series:1,name:link.text??`Conduit ${i+1}`,rows:[['Route',link.kind??'Connection']],hue:'teal',geometry:'stroke'});
    svg.prepend(el); return [{i,el,link}];
  });
  const directions=doc.createElementNS(NS,'path'); directions.setAttribute('class','va3-direction');
  const arrowHalo=doc.createElementNS(NS,'path'); arrowHalo.setAttribute('class','va3-arrow-halo');
  svg.prepend(arrowHalo,directions);
  const buttons=spec.solids.map(({label},i)=>{
    const item=doc.createElement('li');item.dataset.vaInspectKey=i;
    const labelText=doc.createElement('bdi'); labelText.textContent=label;
    const marker=doc.createElement('span'); marker.setAttribute('aria-hidden','true');marker.className=`va3-symbol va3-${names[i]}`;
    marker.dataset.vaHue=names[i];
    item.append(marker,labelText);html.append(item);return item;
  });
  canvas.removeAttribute('tabindex');
  stage.append(canvas,svg);
  const uninspect=runtime?.mountKind('coordinate-plane',panel,{});
  const hitMesh=e=>{
    if(!cachedCamera) return;
    const box=canvas.getBoundingClientRect();
    const id=visibilityMap(cachedCamera,slide).at((e.clientX-box.left)*cachedCamera.w/box.width,(e.clientY-box.top)*cachedCamera.h/box.height);
    const key=id>=0?id:id===-127?null:99-id;
    if(key===null||selected!==null&&selected!==id) delete canvas.dataset.vaHit;
    else canvas.dataset.vaHit=key;
  };
  for(const event of ['pointermove','click']) on(canvas,event,hitMesh,{capture:true});

  function sync() {
    const live=!dead&&!lost&&!forced.matches;
    if(spec.assembly) panel.hidden=!live;
    if(flat) flat.hidden=live;
    if(still) still.toggleAttribute('hidden',live);
    if(passive) passive.hidden=live;
    if(keys.length) {
      keys[0].parentElement.hidden=!live;
      const state=states[live ? current : 0];
      note.textContent=state.note;
      status.textContent=state.summary;
    }
    canvas.hidden=html.hidden=controls.hidden=!live; svg.style.display=live?'':'none';
    if(live) refresh(true);
    else { view.cancelAnimationFrame(raf); raf=0; }
  }
  function describe(i) {
    if(i===null) {
      detail.textContent='Select a label to isolate its part.';
    } else {
      const {label,description}=spec.solids[i];
      detail.textContent=`${label} — ${description}`;
    }
  }
  function select(i) {
    selected=i;
    setPicker(i);
    buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    describe(i); refresh(true);
  }
  function setState(i, redraw=true) {
    current=i;
    const s=states[i];
    keys.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    note.textContent=s.note;
    status.textContent=s.summary;
    buttons.forEach((b,j)=>{
      if(!operative(j)) return;
      b.dataset.running=s.highlight.includes(j) ? 'active' : 'inactive';
      b.setAttribute('aria-description',s.highlight.includes(j) ? 'Active in this state' : 'Inactive in this state');
    });
    if(redraw) refresh(true);
  }
  const animate=()=>!reduce()&&!paused;
  const isLive=()=>!dead&&!lost&&!forced.matches;
  function updateMotion(redraw=true) {
    if(pause) {
      pause.disabled=reduce();
      pause.setAttribute('aria-pressed',String(paused || reduce()));
      pause.textContent=reduce() ? 'Reduced motion' : paused ? 'Play motion' : 'Pause motion';
    }
    if(motionNote) motionNote.textContent=animate() ? 'Moving bands show where flow is active.' : 'Arrows show where flow is active.';
    if(reduce()) inertia=[0,0,0,0,0];
    if(redraw) refresh(true);
  }
  let cachedCamera, cachedDims, redrawLabels=true;
  let lastSize='';
  function refresh(immediate=false) {
    if(!isLive()) return;
    redrawLabels=true;
    if(immediate) { view.cancelAnimationFrame(raf); raf=0; draw(view.performance.now(),true); }
    else if(onscreen && !raf) raf=view.requestAnimationFrame(draw);
  }
  function draw(now, immediate=false) {
    raf=0;
    if(!isLive() || !onscreen && !immediate) return;
    const w=stage.clientWidth || 640, h=stage.clientHeight || 460;
    lastSize=`${w}:${h}`;
    const density=Math.min(2,3072/Math.max(w,h));
    const x=Math.round(w*density), y=Math.round(h*density);
    if(canvas.width!==x || canvas.height!==y) { canvas.width=x; canvas.height=y; redrawLabels=true; cachedDims=null; }
    const dt=clamp((now-last)/1000,0,.044), s=states[current]; last=now;
    const spinIt=animate();
    let changing=false;
    [partLife,linkLife].forEach((arr,idx)=>arr.forEach((v,i)=>{
      const target=idx ? s?.live.includes(i) : s?.highlight.includes(i);
      const next=target ? 1 : (s || idx ? 0 : 1);
      arr[i]=spinIt && Math.abs(v-next)>.012 ? v+(next-v)*Math.min(1,dt*9) : next;
      if(arr[i]!==next) changing=true;
    }));
    for(let i=0;i<posed.length;i++) {
      // The actuator completes its stroke on delivery and retracts when the
      // route changes; only rotating machinery loops in a held state.
      posed[i]=partLife[i];
      if(spinIt) angles[i]=(angles[i]+dt*partLife[i]*4.3)%TAU;
    }
    if(spinIt) phase=(phase+dt*1.7)%12;
    if(inertia.some(v=>Math.abs(v)>.001)) {
      apply(...inertia.map(v=>v*dt*55));
      inertia=inertia.map(v=>v*Math.exp(-dt*8.4)); redrawLabels=true;
    }
    if(redrawLabels || !cachedCamera) cachedCamera={...camera(w,h,yaw,elevation,zoom,pan,slide),density};
    const cam=cachedCamera;
    engine.draw(cam,slide,selected,posed,linkLife,angles,spinIt?phase:-1);
    if(redrawLabels) {
      cachedDims ??= dots.map(({badge})=>{
        const probe=badge.cloneNode(true); probe.setAttribute('visibility','hidden'); svg.append(probe);
        const width=probe.getComputedTextLength();probe.remove();
        return [Math.min(w-12,Math.max(28,width+14)),24];
      });
      svg.setAttribute('viewBox',`0 0 ${w} ${h}`);
      const labels=placement(cam,w,h,cachedDims,slide,true);
      const mask=visibilityMap(cam,slide);
      dots.forEach(({line,dot,badge,backing,callout},i)=>{
        const l=labels[i], at=l?.target??cam.project(add(groups[i].center,offset(i,slide)));
        const visible=(selected===null||selected===i)&&at[0]>4&&at[1]>4&&at[0]<w-4&&at[1]<h-4;
        dot.toggleAttribute('hidden',!visible); line.toggleAttribute('hidden',!visible||!l);callout.toggleAttribute('hidden',!visible||!l);
        dot.toggleAttribute('data-unlabelled',!l);
        const exposed=l && !l.occluded ? at : mask.nearest(i,at) ?? at;
        dot.setAttribute('cx',exposed[0]);dot.setAttribute('cy',exposed[1]);dot.dataset.vaAnchor=exposed.slice(0,2).join(' ');
        const outline=mask.outline(i);
        if (outline) dot.dataset.vaSilhouette=outline;
        else delete dot.dataset.vaSilhouette;
        dot.dataset.vaReading=JSON.stringify([['Part',spec.solids[i].description],...(operative(i)?[['State',s?.highlight.includes(i)?'Live':'Inactive']]:[])]);
        if(l){
          // The visible anchor remains an inspection target; do not paint a
          // false attachment dot on the covering part for an occluded leader.
          dot.toggleAttribute('data-occluded',!!l.occluded);
          line.setAttribute('d',`M${l.b[0]} ${l.b[1]}L${at[0]} ${at[1]}`);
          line.toggleAttribute('data-occluded',!!l.occluded);
          const [x,y,w,h]=l.q;
          backing.setAttribute('x',x); backing.setAttribute('y',y); backing.setAttribute('width',w); backing.setAttribute('height',h);
          badge.setAttribute('x',x+w/2);badge.setAttribute('y',y+17);
        }
      });
      const active=s?.live ?? [];
      for(const {i,el,link} of wireMarks){
        const ps=link.route.map(p=>cam.project(p).slice(0,2));
        const runs=ps.slice(1).map((b,j)=>[Math.hypot(b[0]-ps[j][0],b[1]-ps[j][1]),mix(ps[j],b,.5)]).sort(([a],[b])=>b-a);
        el.setAttribute('d',`M${ps.map(p=>p.join(' ')).join('L')}`);
        const exposed=mask.nearest(-1-i,runs[0][1]);
        el.dataset.vaAnchor=(exposed??runs[0][1]).join(' ');
        const outline=mask.outline(-1-i);
        if(outline) el.dataset.vaSilhouette=outline; else delete el.dataset.vaSilhouette;
        el.dataset.vaReading=JSON.stringify([['Connection',link.text??'Conduit'],...(s?[['State',active.includes(i)?'Live':'Inactive']]:[])]);
        el.toggleAttribute('hidden',selected!==null||!exposed);
      }
      const occlusion=panel.querySelector('.va3-occlusion-note');
      occlusion.hidden=!labels.some((l,i)=>l?.occluded&&(selected===null||selected===i));
      panel.dispatchEvent(new view.Event('va-inspect-project'));
      const d=spinIt||selected!==null?'':arrows(cam,active,s?.highlight).map(([a,b,c])=>`M${a.join(' ')} L${b.join(' ')} ${c.join(' ')}`).join(' ');
      directions.setAttribute('d',d); arrowHalo.setAttribute('d',d);
      redrawLabels=false;
    }
    if(onscreen && (changing || spinIt && s && (s.live.length||s.highlight.some(i=>groups[i].nodes.some(n=>n.route||['fan','spin'].includes(n.moving)))) || inertia.some(v=>Math.abs(v)>.001))) raf=view.requestAnimationFrame(draw);
  }
  function apply(dx,dy,px,py,ds=0) {
    yaw+=dx; elevation=clamp(elevation+dy,.11,1.47);
    pan=[clamp(pan[0]+px,-2*stage.clientWidth,2*stage.clientWidth),clamp(pan[1]+py,-2*stage.clientHeight,2*stage.clientHeight)];
    zoom=clamp(zoom*Math.exp(ds),.48,4);
  }
  function resetView() { yaw=defaults.yaw;elevation=defaults.elevation;zoom=1;pan=[0,0];inertia=[0,0,0,0,0];refresh(true); }
  on(panel,'keydown',e=>{
    if(e.target!==panel || (e.key.startsWith('Arrow')&&!e.shiftKey) || e.key==='Home') return;
    const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];
    if(dir) { const [x,y]=dir; apply(x*.16,y*.13,0,0); }
    else if(['+','=','-','_'].includes(e.key)) apply(0,0,0,0,['+','='].includes(e.key)?.17:-.17);
    else if(e.key==='Home') { e.preventDefault(); resetView(); return; }
    else return;
    e.preventDefault(); inertia=[0,0,0,0,0]; refresh(true);
  });
  on(stage,'wheel',e=>{ if (!isLive() || canvas.hidden) return; e.preventDefault(); apply(0,0,0,0,clamp(-e.deltaY*(e.deltaMode ? .016 : .0018),-.30,.30)); refresh(reduce()); },{passive:false});
  const pointers=new Map(); let velocity=[0,0,0,0,0];
  on(canvas,'pointerdown',e=>{
    if(e.button!==0 && e.button!==1 && e.button!==2) return;
    panel.focus({preventScroll:true});
    pointers.set(e.pointerId,[e.clientX,e.clientY]); canvas.setPointerCapture(e.pointerId);
    velocity=inertia=[0,0,0,0,0];
  });
  on(canvas,'contextmenu',e=>e.preventDefault());
  on(canvas,'pointermove',e=>{
    if(!pointers.has(e.pointerId)) return;
    const src=pointers.get(e.pointerId), dst=[e.clientX,e.clientY], [dx,dy]=sub(dst,src);
    const another=[...pointers].find(([id])=>id!==e.pointerId)?.[1];
    if(another) velocity=[0,0,dx*.5,dy*.5,Math.log(Math.max(6,norm(sub(dst,another)))/Math.max(6,norm(sub(src,another))))];
    else if(e.shiftKey || e.buttons===2 || e.buttons===4) velocity=[0,0,dx,dy,0];
    else velocity=[-dx*.009,dy*.009,0,0,0];
    pointers.set(e.pointerId,dst); apply(...velocity); refresh(reduce());
  });
  const release=e=>{
    if(!pointers.delete(e.pointerId)) return;
    if(!pointers.size && !reduce() && e.type==='pointerup') { inertia=velocity.map(v=>v*.38); refresh(); }
  };
  for(const event of ['pointerup','pointercancel','lostpointercapture']) on(canvas,event,release);
  on(canvas,'webglcontextlost',e=>{e.preventDefault();lost=true;sync();});
  on(canvas,'webglcontextrestored',()=>{engine.dispose();engine=gpu(ctx);lost=!engine;sync();});
  keys.forEach((b,i)=>on(b,'click',()=>setState(i)));
  on(reset,'click',resetView);
  for (const [j,button] of partChoices.entries()) on(button,'click',()=>{ select(j===0?null:j-1); picker.open=false; pickerSummary.focus({preventScroll:true}); });
  on(picker,'keydown',e=>{ if(e.key==='Escape' && picker.open) { e.preventDefault(); picker.open=false; pickerSummary.focus(); } });
  on(slider,'input',()=>{ slide=+slider.value/100; sliderLabel(); refresh(true); });
  on(pause,'click',()=>{paused=!paused;updateMotion();});
  on(forced,'change',sync); on(reduction,'change',updateMotion);
  const resize=new view.ResizeObserver(()=>{
    if(stage.clientWidth && stage.clientHeight && lastSize!==`${stage.clientWidth}:${stage.clientHeight}`) {
      cachedDims=null;
      // Resize changes both the camera and the accessible hit geometry, even
      // for a figure just outside the viewport (or about to be printed).
      refresh(true);
    }
  }); resize.observe(stage);
  const visibility=new view.IntersectionObserver(([entry])=>{
    onscreen=entry.isIntersecting;
    // Still render deterministic initial frames for printing and programmatic
    // capture; suspend only continuous work once a scene leaves the viewport.
    if(onscreen && (lastSize!==`${stage.clientWidth}:${stage.clientHeight}` || animate() && states.length)) refresh();
  });
  visibility.observe(panel);
  if(states.length) setState(0,false);
  updateMotion(false); sync();
  return () => {
    dead=true; abort.abort(); resize.disconnect(); visibility.disconnect(); view.cancelAnimationFrame(raf);
    uninspect?.(); engine?.dispose(); canvas.remove(); svg.remove(); html.replaceChildren(); sync();
    if(slider) { slider.value=slider.defaultValue; sliderLabel(); }
    picker.open=false; setPicker(null); describe(null);
    if(states.length) setState(0,false);
  };
}