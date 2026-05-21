import { readFile } from "node:fs/promises";

const bytes = await readFile(new URL("../public/wasm/json_tools.wasm", import.meta.url));
const { instance } = await WebAssembly.instantiate(bytes, {});
const wasm = instance.exports;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function run(input, mode = 0, indent = 2, sortKeys = false) {
  const inputBytes = encoder.encode(input);
  const ptr = wasm.alloc(inputBytes.length);
  new Uint8Array(wasm.memory.buffer, ptr, inputBytes.length).set(inputBytes);
  wasm.transform_json(ptr, inputBytes.length, mode, indent, sortKeys ? 1 : 0);

  const outputPtr = wasm.result_ptr();
  const outputLen = wasm.result_len();
  const output = decoder.decode(new Uint8Array(wasm.memory.buffer, outputPtr, outputLen));
  const ok = wasm.result_is_error() === 0;

  wasm.clear_result();
  wasm.free(ptr, inputBytes.length);
  return { ok, output };
}

const largeInteger = "9007199254740993";
const formatted = run(`{"value":${largeInteger},"array":[true,null,"x"]}`);
const minified = run(formatted.output, 1);
const sortedMinified = run(
  `{"z":${largeInteger},"a":{"c":3,"b":2},"list":[{"y":2,"x":1}]}`,
  1,
  2,
  true
);
const sortedFormatted = run(
  `{"z":${largeInteger},"a":{"c":3,"b":2},"list":[{"y":2,"x":1}]}`,
  0,
  2,
  true
);
const invalid = run(`{"value":01}`);

if (!formatted.ok) throw new Error(formatted.output);
if (!formatted.output.includes(largeInteger)) throw new Error("large integer was not preserved");
if (!minified.ok) throw new Error(minified.output);
if (minified.output !== `{"value":${largeInteger},"array":[true,null,"x"]}`) {
  throw new Error(`unexpected minified output: ${minified.output}`);
}
if (!sortedMinified.ok) throw new Error(sortedMinified.output);
if (
  sortedMinified.output !==
  `{"a":{"b":2,"c":3},"list":[{"x":1,"y":2}],"z":${largeInteger}}`
) {
  throw new Error(`unexpected sorted minified output: ${sortedMinified.output}`);
}
if (!sortedFormatted.ok) throw new Error(sortedFormatted.output);
if (!sortedFormatted.output.includes(`  "a": {\n    "b": 2,\n    "c": 3\n  }`)) {
  throw new Error(`unexpected sorted formatted object: ${sortedFormatted.output}`);
}
if (!sortedFormatted.output.includes(`      "x": 1,\n      "y": 2`)) {
  throw new Error(`unexpected sorted formatted nested object: ${sortedFormatted.output}`);
}
if (!sortedFormatted.output.includes(`"z": ${largeInteger}`)) {
  throw new Error("sorted formatted output did not preserve large integer text");
}
if (invalid.ok) throw new Error("invalid number was accepted");

console.log("json wasm tests passed");
