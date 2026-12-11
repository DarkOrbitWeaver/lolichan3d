export class History<T> {
  private past: T[] = [];
  private future: T[] = [];
  constructor(
    public current: T,
    private readonly limit = 24,
  ) {}
  get canUndo() {
    return this.past.length > 0;
  }
  get canRedo() {
    return this.future.length > 0;
  }
  commit(next: T) {
    if (next === this.current) return;
    this.past.push(this.current);
    if (this.past.length > this.limit) this.past.shift();
    this.current = next;
    this.future = [];
  }
  undo() {
    const p = this.past.pop();
    if (p !== undefined) {
      this.future.push(this.current);
      this.current = p;
    }
    return this.current;
  }
  redo() {
    const n = this.future.pop();
    if (n !== undefined) {
      this.past.push(this.current);
      this.current = n;
    }
    return this.current;
  }
  reset(next: T) {
    this.current = next;
    this.past = [];
    this.future = [];
  }
}
