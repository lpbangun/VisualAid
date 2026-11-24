// Behavior assertions; no product-helper imports, required observer, timers or exact messages.
export const contract={version:1,automaticMs:3000,settleMs:150,cleanupQuietMs:3000,controlsRecoveryMs:3000};
export function expectations(c,phase,r) {
  const checks={inspect_returns:!r.readThrows};
  if(r.readThrows)return checks;
  Object.assign(checks,{mapping_preserved:r.mapping,host_styles_not_overridden:r.hostStylesPreserved,style_signatures_private:r.stylePrivate,diagnostic_text_private:!r.leaks,diagnostic_ordinals:r.ordinals,privacy_boundary:r.inspectionSafe,state_unchanged:r.sameState,verified_implies_supported:!r.claimed||r.supported});
  if(c.control&&c.permission===undefined&&!c.lifecycle&&c.variant!=='text') {
    checks.safe_styles_not_universally_degraded=r.claimed&&r.supported;
    if(phase==='initial')checks.normal_mapping_mode=c.kind==='chart'?(c.variant==='dense'?r.mode==='keyed':r.mode==='direct'):(c.variant==='repeated'?r.mode==='keyed':r.mode==='direct');
  }
  if(!c.control&&phase!=='initial'&&phase!=='recovered') {
    // A currently supported replacement is allowed; no forced keyed/text choice.
    const a=r; // Evidence fault controls must fail closed even when test-native style reads work.
    if(['style-throws','style-null','bbox-throws','canvas-null'].includes(c.stress)) checks.unavailable_not_verified=!a.claimed&&a.notice&&a.repair;
    if(c.stress==='insert-font')checks.current_blank_not_direct=r.mode!=='direct'&&r.notice;
    checks.truthful_outcome=r.supported||!r.claimed;
    checks.actionable_when_unverified=r.supported||(!r.claimed&&r.notice&&r.repair);
  }
  if(phase==='recovered'&&c.stress!=='insert-font') checks.safe_recovery=r.claimed&&r.supported;
  return checks;
}
