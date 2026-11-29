// Partition the sheet at genuine circle intersections. Arc endpoints are
// rounded identically for both neighbours; draw each closed boundary once.
export function regionPaths(circles, radius, width, height) {
  const tau = 2*Math.PI, normalize = a => (a+tau)%tau;
  const xy = ([x,y],a) => [x+radius*Math.cos(a),y+radius*Math.sin(a)];
  const fmt = point => point.map(n=>Math.round(n*10000)/10000).join(' ');
  const faces = Array.from({length:2**circles.length},()=>[]);
  circles.forEach((c,i)=>{
    const angles = [];
    circles.forEach((d,j)=>{
      if(i===j)return;
      const dx=d[0]-c[0],dy=d[1]-c[1];
      const center=Math.atan2(dy,dx), theta=Math.acos(Math.hypot(dx,dy)/(2*radius));
      angles.push(normalize(center-theta),normalize(center+theta));
    });
    angles.sort((a,b)=>a-b);
    angles.forEach((a,j)=>{
      const b=angles[j+1]??angles[0]+tau,p=xy(c,(a+b)/2), start=fmt(xy(c,a)),end=fmt(xy(c,b));
      const common=circles.reduce((m,d,k)=>i!==k&&Math.hypot(p[0]-d[0],p[1]-d[1])<radius?m|(1<<k):m,0);
      const large=Number(b-a>Math.PI);
      faces[common|1<<i].push({start,end,draw:`A ${radius} ${radius} 0 ${large} 1 ${end}`});
      faces[common].push({start:end,end:start,draw:`A ${radius} ${radius} 0 ${large} 0 ${start}`});
    });
  });
  return faces.map((edges,i)=>{
    let d=i===0?`M3 3 H${width-3} V${height-3} H3 Z `:'';
    while(edges.length){
      const first=edges.pop();
      d+=`M ${first.start} ${first.draw} `;
      let endpoint=first.end;
      while(endpoint!==first.start){
        const j=edges.findIndex(e=>e.start===endpoint);
        if(j===-1)break;
        const [edge]=edges.splice(j,1);
        d+=edge.draw+' '; endpoint=edge.end;
      }
      d+='Z ';
    }
    return d;
  });
}
