/* Host persistence protocol. No built-in storage, scheduler or network. */
(() => {
  'use strict';
  const canonical = value => JSON.stringify(value, (_, v) => v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map(k => [k,v[k]])) : v);
  function jsonSnapshot(input) {
    let budget=30000;
    function copy(v,depth) {
      if (--budget<0 || depth>32) throw new TypeError('Record exceeds bounds.');
      if (v===null || typeof v==='boolean' || typeof v==='string' || Number.isFinite(v)) return v;
      if (!v || typeof v!=='object') throw new TypeError('Expected JSON data.');
      const arr=Array.isArray(v), proto=Object.getPrototypeOf(v), keys=Reflect.ownKeys(v).filter(k=>!arr||k!=='length');
      if (arr ? proto!==Array.prototype || keys.length!==v.length : ![Object.prototype,null].includes(proto)) throw new TypeError('Expected JSON data.');
      const entries=keys.map((k,i)=>{
        const d=Object.getOwnPropertyDescriptor(v,k);
        if (typeof k!=='string' || !d.enumerable || !Object.hasOwn(d,'value') || (arr && k!==String(i))) throw new TypeError('Expected data property.');
        return [k,copy(d.value,depth+1)];
      });
      return arr ? entries.map(([,x])=>x) : Object.fromEntries(entries);
    }
    return copy(input,0);
  }
  const token = t => typeof t === 'string' && t.length > 0 && t.length <= 200;
  const failure = (code, message) => ({ok:false,code,message});
  async function readStored(store, key) {
    try {
      if (typeof key !== 'string' || !key || typeof store?.read !== 'function') return failure('read-failed','A host store and scope key are required.');
      const record = jsonSnapshot(await store.read(key));
      if (record === null) return {ok:true,record:null};
      if (!token(record?.token) || !Object.hasOwn(record,'value') || record.value == null) return failure('invalid-record','The store returned an invalid token or value.');
      if (Object.keys(record).length !== 2) return failure('invalid-record','Expected only the version token and JSON value.');
      return {ok:true,record};
    } catch { return failure('read-failed','The host store could not be read.'); }
  }
  async function writeStored(store, key, expectedToken, value) {
    if (typeof key !== 'string' || !key || typeof store?.compareAndSwap !== 'function' || (expectedToken !== null && !token(expectedToken))) return failure('write-failed','A store, scope key and exact expected token (null for new) are required.');
    let expected;
    try {
      expected = canonical(jsonSnapshot(value));
      if (expected === undefined || value == null) return failure('write-failed','Supply a non-null JSON record.');
      const r = await store.compareAndSwap(key,expectedToken,JSON.parse(expected));
      if (r?.status === 'conflict') return failure('stale-write','The stored version changed; read it back before retrying.');
      if (r?.status !== 'written' || !token(r.token) || expectedToken === r.token) return failure('unconfirmed-write','The store did not confirm a new version. Reconcile before retrying.');
      const check = await readStored(store,key);
      if (!check.ok || check.record?.token !== r.token || canonical(check.record.value) !== expected) return failure('unconfirmed-write','Readback did not confirm the exact write. Reconcile before retrying.');
      return check;
    } catch { return failure('write-failed','The host write failed. Read back before retrying.'); }
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = {readStored,writeStored};
  else globalThis.VisualAidStoreV2 = Object.freeze({readStored,writeStored});
})();
