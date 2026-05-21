import { Check, Clipboard, Eraser, Minimize2, WrapText } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { transformJsonWithWasm } from "@/lib/jsonWasm";

const sampleJson = JSON.stringify(
  {
    project: "dev-browser-tools",
    pages: ["json", "stock-average"],
    staticOutput: true
  },
  null,
  2
);

function getByteLength(value: string) {
  return new TextEncoder().encode(value).length;
}

export default function JsonTool() {
  const [input, setInput] = useState(sampleJson);
  const [output, setOutput] = useState("");
  const [mode, setMode] = useState<"format" | "minify">("format");
  const [indent, setIndent] = useState(2);
  const [error, setError] = useState("");
  const [isProcessing, setIsProcessing] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let isCurrent = true;

    setIsProcessing(true);
    transformJsonWithWasm(input, { mode, indent })
      .then((result) => {
        if (!isCurrent) return;

        setOutput(result.ok ? result.output : "");
        setError(result.ok ? "" : result.output);
      })
      .catch((caught: unknown) => {
        if (!isCurrent) return;

        setOutput("");
        setError(caught instanceof Error ? caught.message : "Unable to load JSON WASM");
      })
      .finally(() => {
        if (isCurrent) setIsProcessing(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [input, indent, mode]);

  const stats = useMemo(
    () => ({
      chars: input.length,
      lines: input ? input.split(/\r\n|\r|\n/).length : 0,
      bytes: getByteLength(input)
    }),
    [input]
  );

  async function copyOutput() {
    if (!output) return;
    await navigator.clipboard.writeText(output);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1200);
  }

  return (
    <div className="tool-panel">
      <div className="toolbar" aria-label="JSON controls">
        <div className="segmented" aria-label="Output mode">
          <button
            type="button"
            className={mode === "format" ? "is-selected" : ""}
            aria-pressed={mode === "format"}
            onClick={() => setMode("format")}
          >
            <WrapText size={16} aria-hidden="true" />
            Format
          </button>
          <button
            type="button"
            className={mode === "minify" ? "is-selected" : ""}
            aria-pressed={mode === "minify"}
            onClick={() => setMode("minify")}
          >
            <Minimize2 size={16} aria-hidden="true" />
            Minify
          </button>
        </div>

        <label className="field-inline">
          <span>Indent</span>
          <input
            aria-label="Indent size"
            type="number"
            min="0"
            max="8"
            value={indent}
            onChange={(event) => setIndent(Number(event.target.value))}
          />
        </label>

        <button type="button" className="ghost-button" onClick={() => setInput("")}>
          <Eraser size={16} aria-hidden="true" />
          Clear
        </button>
      </div>

      <div className="editor-grid">
        <label className="editor-field">
          <span>Input</span>
          <textarea
            value={input}
            spellCheck={false}
            onChange={(event) => setInput(event.target.value)}
          />
        </label>

        <label className="editor-field">
          <span>Output</span>
          <textarea value={output} readOnly spellCheck={false} />
        </label>
      </div>

      <footer className="tool-footer">
        <div className="stats" aria-label="Input stats">
          <span>{stats.chars} chars</span>
          <span>{stats.lines} lines</span>
          <span>{stats.bytes} bytes</span>
        </div>

        <p className={error ? "status is-error" : "status"}>
          {isProcessing ? "Processing" : error || "Valid JSON · Zig WASM"}
        </p>

        <button
          type="button"
          className="primary-button"
          disabled={!output}
          onClick={copyOutput}
        >
          {copied ? <Check size={16} aria-hidden="true" /> : <Clipboard size={16} aria-hidden="true" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </footer>
    </div>
  );
}
