/**
 * Parser and negotiation tables shared by the unit and e2e tiers.
 * Values are fake.
 */

export interface EnvFileCase {
  readonly name: string;
  readonly text: string;
  /** Parsed entries, or the 1-based line of the malformed-line error. */
  readonly expected: Readonly<Record<string, string>> | number;
}

export const ENV_FILE_CASES: readonly EnvFileCase[] = [
  { name: "plain pairs", text: "A=1\nB_2=two", expected: { A: "1", B_2: "two" } },
  { name: "comments and blank lines", text: "# c\n\n   \n  # indented\nA=1", expected: { A: "1" } },
  { name: "export prefix", text: "export A=1", expected: { A: "1" } },
  { name: "key starting with export", text: "exportA=1", expected: { exportA: "1" } },
  { name: "quoted values", text: "A=\"x y\"\nB='z'", expected: { A: "x y", B: "z" } },
  { name: "empty values", text: "A=\nB=\"\"\nC=''", expected: { A: "", B: "", C: "" } },
  { name: "first equals splits", text: "A=x=y", expected: { A: "x=y" } },
  { name: "hash inside a value", text: "A=#not-a-comment", expected: { A: "#not-a-comment" } },
  { name: "surrounding whitespace and CRLF", text: "  A=1  \r\n_b=2\r\n", expected: { A: "1", _b: "2" } },
  { name: "no interpolation", text: "A=$B", expected: { A: "$B" } },
  { name: "inner quote kept", text: "A=it's", expected: { A: "it's" } },
  { name: "unterminated double quote", text: "A=\"open", expected: 1 },
  { name: "lone double quote", text: "A=\"", expected: 1 },
  { name: "lone single quote", text: "A='", expected: 1 },
  { name: "mismatched quotes", text: "A='x\"", expected: 1 },
  { name: "missing equals", text: "A=1\nNOEQUALS", expected: 2 },
  { name: "empty key", text: "=v", expected: 1 },
  { name: "key starting with a digit", text: "1A=v", expected: 1 },
  { name: "key with a dash", text: "A-B=v", expected: 1 },
  { name: "key with a space", text: "A B=v", expected: 1 },
  { name: "line number counts blanks", text: "A=1\n\n# c\nbad", expected: 4 },
];

export interface VaultCase {
  readonly name: string;
  readonly text: string;
  /** Names under the allow-list ["app/api", "app/web"], or the error message. */
  readonly expected: readonly string[] | string;
}

const shape = (data: unknown): unknown => ({ data: { data, metadata: { version: 1 } } });

export const VAULT_CASES: readonly VaultCase[] = [
  {
    name: "allowed paths only, every key",
    text: JSON.stringify({ "app/api": shape({ A: "1", B: "2" }), "app/web": shape({ C: "3" }), "ops/x": shape({ D: "4" }) }),
    expected: ["app/api#A", "app/api#B", "app/web#C"],
  },
  { name: "empty object", text: "{}", expected: [] },
  { name: "invalid JSON", text: "{", expected: "secrets file is not valid JSON" },
  { name: "root array", text: "[]", expected: "secrets file must be a JSON object" },
  { name: "root null", text: "null", expected: "secrets file must be a JSON object" },
  { name: "root string", text: '"x"', expected: "secrets file must be a JSON object" },
  { name: "path entry null", text: '{"app/api":null}', expected: "secrets path app/api must contain data.data" },
  { name: "data missing", text: '{"app/api":{}}', expected: "secrets path app/api must contain data.data" },
  { name: "data.data string", text: '{"app/api":{"data":{"data":"x"}}}', expected: "secrets path app/api must contain data.data" },
  { name: "data.data array", text: '{"app/api":{"data":{"data":["x"]}}}', expected: "secrets path app/api must contain data.data" },
  { name: "data.data null", text: '{"app/api":{"data":{"data":null}}}', expected: "secrets path app/api must contain data.data" },
  { name: "non-string value", text: JSON.stringify({ "app/api": shape({ A: 1 }) }), expected: "secret app/api#A must be a string" },
];

/** Available tags for negotiation tests; first entry is the default. */
export const TAGS = ["en", "es", "es-MX", "de-DE", "pt"] as const;

export const NEGOTIATION_CASES: readonly (readonly [readonly string[], string])[] = [
  [[], "en"],
  [["fr"], "en"],
  [[""], "en"],
  [["es_mx.UTF-8"], "es-MX"],
  [["es-MX"], "es-MX"],
  [["ES-mx"], "es-MX"],
  [["es-AR"], "es"],
  [["es_419"], "es"],
  [["de_DE@euro"], "de-DE"],
  [["de-DE.UTF-8@euro"], "de-DE"],
  [["de"], "en"],
  [["pt_BR.UTF-8"], "pt"],
  [["PT"], "pt"],
  [["fr", "es"], "es"],
  [["en-GB", "es"], "en"],
  [["C.UTF-8"], "en"],
];

export const NORMALISATION_CASES: readonly (readonly [string, string])[] = [
  ["es_MX.UTF-8", "es-MX"],
  ["de_DE@euro", "de-DE"],
  ["EN", "en"],
  ["en-us", "en-US"],
  ["es-419", "es-419"],
  ["fr.UTF-8", "fr"],
  ["pt_BR.utf8@x", "pt-BR"],
  ["C", "c"],
  ["", ""],
];
