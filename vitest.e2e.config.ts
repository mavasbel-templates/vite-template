import { WHOLE_SCOPE, tierConfig } from "./vitest.tier.ts";

export default tierConfig(["tests/e2e/**/*.test.ts"], WHOLE_SCOPE);
