import { indentLess, indentSelection } from "@codemirror/commands";
import { json } from "@codemirror/lang-json";
import { HighlightStyle, indentOnInput, indentUnit, syntaxHighlighting } from "@codemirror/language";
import { type Diagnostic, forceLinting, lintGutter, linter } from "@codemirror/lint";
import { Compartment, EditorState } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { indentationMarkers } from "@replit/codemirror-indentation-markers";
import { basicSetup } from "codemirror";
import { useEffect, useRef } from "react";
import { lintJson } from "@/lib/jsonLint";

type JsonEditorProps = {
  value: string;
  label: string;
  wrap: boolean;
  readOnly?: boolean;
  onChange?: (value: string) => void;
};

const jsonHighlightStyle = HighlightStyle.define([
  { tag: tags.propertyName, color: "var(--syntax-key)" },
  { tag: tags.string, color: "var(--syntax-string)" },
  { tag: tags.number, color: "var(--syntax-number)" },
  { tag: [tags.bool, tags.null], color: "var(--syntax-literal)", fontWeight: "600" },
  { tag: [tags.punctuation, tags.brace, tags.squareBracket], color: "var(--syntax-punctuation)" }
]);

function jsonDiagnostics(view: EditorView): Diagnostic[] {
  const documentText = view.state.doc.toString();
  const documentLength = documentText.length;

  return lintJson(documentText).map((diagnostic) => {
    const from = Math.min(diagnostic.offset, documentLength);
    const rawTo =
      diagnostic.length > 0 ? diagnostic.offset + diagnostic.length : diagnostic.offset + 1;
    const to = Math.max(from, Math.min(rawTo, documentLength));

    return {
      from,
      to,
      severity: "error",
      source: "JSON",
      message: `${diagnostic.message}\n${diagnostic.explanation}`
    };
  });
}

function editorAppearance(wrap: boolean, readOnly: boolean) {
  return [
    ...(wrap ? [EditorView.lineWrapping] : []),
    EditorView.editorAttributes.of({
      class: [readOnly ? "is-readonly" : "", wrap ? "is-wrapped" : "is-nowrap"]
        .filter(Boolean)
        .join(" ")
    })
  ];
}

export default function JsonEditor({
  value,
  label,
  wrap,
  readOnly = false,
  onChange
}: JsonEditorProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const appearanceCompartmentRef = useRef(new Compartment());
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    if (!hostRef.current) return;

    const view = new EditorView({
      parent: hostRef.current,
      state: EditorState.create({
        doc: value,
        extensions: [
          basicSetup,
          json(),
          syntaxHighlighting(jsonHighlightStyle),
          indentUnit.of("  "),
          indentOnInput(),
          keymap.of([
            { key: "Tab", run: indentSelection },
            { key: "Shift-Tab", run: indentLess }
          ]),
          appearanceCompartmentRef.current.of(editorAppearance(wrap, readOnly)),
          indentationMarkers({
            markerType: "codeOnly",
            highlightActiveBlock: false,
            colors: {
              light: "#d7dde7"
            }
          }),
          EditorState.readOnly.of(readOnly),
          EditorView.editable.of(true),
          EditorView.contentAttributes.of({
            "aria-label": label,
            "aria-multiline": "true",
            "aria-readonly": String(readOnly)
          }),
          ...(readOnly
            ? []
            : [
                lintGutter(),
                linter(jsonDiagnostics, { delay: 100 }),
                EditorView.updateListener.of((update) => {
                  if (!update.docChanged) return;
                  onChangeRef.current?.(update.state.doc.toString());
                })
              ])
        ]
      })
    });

    viewRef.current = view;
    if (!readOnly) forceLinting(view);

    return () => {
      view.destroy();
      viewRef.current = null;
    };
  }, [label, readOnly]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: appearanceCompartmentRef.current.reconfigure(editorAppearance(wrap, readOnly))
    });
  }, [wrap, readOnly]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;

    const currentValue = view.state.doc.toString();
    if (currentValue === value) return;

    view.dispatch({
      changes: {
        from: 0,
        to: currentValue.length,
        insert: value
      }
    });
    if (!readOnly) forceLinting(view);
  }, [value, readOnly]);

  return <div className="json-editor" ref={hostRef} />;
}
