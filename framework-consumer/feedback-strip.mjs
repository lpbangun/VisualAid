// Trusted host code, not supplied by a writer. It invents layout, never claims or quantities.
export const feedbackStrip = {
  type:'x-feedback-strip', revision:'strip-1',
  guide:'Layout four entities in order. Props: {entities:[entityId, entityId, entityId, entityId], forward:[three flow relation IDs], back:review-to-first flow ID, caption:claim ID}. Read labels from the approved entities.',
  expand(props,{id}) {
    const {entities,forward,back,caption}=props;
    if (Object.keys(props).sort().join(',')!=='back,caption,entities,forward' || !Array.isArray(entities)||entities.length!==4||!Array.isArray(forward)||forward.length!==3||
      ![...entities,...forward,back,caption].every(x=>typeof x==='string')) throw new TypeError('Invalid strip props.');
    const keys=['a','b','c','d'];
    const endpoint=(object,anchor)=>({object,anchor});
    return {type:'scene',id,caption,size:[730,221],symbols:{node:{shape:{type:'rect',width:134,height:54}, anchors:{in:[0,.5],out:[1,.5],return:[.5,1]}}},
      objects:keys.map((id,i)=>({id,entity:entities[i],symbol:'node',transform:{move:[20+i*185,40]},labelAt:[36+i*185,73],role:i===2?'secondary':'primary'})),
      relations:[...forward.map((relation,i)=>({relation,from:endpoint(keys[i],'out'),to:endpoint(keys[i+1],'in'),role:'primary'})),
        {relation:back,from:endpoint('c','return'),to:endpoint('a','return'),via:[[457,175],[87,175]],role:'tertiary'}]};
  }
};
