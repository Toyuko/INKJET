import * as schema from "./schema/index";

export * as schema from "./schema/index";
export { schema as tables };

export { createNeonHttpDb, type NeonHttpDb } from "./neon";
export { createDb, type Db } from "./node";

/** Schema-only re-export for edge bundles that must not pull `pg`. */
export { schema as schemaOnly };
