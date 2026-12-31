export class PriorityQueue {
  private readonly items: { cost: number; state: number }[] = [];

  push(cost: number, state: number): void {
    const items = this.items;
    let index = items.push({ cost, state }) - 1;
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if ((items[parent]?.cost ?? 0) <= cost) break;
      this.swap(index, parent);
      index = parent;
    }
  }

  pop(): { cost: number; state: number } | undefined {
    const items = this.items;
    const top = items[0];
    const last = items.pop();
    if (top === undefined || last === undefined || items.length === 0)
      return top;
    items[0] = last;
    let index = 0;
    for (;;) {
      const costAt = (at: number): number => items[at]?.cost ?? Infinity;
      const left = index * 2 + 1;
      const child = costAt(left + 1) < costAt(left) ? left + 1 : left;
      if (costAt(child) >= costAt(index)) return top;
      this.swap(index, child);
      index = child;
    }
  }

  private swap(a: number, b: number): void {
    const [first, second] = [this.items[a], this.items[b]];
    if (first && second) {
      this.items[a] = second;
      this.items[b] = first;
    }
  }
}
