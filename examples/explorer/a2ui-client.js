// Build entry for the optional offline notebook. Never process writer-supplied A2UI.
import { A2uiLitElement, A2uiSurface } from '@a2ui/lit';
import { Catalog, MessageProcessor } from '@a2ui/web_core';
import { A2uiButton, A2uiColumn, A2uiText } from '@a2ui/web_core/catalogs/basic/v1';
import { html } from 'lit';
import { z } from 'zod';

const version = '1.0';
const surfaceId = 'notebook-aid';
const returnAction = 'return-to-passage';
const bindings = new WeakMap();
const api = {name:'VisualAid', schema:z.object({revision:z.string().min(1)}).strict()};
class VisualAidElement extends A2uiLitElement {
  api = api;
  render() { return html`<div class="va-projection"></div>`; }
  updated(changes) {
    super.updated(changes);
    const revision = this.controller?.props?.revision;
    if (revision === undefined || this.view) return;
    const binding = bindings.get(this.closest('a2ui-surface'));
    if (!binding) return;
    try {
      if (revision !== binding.projection.spec.revision) throw new Error('Wrong revision for this surface.');
      this.view = globalThis.VisualAidExplorer.mount(this.querySelector('.va-projection'),binding.projection,binding.options);
      binding.attach(this.view);
    } catch (error) { binding.fail(error); }
  }
  disconnectedCallback() {
    this.view?.destroy();
    this.view = undefined;
    super.disconnectedCallback();
  }
}

const components = [A2uiColumn,A2uiButton,A2uiText,{...api,tagName:'va-a2ui-projection',element:VisualAidElement}];
// Register only the needed components; no media, generic form or catalog functions.
const catalog = new Catalog('https://visualaid.invalid/catalogs/notebook/v1',version,components);
const registrations = components.map(({name,tagName})=>({name,tagName}));

function mount(target, projection, {style,state,onTraffic,onReturn}) {
  const element = new A2uiSurface();
  const messages = [
    {version,createSurface:{surfaceId,catalogId:catalog.id}},
    {version,updateComponents:{surfaceId,components:[
      {id:'root',component:'Column',children:['aid','return']},
      {id:'aid',component:'VisualAid',revision:projection.spec.revision},
      {id:'return',component:'Button',child:'returnLabel',action:{event:{name:returnAction}}},
      {id:'returnLabel',component:'Text',text:'Return to passage'}
    ]}}
  ];
  let inner, disposed = false, lastAction = null, processed = [], attach, fail;
  const ready = new Promise((resolve,reject)=>{attach=resolve;fail=reject;});
  const timer = setTimeout(()=>fail(new Error('A2UI did not mount the VisualAid component.')),3000);
  // On early close, settle ready without applying anything to the next surface.
  const settle = callback => value => {clearTimeout(timer);callback(value);};
  const finish = settle(attach), reject = settle(fail);
  const processor = new MessageProcessor([catalog],undefined,{version,validationConfig:{},unifiedOutbound:true,
    outboundListener(message) {
      if (disposed || message.version!==version || message.action?.name!==returnAction ||
          message.action.surfaceId!==surfaceId || message.action.sourceComponentId!=='return') return;
      lastAction = message;
      onTraffic({messages:processed,lastAction});
      onReturn();
    }
  });
  bindings.set(element,{projection,options:{style,...(state?{state}:{})},attach(view){inner=view;finish();},fail:reject});
  try {
    processor.onSurfaceCreated(surface=>{element.surface=surface;});
    processor.processMessages(messages);
    processed = messages;
    target.append(element);
    onTraffic({messages:processed,lastAction});
  } catch (error) { reject(error); }
  return {
    ready,
    snapshot:()=>inner?.snapshot() ?? state,
    destroy() {
      if (disposed) return;
      disposed=true;
      finish();
      bindings.delete(element);
      element.remove(); // The registered component releases its VisualAid handle here.
      const deletion = {version,deleteSurface:{surfaceId}};
      try {
        if (element.surface) {
          processor.processMessages([deletion]);
          onTraffic({messages:[...processed,deletion],lastAction});
        }
      } finally {processor.dispose();}
    }
  };
}

globalThis.VisualAidA2ui = Object.freeze({mount,version,catalogId:catalog.id,registrations});
