export class Queue {
  constructor(..._args: unknown[]) {}
  add() {
    return Promise.resolve({ id: "stub" });
  }
}
export class Worker {
  constructor(..._args: unknown[]) {}
}
export default { Queue, Worker };
