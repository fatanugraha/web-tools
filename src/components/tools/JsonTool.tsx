import { ArrowDownAZ, Check, Clipboard, Minimize2, WrapText } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import JsonEditor from "@/components/tools/JsonEditor";
import { lintJson } from "@/lib/jsonLint";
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

type JsonToolProps = {
  title?: string;
};

export default function JsonTool({ title = "JSON Formatter" }: JsonToolProps) {
  const [input, setInput] = useState(sampleJson);
  const [output, setOutput] = useState("");
  const [mode, setMode] = useState<"format" | "minify">("format");
  const [indent, setIndent] = useState(2);
  const [sortKeys, setSortKeys] = useState(false);
  const [wrapText, setWrapText] = useState(true);
  const [error, setError] = useState("");
  const [isProcessing, setIsProcessing] = useState(true);
  const [copied, setCopied] = useState(false);

  const diagnostics = useMemo(() => lintJson(input), [input]);

  useEffect(() => {
    let isCurrent = true;

    if (diagnostics.length > 0) {
      setOutput("");
      setError(`${diagnostics.length} JSON ${diagnostics.length === 1 ? "issue" : "issues"}`);
      setIsProcessing(false);
      return () => {
        isCurrent = false;
      };
    }

    setIsProcessing(true);
    transformJsonWithWasm(input, { mode, indent, sortKeys })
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
  }, [input, indent, mode, sortKeys, diagnostics]);

  const stats = useMemo(
    () => ({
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

  const statusText = isProcessing ? "Processing" : error || "Valid JSON";
  const statusClassName = error
    ? "stats-status is-error"
    : isProcessing
      ? "stats-status"
      : "stats-status is-valid";

  return (
    <div className="tool-panel json-tool-panel">
      <div className="toolbar json-toolbar" aria-label="JSON controls">
        <h1 className="json-tool-title">{title}</h1>
        <div className="toolbar-group" aria-label="Output mode controls">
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
          {mode === "format" && (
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
          )}
          <label className="toggle">
            <input
              type="checkbox"
              checked={sortKeys}
              onChange={(event) => setSortKeys(event.target.checked)}
            />
            <ArrowDownAZ size={16} aria-hidden="true" />
            Sort keys
          </label>
        </div>

        <div className="toolbar-group toolbar-view" aria-label="Editor view controls">
          <label className="toggle">
            <input
              type="checkbox"
              checked={wrapText}
              onChange={(event) => setWrapText(event.target.checked)}
            />
            <WrapText size={16} aria-hidden="true" />
            Wrap
          </label>
        </div>
      </div>

      <div className="editor-grid">
        <div className="editor-field editor-field-input">
          <div className="editor-field-header">
            <span>Input</span>
            <div
              className="stats"
              aria-label={`${stats.lines} lines, ${stats.bytes} bytes, ${statusText}`}
            >
              <span className="stats-item">{stats.lines} lines</span>
              <span className="stats-item">{stats.bytes} bytes</span>
              <span className={`stats-item ${statusClassName}`}>{statusText}</span>
            </div>
          </div>
          <JsonEditor value={input} label="Input" wrap={wrapText} onChange={setInput} />
        </div>

        <div className="editor-field editor-field-output">
          <div className="editor-field-header">
            <span>Output</span>
            <div className="editor-header-actions">
              <button
                type="button"
                className="ghost-button editor-action"
                disabled={!output}
                onClick={copyOutput}
              >
                {copied ? (
                  <Check size={16} aria-hidden="true" />
                ) : (
                  <Clipboard size={16} aria-hidden="true" />
                )}
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
          </div>
          <JsonEditor value={output} label="Output" wrap={wrapText} readOnly />
        </div>
      </div>

    </div>
  );
}
