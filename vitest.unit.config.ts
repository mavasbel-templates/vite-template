import { UNIT_SCOPE, tierConfig } from "./vitest.tier.ts";

export default tierConfig(["tests/unit/**/*.test.ts"], UNIT_SCOPE);
