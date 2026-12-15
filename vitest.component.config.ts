import { UNIT_SCOPE, tierConfig } from "./vitest.tier.ts";

export default tierConfig(["tests/component/**/*.test.ts"], UNIT_SCOPE);
