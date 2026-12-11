import { indentWithTab } from "@codemirror/commands";
import { classHighlighter, highlightCode } from "@lezer/highlight";
import { python, pythonLanguage } from "@codemirror/lang-python";
import { indentUnit } from "@codemirror/language";
import { EditorState, RangeSetBuilder } from "@codemirror/state";
import { oneDark } from "@codemirror/theme-one-dark";
import { Decoration, EditorView, ViewPlugin, keymap } from "@codemirror/view";
import { basicSetup } from "codemirror";

// When lines wrap, continuation rows start one indent level past the line's
// own indentation, so a wrapped call never reads as a new, dedented line.
function hangingIndents(view) {
  const builder = new RangeSetBuilder();
  for (const { from, to } of view.visibleRanges) {
    for (let pos = from; pos <= to;) {
      const line = view.state.doc.lineAt(pos);
      const hang = /^ */.exec(line.text)[0].length + 4;
      builder.add(line.from, line.from, Decoration.line({ attributes: { style: `padding-left:calc(${hang}ch + 6px);text-indent:-${hang}ch` } }));
      pos = line.to + 1;
    }
  }
  return builder.finish();
}
const hangingIndent = ViewPlugin.fromClass(class {
  constructor(view) { this.decorations = hangingIndents(view); }
  update(update) { if (update.docChanged || update.viewportChanged) this.decorations = hangingIndents(update.view); }
}, { decorations: (plugin) => plugin.decorations });

export function mountProgramEditor(parent, source, onEdit, onRun, {wrap=false}={}) {
  const extensions = [
    keymap.of([{ key: "Mod-Enter", run: () => { onRun(); return true; } }, indentWithTab]),
    EditorView.domEventObservers({
      keydown(event, view) {
        // Let Tab leave the editor even when Escape closes an editor panel or selection.
        if (event.key === "Escape") view.setTabFocusMode(2000);
      },
    }),
    basicSetup,
    ...(wrap?[EditorView.lineWrapping, hangingIndent]:[]),
    python(),
    oneDark,
    indentUnit.of("    "),
    EditorState.tabSize.of(4),
    EditorView.contentAttributes.of({
      tabindex: "0",
      "aria-label": "Python program source",
      "aria-describedby": "editor-shortcuts",
    }),
    EditorView.updateListener.of(({ docChanged }) => {
      if (docChanged) onEdit();
    }),
  ];
  const createState = (doc) => EditorState.create({ doc, extensions });
  const view = new EditorView({ parent, state: createState(source) });

  return {
    get source() {
      return view.state.doc.toString();
    },
    reveal(source, { align = "nearest", after } = {}) {
      const program = view.state.doc.toString();
      const start = after === undefined ? 0 : program.indexOf(after);
      if (start === -1) return false;
      const index = program.indexOf(source, start);
      if (index === -1) return false;
      view.dispatch({
        selection: { anchor: index, head: index + source.length },
        effects: EditorView.scrollIntoView(index, { y: align }),
      });
      view.focus();
      return true;
    },
    reset(source, { focus = true } = {}) {
      view.setState(createState(source));
      if (focus) view.focus();
    },
    replace(source) {
      view.dispatch({changes:{from:0,to:view.state.doc.length,insert:source}});
      view.focus();
    },
    destroy() {
      view.destroy();
    },
  };
}


// Keep the worked example on the same Python parser as the editable program.
export function renderPythonLines(program, parent) {
  const lines = [];
  function nextLine() {
    const line = document.createElement("span");
    line.className = "worked-line";
    const gutter = document.createElement("span");
    gutter.className = "worked-line-number";
    gutter.setAttribute("aria-hidden", "true");
    gutter.dataset.line = String(lines.length + 1);
    line.append(gutter);
    lines.push(line);
    parent.append(line);
  }
  nextLine();
  const source = program.replace(/\n$/, "");
  highlightCode(source, pythonLanguage.parser.parse(source), classHighlighter, (text, classes) => {
    const line = lines.at(-1);
    if (!classes) {
      line.append(text);
      return;
    }
    const token = document.createElement("span");
    token.className = classes;
    token.textContent = text;
    line.append(token);
  }, () => {
    parent.append("\n");
    nextLine();
  });
  return lines;
}
