// Trusted host code, not supplied by a writer. It invents layout, never claims or quantities.
export const feedbackStrip = {
  type:'x-feedback-strip', revision:'strip-2',
  guide:'Layout four entities in order. Props: {entities:[four entity IDs], forward:[three flow relation IDs], back:review-to-first flow ID, labels:[approval entity ID, correction entity ID], caption:claim ID}. Read all names from approved entities.',
  expand(props,{id}) {
    const {entities,forward,back,labels,caption}=props;
    if (Object.keys(props).sort().join(',')!=='back,caption,entities,forward,labels' || !Array.isArray(entities)||entities.length!==4||!Array.isArray(forward)||forward.length!==3||!Array.isArray(labels)||labels.length!==2||
      ![...entities,...forward,back,...labels,caption].every(x=>typeof x==='string')) throw new TypeError('Invalid strip props.');
    const keys=['a','b','c','d'], xs=[8,87,166,308], offsets=[8,13,6,14];
    const endpoint=(object,anchor)=>({object,anchor});
    const label=(id,entity,x,y,width)=>({id,entity,geometry:{shape:{type:'rect',width,height:20}},transform:{move:[x,y]},labelAt:[x+5,y+15]});
    return {type:'scene',id,caption,size:[380,140],symbols:{node:{shape:{type:'rect',width:64,height:42},anchors:{in:[0,.5],out:[1,.5],return:[.5,1]}}},
      objects:[...keys.map((id,i)=>({id,entity:entities[i],symbol:'node',transform:{move:[xs[i],38]},labelAt:[xs[i]+offsets[i],64],role:i===2?'neutral':'primary'})),
        label('approved-label',labels[0],229,17,80),label('return-label',labels[1],73,108,97)],
      relations:[...forward.map((relation,i)=>({relation,from:endpoint(keys[i],'out'),to:endpoint(keys[i+1],'in'),role:'primary'})),
        {relation:back,from:endpoint('c','return'),to:endpoint('a','return'),via:[[198,101],[40,101]],role:'tertiary'}]};
  }
};
