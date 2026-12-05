const api = {
  get: async () => null as string | null,
  set: async () => "OK" as const,
  incr: async () => 1,
  expire: async () => 1,
  duplicate() {
    return this;
  },
  on() {
    return this;
  },
  connect: async () => undefined,
  disconnect: () => undefined,
};

export default class IORedis {
  constructor(..._args: unknown[]) {
    Object.assign(this, api);
  }
}
