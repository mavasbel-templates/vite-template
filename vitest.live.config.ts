import { WHOLE_SCOPE, tierConfig } from "./vitest.tier.ts";

export default tierConfig(["tests/live/**/*.test.ts"], WHOLE_SCOPE);
