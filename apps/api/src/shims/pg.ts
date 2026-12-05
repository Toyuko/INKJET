export class Pool {
  constructor(..._args: unknown[]) {}
  query() {
    return Promise.resolve({ rows: [] });
  }
  end() {
    return Promise.resolve();
  }
}
const pg = { Pool };
export default pg;
