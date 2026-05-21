import {
  ArrowDownAZ,
  Check,
  Clipboard,
  Download,
  FileUp,
  Menu,
  Minimize2,
  Moon,
  Sun,
  WrapText
} from "lucide-react";
import { type ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import JsonEditor from "@/components/tools/JsonEditor";
import { lintJson } from "@/lib/jsonLint";
import { transformJsonWithWasm } from "@/lib/jsonWasm";

const sampleJson = JSON.stringify(
  {
    project: "dev-browser-tools",
    pages: ["json"],
    staticOutput: true
  },
  null,
  2
);
const themeStorageKey = "web-tools-theme";

type Theme = "light" | "dark";

function getByteLength(value: string) {
  return new TextEncoder().encode(value).length;
}

type JsonToolProps = {
  title?: string;
};

type SaveFilePicker = (options: {
  suggestedName: string;
  types: Array<{
    description: string;
    accept: Record<string, string[]>;
  }>;
}) => Promise<{
  createWritable: () => Promise<{
    write: (data: Blob) => Promise<void>;
    close: () => Promise<void>;
  }>;
}>;

type WindowWithSaveFilePicker = Window &
  typeof globalThis & {
    showSaveFilePicker?: SaveFilePicker;
  };

export default function JsonTool({ title = "JSON Formatter" }: JsonToolProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [input, setInput] = useState(sampleJson);
  const [output, setOutput] = useState("");
  const [mode, setMode] = useState<"format" | "minify">("format");
  const [indent, setIndent] = useState(2);
  const [sortKeys, setSortKeys] = useState(false);
  const [wrapText, setWrapText] = useState(true);
  const [error, setError] = useState("");
  const [isProcessing, setIsProcessing] = useState(true);
  const [copied, setCopied] = useState(false);
  const [theme, setTheme] = useState<Theme>("light");
  const [isThemeReady, setIsThemeReady] = useState(false);

  const diagnostics = useMemo(() => lintJson(input), [input]);

  useEffect(() => {
    const currentTheme = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
    setTheme(currentTheme);
    setIsThemeReady(true);
  }, []);

  useEffect(() => {
    if (!isThemeReady) return;

    document.documentElement.dataset.theme = theme;
    localStorage.setItem(themeStorageKey, theme);
  }, [theme, isThemeReady]);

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

  async function loadInputFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;

    try {
      setInput(await file.text());
    } catch {
      setError("Unable to read file");
    } finally {
      event.currentTarget.value = "";
    }
  }

  function downloadOutputBlob(blob: Blob, fileName: string) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  async function saveOutputFile() {
    if (!output) return;

    const defaultName = mode === "minify" ? "minified.json" : "formatted.json";
    const blob = new Blob([output], { type: "application/json" });
    const saveFilePicker = (window as WindowWithSaveFilePicker).showSaveFilePicker;

    if (saveFilePicker) {
      try {
        const fileHandle = await saveFilePicker({
          suggestedName: defaultName,
          types: [
            {
              description: "JSON file",
              accept: { "application/json": [".json"] }
            }
          ]
        });
        const writable = await fileHandle.createWritable();
        await writable.write(blob);
        await writable.close();
        return;
      } catch (caught) {
        if (caught instanceof DOMException && caught.name === "AbortError") return;
      }
    }

    const fileName = window.prompt("Save output as", defaultName)?.trim();
    if (!fileName) return;
    downloadOutputBlob(blob, fileName);
  }

  const statusText = isProcessing ? "Processing" : error || "Valid JSON";
  const statusClassName = error
    ? "stats-status is-error"
    : isProcessing
      ? "stats-status"
      : "stats-status is-valid";
  const sharedEditorProps = {
    wrap: wrapText
  };
  const nextTheme = theme === "dark" ? "light" : "dark";

  return (
    <div className="tool-panel json-tool-panel">
      <div className="toolbar json-toolbar" aria-label="JSON controls">
        <button
          type="button"
          className="icon-button json-sidebar-toggle"
          title="Open sidebar"
          aria-label="Open sidebar"
          aria-expanded="false"
          aria-controls="tool-navigation"
          data-sidebar-toggle
          data-sidebar-collapsed-label="Open sidebar"
          data-sidebar-expanded-label="Close sidebar"
        >
          <Menu size={16} aria-hidden="true" />
        </button>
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

        <div className="toolbar-group toolbar-theme" aria-label="Theme controls">
          <button
            type="button"
            className="icon-button theme-toggle"
            title={`Switch to ${nextTheme} mode`}
            aria-label={`Switch to ${nextTheme} mode`}
            onClick={() => setTheme(nextTheme)}
          >
            {theme === "dark" ? (
              <Sun size={15} aria-hidden="true" />
            ) : (
              <Moon size={15} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <div className="editor-grid">
        <div className="editor-field editor-field-input">
          <div className="editor-field-header">
            <div className="editor-header-main">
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
            <div className="editor-header-actions">
              <input
                ref={fileInputRef}
                className="visually-hidden"
                data-testid="json-file-input"
                type="file"
                accept=".json,application/json,text/json,text/plain"
                onChange={loadInputFile}
              />
              <button
                type="button"
                className="ghost-button editor-action"
                title="Open JSON file"
                aria-label="Open JSON file"
                onClick={() => fileInputRef.current?.click()}
              >
                <FileUp size={15} aria-hidden="true" />
                Open
              </button>
            </div>
          </div>
          <JsonEditor {...sharedEditorProps} value={input} label="Input" onChange={setInput} />
        </div>

        <div className="editor-field editor-field-output">
          <div className="editor-field-header">
            <span>Output</span>
            <div className="editor-header-actions">
              <button
                type="button"
                className="ghost-button editor-action"
                title="Save JSON output"
                aria-label="Save JSON output"
                disabled={!output}
                onClick={saveOutputFile}
              >
                <Download size={15} aria-hidden="true" />
                Save
              </button>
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
          <JsonEditor {...sharedEditorProps} value={output} label="Output" readOnly />
        </div>
      </div>

    </div>
  );
}
