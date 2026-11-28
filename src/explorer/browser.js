/* Trusted VisualAid mount seam, not an A2UI client or protocol handler. */
(() => {
  'use strict';
  const names = ['field-notes','technical-plate'];
  function mount(target, projection, {style = names[0], ...options} = {}) {
    if (!names.includes(style)) throw new TypeError('Unknown VisualAid style.');
    const frame = document.createElement('div');
    frame.dataset.vaStyle = style;
    target.append(frame);
    try {
      const handle = globalThis.VisualAidExplainerV2.mount(frame, projection, options);
      return Object.freeze({...handle, destroy(){handle.destroy();frame.remove();}});
    } catch (error) { frame.remove(); throw error; }
  }
  globalThis.VisualAidExplorer = Object.freeze({mount});
})();
