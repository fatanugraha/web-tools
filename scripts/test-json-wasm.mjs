import { readFile } from "node:fs/promises";

const bytes = await readFile(new URL("../public/wasm/json_tools.wasm", import.meta.url));
const { instance } = await WebAssembly.instantiate(bytes, {});
const wasm = instance.exports;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function run(input, mode = 0, indent = 2) {
  const inputBytes = encoder.encode(input);
  const ptr = wasm.alloc(inputBytes.length);
  new Uint8Array(wasm.memory.buffer, ptr, inputBytes.length).set(inputBytes);
  wasm.transform_json(ptr, inputBytes.length, mode, indent);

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
const invalid = run(`{"value":01}`);

if (!formatted.ok) throw new Error(formatted.output);
if (!formatted.output.includes(largeInteger)) throw new Error("large integer was not preserved");
if (!minified.ok) throw new Error(minified.output);
if (minified.output !== `{"value":${largeInteger},"array":[true,null,"x"]}`) {
  throw new Error(`unexpected minified output: ${minified.output}`);
}
if (invalid.ok) throw new Error("invalid number was accepted");

console.log("json wasm tests passed");
