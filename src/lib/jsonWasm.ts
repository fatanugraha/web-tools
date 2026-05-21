type JsonMode = "format" | "minify";

type JsonWasmExports = {
  memory: WebAssembly.Memory;
  alloc(size: number): number;
  free(ptr: number, size: number): void;
  clear_result(): void;
  result_ptr(): number;
  result_len(): number;
  result_is_error(): number;
  transform_json(
    inputPtr: number,
    inputLen: number,
    mode: number,
    indent: number,
    sortKeys: number
  ): number;
};

export type JsonTransformOptions = {
  mode: JsonMode;
  indent: number;
  sortKeys: boolean;
};

export type JsonTransformResult = {
  ok: boolean;
  output: string;
};

const encoder = new TextEncoder();
const decoder = new TextDecoder();

let exportsPromise: Promise<JsonWasmExports> | null = null;

async function instantiateJsonWasm() {
  const baseUrl = import.meta.env.BASE_URL.replace(/\/$/, "");
  const source = `${baseUrl}/wasm/json_tools.wasm`;

  if ("instantiateStreaming" in WebAssembly) {
    try {
      const result = await WebAssembly.instantiateStreaming(fetch(source), {});
      return result.instance.exports as JsonWasmExports;
    } catch {
      // Some static hosts do not serve application/wasm; fall back to bytes.
    }
  }

  const response = await fetch(source);
  const bytes = await response.arrayBuffer();
  const result = await WebAssembly.instantiate(bytes, {});
  return result.instance.exports as JsonWasmExports;
}

function getJsonWasm() {
  exportsPromise ??= instantiateJsonWasm();
  return exportsPromise;
}

export async function transformJsonWithWasm(
  input: string,
  options: JsonTransformOptions
): Promise<JsonTransformResult> {
  const wasm = await getJsonWasm();
  const inputBytes = encoder.encode(input);
  const inputPtr = wasm.alloc(inputBytes.length);

  if (inputPtr === 0) {
    return { ok: false, output: "Unable to allocate WASM input memory" };
  }

  try {
    new Uint8Array(wasm.memory.buffer, inputPtr, inputBytes.length).set(inputBytes);

    wasm.transform_json(
      inputPtr,
      inputBytes.length,
      options.mode === "minify" ? 1 : 0,
      options.indent,
      options.sortKeys ? 1 : 0
    );

    const outputPtr = wasm.result_ptr();
    const outputLen = wasm.result_len();
    const output = decoder.decode(new Uint8Array(wasm.memory.buffer, outputPtr, outputLen));
    const ok = wasm.result_is_error() === 0;
    wasm.clear_result();

    return { ok, output };
  } finally {
    wasm.free(inputPtr, inputBytes.length);
  }
}
