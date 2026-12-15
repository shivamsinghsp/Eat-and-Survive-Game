// Generic object pool: avoids per-frame allocation for particles, floating text, AI scratch data.
export class ObjectPool {
  constructor(factory, reset = null, initial = 0) {
    this.factory = factory;
    this.reset = reset;
    this.free = [];
    this.created = 0;
    for (let i = 0; i < initial; i++) this.free.push(this._create());
  }
  _create() {
    this.created++;
    return this.factory();
  }
  acquire() {
    return this.free.length ? this.free.pop() : this._create();
  }
  release(obj) {
    if (this.reset) this.reset(obj);
    this.free.push(obj);
  }
  get available() {
    return this.free.length;
  }
}

/** Pool keyed by string (e.g. creature definition id -> 3D views). */
export class KeyedPool {
  constructor(factory, maxPerKey = 16) {
    this.factory = factory;
    this.maxPerKey = maxPerKey;
    this.map = new Map();
  }
  acquire(key) {
    const list = this.map.get(key);
    if (list && list.length) return list.pop();
    return this.factory(key);
  }
  /** Returns false if the pool is full and the caller should dispose the object. */
  release(key, obj) {
    let list = this.map.get(key);
    if (!list) this.map.set(key, (list = []));
    if (list.length >= this.maxPerKey) return false;
    list.push(obj);
    return true;
  }
  drain(disposeFn) {
    for (const list of this.map.values()) for (const o of list) disposeFn(o);
    this.map.clear();
  }
}
