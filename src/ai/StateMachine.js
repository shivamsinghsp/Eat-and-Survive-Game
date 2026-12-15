/**
 * Reusable finite state machine.
 * states: { NAME: { enter?(owner, sm), update?(owner, dt, sm), exit?(owner, sm), think?(owner, ctx, sm) } }
 * `think` is the throttled decision step (transitions); `update` runs every fixed step (movement).
 */
export class StateMachine {
  constructor(owner, states, initial) {
    this.owner = owner;
    this.states = states;
    this.current = null;
    this.currentName = null;
    this.previousName = null;
    this.time = 0;
    if (initial) this.change(initial);
  }
  change(name) {
    if (name === this.currentName) return false;
    const next = this.states[name];
    if (!next) throw new Error(`StateMachine: unknown state "${name}"`);
    if (this.current?.exit) this.current.exit(this.owner, this);
    this.previousName = this.currentName;
    this.currentName = name;
    this.current = next;
    this.time = 0;
    if (this.owner) this.owner.state = name;
    if (next.enter) next.enter(this.owner, this);
    return true;
  }
  think(ctx) {
    if (this.current?.think) this.current.think(this.owner, ctx, this);
  }
  update(dt, ctx) {
    this.time += dt;
    if (this.current?.update) this.current.update(this.owner, dt, ctx, this);
  }
  is(name) {
    return this.currentName === name;
  }
}
