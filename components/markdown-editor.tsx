"use client";

import {
  useDeferredValue,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  LinearProgress,
  Menu,
  MenuItem,
  Switch,
  TextField,
  Tooltip,
} from "@mui/material";
import {
  ChecklistRounded,
  CodeRounded,
  DataObjectRounded,
  FormatBoldRounded,
  FormatItalicRounded,
  FormatListBulletedRounded,
  FormatListNumberedRounded,
  FormatQuoteRounded,
  FormatUnderlinedRounded,
  FullscreenExitRounded,
  FullscreenRounded,
  HorizontalRuleRounded,
  ImageOutlined,
  LinkRounded,
  RedoRounded,
  StrikethroughSRounded,
  TableChartOutlined,
  UndoRounded,
} from "@mui/icons-material";
import { uploadImage } from "@/app/actions";
import { unwrap } from "@/lib/action-result";
import {
  editableMarkdownImages,
  markdownImageIds,
} from "@/lib/markdown-assets";
import {
  acceptedImageTypes,
  markdownBlock,
  markdownCode,
  markdownImage,
  markdownLimit,
  markdownLink,
  maxImageBytes,
  maxUpdateImages,
  prefixMarkdownLines,
  replaceMarkdown,
  wrapMarkdown,
  type Edit,
  type Selection,
} from "@/lib/markdown-editor";
import { Markdown } from "./markdown";
import { useAppearance } from "./providers";

type Mode = "write" | "preview" | "split";
type Panel =
  | "link"
  | "code"
  | "find"
  | "images"
  | "clear"
  | "preferences"
  | "syntax"
  | "shortcuts"
  | "guide";
type Command = { label: string; run: () => void; disabled?: boolean };
type History = { past: Edit[]; future: Edit[]; typedAt: number };
const table = "| Column 1 | Column 2 |\n| --- | --- |\n| Value | Value |";

export function MarkdownEditor({
  value,
  onChange,
  readOnly,
  saving,
  onUploadChange,
  onSaveDraft,
  draftLabel = "Save draft",
}: {
  value: string;
  onChange: (value: string) => void;
  readOnly: boolean;
  saving: boolean;
  onUploadChange: (active: boolean) => void;
  onSaveDraft: () => void;
  draftLabel?: string;
}) {
  const { dark } = useAppearance();
  const textarea = useRef<HTMLTextAreaElement>(null);
  const importInput = useRef<HTMLInputElement>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const selection = useRef<Selection>({ start: 0, end: 0 });
  const current = useRef(value);
  const history = useRef<History>({ past: [], future: [], typedAt: 0 });
  const [, refreshHistory] = useState(0);
  const [mode, setMode] = useState<Mode>("write");
  const [fullscreen, setFullscreen] = useState(false);
  const [wrap, setWrap] = useState(true);
  const [fontSize, setFontSize] = useState(14);
  const [menu, setMenu] = useState<{
    name: string;
    anchor: HTMLElement;
  } | null>(null);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [first, setFirst] = useState("");
  const [second, setSecond] = useState("");
  const [panelMessage, setPanelMessage] = useState("");
  const [message, setMessage] = useState("");
  const [upload, setUpload] = useState<{
    finished: number;
    total: number;
  } | null>(null);
  const uploading = useRef(false);
  const [imageIndex, setImageIndex] = useState(0);
  const preview = useDeferredValue(value);
  const blocked = readOnly || saving;
  const mutable = !blocked;
  const images = panel === "images" ? editableMarkdownImages(value) : [];
  const image = images[imageIndex];

  useEffect(() => {
    if (current.current === value) return;
    current.current = value;
    history.current = { past: [], future: [], typedAt: 0 };
    selection.current = { start: 0, end: 0 };
    refreshHistory((n) => n + 1);
  }, [value]);

  useEffect(() => {
    try {
      setWrap(localStorage.getItem("vantor-markdown-wrap") !== "off");
      const size = Number(localStorage.getItem("vantor-markdown-size"));
      if ([13, 14, 16, 18].includes(size)) setFontSize(size);
    } catch {
      // Preferences still apply for the open editor.
    }
  }, []);

  function remember(field: HTMLTextAreaElement) {
    selection.current = {
      start: field.selectionStart,
      end: field.selectionEnd,
    };
  }

  function captureSelection() {
    const field = textarea.current;
    if (field && window.document.activeElement === field) remember(field);
  }

  function focusSelection() {
    window.requestAnimationFrame(() => {
      const input = textarea.current;
      if (!input || input.hidden) return;
      input.focus();
      input.setSelectionRange(selection.current.start, selection.current.end);
    });
  }

  function apply(edit: Edit, focus = true) {
    current.current = edit.value;
    selection.current = { start: edit.start, end: edit.end };
    onChange(edit.value);
    refreshHistory((n) => n + 1);
    if (focus) {
      if (mode === "preview") setMode("write");
      focusSelection();
    }
  }

  function commit(edit: Edit, typing = false, focus = true) {
    if (!mutable || edit.value === current.current) return;
    if (edit.value.length > markdownLimit) {
      setMessage("Content can contain up to 100,000 characters.");
      return;
    }
    const now = Date.now();
    const h = history.current;
    if (!typing || !h.typedAt || now - h.typedAt > 700) {
      h.past.push({ value: current.current, ...selection.current });
      if (h.past.length > 60) h.past.shift();
    }
    h.typedAt = typing ? now : 0;
    h.future = [];
    setMessage("");
    apply(edit, focus);
  }

  function moveHistory(direction: "undo" | "redo") {
    if (!mutable) return;
    const h = history.current;
    const from = direction === "undo" ? h.past : h.future;
    const to = direction === "undo" ? h.future : h.past;
    const next = from.pop();
    if (!next) return;
    to.push({ value: current.current, ...selection.current });
    h.typedAt = 0;
    apply(next);
  }

  function wrapText(mark: string) {
    commit(wrapMarkdown(current.current, selection.current, mark));
  }
  function lines(prefix: (index: number) => string, strip?: RegExp) {
    commit(
      prefixMarkdownLines(current.current, selection.current, prefix, strip),
    );
  }
  function block(text: string) {
    commit(markdownBlock(current.current, selection.current, text));
  }
  function selectedText() {
    return current.current.slice(
      selection.current.start,
      selection.current.end,
    );
  }

  function showPanel(next: Panel) {
    setFirst(
      next === "link" ? selectedText() : next === "code" ? "javascript" : "",
    );
    setSecond("");
    setPanelMessage("");
    if (next === "images") {
      const firstImage = editableMarkdownImages(current.current)[0];
      setImageIndex(0);
      setFirst(firstImage?.alt ?? "");
      setSecond(firstImage?.caption ?? "");
    }
    setPanel(next);
  }

  async function clipboard(action: "cut" | "copy" | "paste") {
    try {
      const document = current.current;
      const range = { ...selection.current };
      if (action === "paste") {
        if (navigator.clipboard.read) {
          const items = await navigator.clipboard.read();
          const pictures: File[] = [];
          for (const item of items) {
            const type = item.types.find((value) =>
              acceptedImageTypes.split(",").includes(value),
            );
            if (type)
              pictures.push(
                new File([await item.getType(type)], "Clipboard image", {
                  type,
                }),
              );
          }
          if (pictures.length) {
            await uploadImages(pictures);
            return;
          }
        }
        const text = await navigator.clipboard.readText();
        if (document === current.current)
          commit(replaceMarkdown(document, range, text));
      } else {
        const text = document.slice(range.start, range.end);
        if (!text) {
          setMessage("Select content to " + action + ".");
          return;
        }
        await navigator.clipboard.writeText(text);
        if (action === "cut" && document === current.current)
          commit(replaceMarkdown(document, range, ""));
      }
    } catch {
      setMessage(
        "Clipboard access is unavailable. Use your browser’s keyboard shortcuts in the editor.",
      );
    }
  }

  async function uploadImages(files: File[]) {
    if (!mutable || uploading.current || !files.length) return;
    const available =
      maxUpdateImages - markdownImageIds(current.current).length;
    if (files.length > 5 || files.length > available) {
      setMessage(
        "Add up to five images at once, with no more than 50 per update.",
      );
      return;
    }
    const origin = current.current;
    const cursor = { ...selection.current };
    const inserts: string[] = [];
    const errors: string[] = [];
    uploading.current = true;
    onUploadChange(true);
    setMessage("");
    setUpload({ finished: 0, total: files.length });
    try {
      for (const [index, file] of files.entries()) {
        try {
          if (!file.size || file.size > maxImageBytes)
            throw new Error("Choose an image up to 3 MB.");
          const form = new FormData();
          form.set("file", file);
          const url = await unwrap(uploadImage(form));
          inserts.push(
            markdownImage(
              url,
              file.name.replace(/\.[^.]+$/, "") || "Uploaded image",
              "",
            ),
          );
        } catch (error) {
          errors.push(
            error instanceof Error ? error.message : "Image upload failed.",
          );
        } finally {
          setUpload({ finished: index + 1, total: files.length });
        }
      }
      if (inserts.length) {
        const latest = current.current;
        const offset = latest === origin ? cursor.end : latest.length;
        commit(
          markdownBlock(
            latest,
            { start: offset, end: offset },
            inserts.join("\n\n"),
          ),
        );
      }
      if (errors.length) setMessage([...new Set(errors)].join(" "));
    } finally {
      uploading.current = false;
      setUpload(null);
      onUploadChange(false);
    }
  }

  function exportMarkdown() {
    const href = URL.createObjectURL(
      new Blob([current.current], { type: "text/markdown;charset=utf-8" }),
    );
    const link = window.document.createElement("a");
    link.href = href;
    link.download = "update.md";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(href), 1000);
  }

  function findNext(replace: boolean) {
    if (!first) return;
    const document = current.current;
    const range = selection.current;
    if (replace && document.slice(range.start, range.end) === first) {
      commit(replaceMarkdown(document, range, second), false, false);
      setPanelMessage("Replaced the selected match.");
      return;
    }
    const next = document.indexOf(first, range.end);
    const index = next < 0 ? document.indexOf(first) : next;
    if (index < 0) {
      setPanelMessage("No matches found.");
      return;
    }
    selection.current = { start: index, end: index + first.length };
    const line = document.slice(0, index).split("\n").length;
    setPanelMessage(`Match found on line ${line}. Close to see the selection.`);
  }

  function replaceAll() {
    if (!first) return;
    const parts = current.current.split(first);
    if (parts.length === 1) {
      setPanelMessage("No matches found.");
      return;
    }
    const length =
      current.current.length +
      (parts.length - 1) * (second.length - first.length);
    if (length > markdownLimit) {
      setPanelMessage("The replacement exceeds the content limit.");
      return;
    }
    commit({ value: parts.join(second), start: 0, end: 0 }, false, false);
    setPanelMessage(`Replaced ${parts.length - 1} matches.`);
  }

  function changeWrapping(next: boolean) {
    setWrap(next);
    try {
      localStorage.setItem("vantor-markdown-wrap", next ? "on" : "off");
    } catch {}
  }

  function changeFontSize(next: number) {
    setFontSize(next);
    try {
      localStorage.setItem("vantor-markdown-size", String(next));
    } catch {}
  }

  const command = (
    label: string,
    run: () => void,
    disabled = false,
  ): Command => ({ label, run, disabled });
  const write = (label: string, run: () => void, disabled = false) =>
    command(label, run, blocked || disabled);
  const undo = write(
    "Undo",
    () => moveHistory("undo"),
    !history.current.past.length,
  );
  const redo = write(
    "Redo",
    () => moveHistory("redo"),
    !history.current.future.length,
  );
  const bold = write("Bold", () => wrapText("**"));
  const italic = write("Italic", () => wrapText("*"));
  const underline = write("Underline", () => wrapText("++"));
  const strike = write("Strikethrough", () => wrapText("~~"));
  const unordered = write("Bulleted list", () => lines(() => "- "));
  const ordered = write("Numbered list", () =>
    lines((index) => `${index + 1}. `),
  );
  const tasks = write("Checklist", () => lines(() => "- [ ] "));
  const quote = write("Blockquote", () => lines(() => "> "));
  const callout = write("Callout", () =>
    block(
      `> [!NOTE]\n${(selectedText() || "Your note")
        .split("\n")
        .map((text) => "> " + text)
        .join("\n")}`,
    ),
  );
  const code = write("Inline code", () =>
    commit(markdownCode(current.current, selection.current)),
  );
  const codeBlock = write("Code block", () => showPanel("code"));
  const link = write("Insert link", () => showPanel("link"));
  const insertImage = write(
    "Upload image",
    () => imageInput.current?.click(),
    !!upload,
  );
  const insertTable = write("Insert table", () => block(table));
  const divider = write("Horizontal divider", () => block("---"));
  const headings = Array.from({ length: 6 }, (_, index) =>
    write(`Heading ${index + 1} (H${index + 1})`, () =>
      lines(() => "#".repeat(index + 1) + " ", /^#{1,6}\s+/),
    ),
  );
  const menus: Record<string, Command[]> = {
    File: [
      write(draftLabel, onSaveDraft, !!upload),
      write("Import Markdown", () => importInput.current?.click(), !!upload),
      command("Export Markdown", exportMarkdown),
      write("Clear content", () => showPanel("clear"), !value || !!upload),
    ],
    Edit: [
      undo,
      redo,
      write("Cut", () => void clipboard("cut")),
      command("Copy", () => void clipboard("copy")),
      write("Paste", () => void clipboard("paste"), !!upload),
      command("Find and replace", () => showPanel("find")),
    ],
    View: [
      command("Editor mode", () => {
        setMode("write");
        focusSelection();
      }),
      command("Live preview", () => setMode("preview")),
      command("Split-screen preview", () => setMode("split")),
      command(fullscreen ? "Exit fullscreen" : "Fullscreen", () =>
        setFullscreen(!fullscreen),
      ),
    ],
    Insert: [
      insertImage,
      write("Manage images", () => showPanel("images"), !!upload),
      link,
      insertTable,
      codeBlock,
      divider,
      callout,
    ],
    Format: [
      bold,
      italic,
      underline,
      strike,
      ...headings,
      unordered,
      ordered,
      tasks,
      quote,
      code,
    ],
    Options: [
      command(wrap ? "Turn word wrapping off" : "Turn word wrapping on", () =>
        changeWrapping(!wrap),
      ),
      command("Editor preferences", () => showPanel("preferences")),
    ],
    Help: [
      command("Markdown syntax guide", () => showPanel("syntax")),
      command("Keyboard shortcuts", () => showPanel("shortcuts")),
      command("Editor documentation", () => showPanel("guide")),
    ],
    Headings: headings,
  };

  function keydown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
    remember(event.currentTarget);
    const key = event.key.toLowerCase();
    const action = {
      b: bold,
      i: italic,
      u: underline,
      z: event.shiftKey ? redo : undo,
      y: redo,
    }[key];
    if (key === "s") {
      event.preventDefault();
      if (!blocked && !upload) onSaveDraft();
    } else if (key === "f") {
      event.preventDefault();
      showPanel("find");
    } else if (action) {
      event.preventDefault();
      if (!action.disabled) action.run();
    }
  }

  function tool(item: Command, icon: ReactNode) {
    return (
      <Tooltip title={item.label} key={item.label}>
        <span>
          <IconButton
            type="button"
            size="small"
            aria-label={item.label}
            disabled={item.disabled}
            onMouseDown={(event) => {
              captureSelection();
              event.preventDefault();
            }}
            onClick={() => {
              captureSelection();
              item.run();
            }}
          >
            {icon}
          </IconButton>
        </span>
      </Tooltip>
    );
  }

  const surface = (
    <div
      className={`markdown-editor${fullscreen ? " markdown-editor-fullscreen" : ""}`}
    >
      <div className="markdown-editor-menubar">
        <div
          className="markdown-editor-menus"
          aria-label="Markdown editor menus"
        >
          {Object.keys(menus)
            .filter((name) => name !== "Headings")
            .map((name) => (
              <Button
                type="button"
                size="small"
                key={name}
                aria-haspopup="menu"
                aria-expanded={menu?.name === name ? true : undefined}
                onMouseDown={captureSelection}
                onClick={(event) => {
                  captureSelection();
                  setMenu({ name, anchor: event.currentTarget });
                }}
              >
                {name}
              </Button>
            ))}
        </div>
        {tool(
          command(fullscreen ? "Exit fullscreen" : "Fullscreen", () =>
            setFullscreen(!fullscreen),
          ),
          fullscreen ? <FullscreenExitRounded /> : <FullscreenRounded />,
        )}
      </div>
      <div
        className="markdown-editor-toolbar"
        role="group"
        aria-label="Markdown formatting"
      >
        <div>
          {tool(undo, <UndoRounded />)}
          {tool(redo, <RedoRounded />)}
        </div>
        <div>
          <Button
            type="button"
            size="small"
            disabled={blocked}
            aria-haspopup="menu"
            aria-expanded={menu?.name === "Headings" ? true : undefined}
            onMouseDown={captureSelection}
            onClick={(event) => {
              captureSelection();
              setMenu({ name: "Headings", anchor: event.currentTarget });
            }}
          >
            Heading
          </Button>
          {tool(bold, <FormatBoldRounded />)}
          {tool(italic, <FormatItalicRounded />)}
          {tool(underline, <FormatUnderlinedRounded />)}
          {tool(strike, <StrikethroughSRounded />)}
        </div>
        <div>
          {tool(unordered, <FormatListBulletedRounded />)}
          {tool(ordered, <FormatListNumberedRounded />)}
          {tool(tasks, <ChecklistRounded />)}
          {tool(quote, <FormatQuoteRounded />)}
          {tool(callout, <span aria-hidden>!</span>)}
        </div>
        <div>
          {tool(link, <LinkRounded />)}
          {tool(insertImage, <ImageOutlined />)}
          {tool(code, <CodeRounded />)}
          {tool(codeBlock, <DataObjectRounded />)}
          {tool(insertTable, <TableChartOutlined />)}
          {tool(divider, <HorizontalRuleRounded />)}
        </div>
      </div>
      {upload && (
        <LinearProgress
          aria-label={`Uploading images (${upload.finished} of ${upload.total})`}
          variant={upload.total === 1 ? "indeterminate" : "determinate"}
          value={(upload.finished / upload.total) * 100}
        />
      )}
      {message && (
        <Alert severity="warning" onClose={() => setMessage("")}>
          {message}
        </Alert>
      )}
      <div className={`markdown-editor-workspace markdown-editor-${mode}`}>
        <textarea
          ref={textarea}
          id="editor-update-content"
          aria-label="Content"
          aria-required="true"
          placeholder="Write your update…"
          className="markdown-source"
          value={value}
          readOnly={blocked}
          maxLength={markdownLimit}
          hidden={mode === "preview"}
          wrap={wrap ? "soft" : "off"}
          style={{ fontSize }}
          onSelect={(event) => remember(event.currentTarget)}
          onChange={(event) =>
            commit(
              {
                value: event.target.value,
                start: event.target.selectionStart,
                end: event.target.selectionEnd,
              },
              true,
              false,
            )
          }
          onKeyDown={keydown}
          onDragOver={(event) => {
            if (mutable && event.dataTransfer.types.includes("Files"))
              event.preventDefault();
          }}
          onDrop={(event) => {
            const files = Array.from(event.dataTransfer.files);
            if (!files.length) return;
            event.preventDefault();
            remember(event.currentTarget);
            void uploadImages(files);
          }}
          onPaste={(event) => {
            const pictures = Array.from(event.clipboardData.files).filter(
              (file) => file.type.startsWith("image/"),
            );
            if (!pictures.length) return;
            event.preventDefault();
            remember(event.currentTarget);
            void uploadImages(pictures);
          }}
        />
        {mode !== "write" && (
          <section
            className="markdown-live-preview"
            aria-label="Content preview"
          >
            <Markdown
              body={preview || "_Your content preview will appear here._"}
            />
          </section>
        )}
      </div>
      <div className="markdown-editor-status">
        <span aria-live="polite">
          {upload
            ? `Uploading images · ${upload.finished} of ${upload.total}`
            : mode === "write"
              ? "Markdown"
              : mode === "preview"
                ? "Live preview"
                : "Split preview"}
        </span>
        <span>
          {value.trim()
            ? value.trim().split(/\s+/u).length.toLocaleString("en-US")
            : 0}{" "}
          words · {value.length.toLocaleString("en-US")} characters
        </span>
      </div>
      <input
        hidden
        type="file"
        accept={acceptedImageTypes}
        multiple
        ref={imageInput}
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = "";
          void uploadImages(files);
        }}
      />
      <input
        hidden
        type="file"
        accept=".md,.markdown,.txt,text/markdown,text/plain"
        ref={importInput}
        onChange={async (event) => {
          const file = event.currentTarget.files?.[0];
          const before = current.current;
          event.currentTarget.value = "";
          if (!file || !mutable) return;
          try {
            if (file.size > markdownLimit * 4)
              throw new Error("Choose a smaller Markdown file.");
            const text = await file.text();
            if (text.includes("\0"))
              throw new Error("Choose a plain-text Markdown file.");
            if (before !== current.current)
              throw new Error(
                "The editor changed during import. Try importing again.",
              );
            commit({ value: text, start: 0, end: 0 });
          } catch (error) {
            setMessage(
              error instanceof Error
                ? error.message
                : "Could not read the Markdown file.",
            );
          }
        }}
      />
    </div>
  );

  function closePanel() {
    setPanel(null);
    if (panel === "find" && mode === "preview") setMode("write");
  }

  return (
    <>
      {fullscreen ? (
        <Dialog
          fullScreen
          open
          className={`markdown-overlay${dark ? " dark" : ""}`}
          aria-label="Fullscreen Markdown editor"
          onClose={() => setFullscreen(false)}
        >
          {surface}
        </Dialog>
      ) : (
        surface
      )}
      <Menu
        anchorEl={menu?.anchor}
        open={!!menu}
        onClose={() => setMenu(null)}
        slotProps={{ list: { "aria-label": menu?.name } }}
      >
        {menu &&
          menus[menu.name].map((item) => (
            <MenuItem
              key={item.label}
              disabled={item.disabled}
              onClick={() => {
                setMenu(null);
                item.run();
              }}
            >
              {item.label}
            </MenuItem>
          ))}
      </Menu>
      <Dialog
        open={!!panel}
        onClose={closePanel}
        fullWidth
        maxWidth="sm"
        aria-labelledby="markdown-dialog-title"
        disableRestoreFocus
        slotProps={{ transition: { onExited: focusSelection } }}
      >
        <DialogTitle id="markdown-dialog-title">
          {
            {
              link: "Insert link",
              code: "Insert code block",
              find: "Find and replace",
              images: "Manage images",
              clear: "Clear content?",
              preferences: "Editor preferences",
              syntax: "Markdown syntax guide",
              shortcuts: "Keyboard shortcuts",
              guide: "Editor documentation",
            }[panel ?? "guide"]
          }
        </DialogTitle>
        <DialogContent className="dialog-fields markdown-editor-dialog">
          {panelMessage && (
            <Alert severity="info" role="status">
              {panelMessage}
            </Alert>
          )}
          {panel === "link" && (
            <>
              <TextField
                label="Link text"
                value={first}
                onChange={(event) => setFirst(event.target.value)}
                autoFocus
              />
              <TextField
                label="Link URL"
                value={second}
                onChange={(event) => setSecond(event.target.value)}
                placeholder="https://example.com"
              />
            </>
          )}
          {panel === "code" && (
            <TextField
              label="Language (optional)"
              value={first}
              onChange={(event) => setFirst(event.target.value)}
              autoFocus
              helperText="For example, javascript, python, css, or bash."
            />
          )}
          {panel === "find" && (
            <>
              <TextField
                label="Find text"
                value={first}
                onChange={(event) => setFirst(event.target.value)}
                autoFocus
                helperText="Matches are case-sensitive."
              />
              <TextField
                label="Replace with"
                value={second}
                onChange={(event) => setSecond(event.target.value)}
                disabled={blocked}
              />
            </>
          )}
          {panel === "images" &&
            (image ? (
              <>
                <TextField
                  select
                  label="Image"
                  value={imageIndex}
                  onChange={(event) => {
                    const index = Number(event.target.value);
                    setImageIndex(index);
                    setFirst(images[index].alt);
                    setSecond(images[index].caption);
                  }}
                >
                  {images.map(({ alt, start }, index) => (
                    <MenuItem value={index} key={start}>
                      {index + 1}. {alt || "Untitled image"}
                    </MenuItem>
                  ))}
                </TextField>
                <img
                  className="markdown-image-preview"
                  src={image.url}
                  alt={image.alt}
                />
                <TextField
                  label="Alternative text"
                  value={first}
                  onChange={(event) => setFirst(event.target.value)}
                  helperText="Describe the image for readers using a screen reader."
                  slotProps={{ htmlInput: { maxLength: 300 } }}
                />
                <TextField
                  label="Caption (optional)"
                  value={second}
                  onChange={(event) => setSecond(event.target.value)}
                  slotProps={{ htmlInput: { maxLength: 500 } }}
                />
              </>
            ) : (
              <p>
                Upload an image to edit its alternative text or caption here.
              </p>
            ))}
          {panel === "clear" && (
            <p>
              This clears the Markdown body. You can undo it from the Edit menu.
            </p>
          )}
          {panel === "preferences" && (
            <>
              <FormControlLabel
                label="Wrap long lines"
                control={
                  <Switch
                    checked={wrap}
                    onChange={(_, checked) => changeWrapping(checked)}
                  />
                }
              />
              <TextField
                select
                label="Editor text size"
                value={fontSize}
                onChange={(event) => changeFontSize(Number(event.target.value))}
              >
                {[13, 14, 16, 18].map((size) => (
                  <MenuItem value={size} key={size}>
                    {size} px
                  </MenuItem>
                ))}
              </TextField>
            </>
          )}
          {panel === "syntax" && (
            <ul>
              <li>
                <code># Heading</code> through <code>###### Heading</code>
              </li>
              <li>
                <code>**bold**</code>, <code>*italic*</code>,{" "}
                <code>++underline++</code>, and <code>~~strikethrough~~</code>
              </li>
              <li>
                <code>- Item</code>, <code>1. Item</code>, and{" "}
                <code>- [ ] Task</code>
              </li>
              <li>
                <code>&gt; Quote</code> or <code>&gt; [!NOTE]</code> followed by
                quoted content
              </li>
              <li>
                Use fenced code blocks with a language name for syntax
                highlighting.
              </li>
            </ul>
          )}
          {panel === "shortcuts" && (
            <ul>
              <li>Ctrl/⌘ + B, I, U for formatting</li>
              <li>Ctrl/⌘ + Z to undo and Shift + Ctrl/⌘ + Z to redo</li>
              <li>
                Ctrl/⌘ + S to save a draft and Ctrl/⌘ + F to find and replace
              </li>
              <li>Ctrl/⌘ + X, C, V for clipboard actions</li>
            </ul>
          )}
          {panel === "guide" && (
            <>
              <p>
                Write directly in Markdown or use the toolbar on a selection.
                Use the View menu for preview or fullscreen.
              </p>
              <p>
                Import replaces the body and supports Undo. You can drop or
                paste PNG, JPEG, and WebP images up to 3 MB. Edit uploaded
                images from Insert → Manage images.
              </p>
              <p>
                Unsaved work is saved to this browser for recovery. Use Save
                draft or the publishing controls to save an update to Vantor.
              </p>
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button type="button" onClick={closePanel}>
            Close
          </Button>
          {panel === "link" && (
            <Button
              variant="contained"
              onClick={() => {
                const text = markdownLink(second, first);
                if (!text) {
                  setPanelMessage(
                    "Enter an HTTP(S), email, or site-relative link.",
                  );
                  return;
                }
                commit(
                  replaceMarkdown(current.current, selection.current, text),
                );
                closePanel();
              }}
            >
              Insert link
            </Button>
          )}
          {panel === "code" && (
            <Button
              variant="contained"
              onClick={() => {
                const language = first.trim();
                if (!/^[a-z0-9_+-]{0,30}$/i.test(language)) {
                  setPanelMessage("Enter a valid language name.");
                  return;
                }
                commit(
                  markdownCode(current.current, selection.current, language),
                );
                closePanel();
              }}
            >
              Insert code block
            </Button>
          )}
          {panel === "find" && (
            <>
              <Button disabled={!first} onClick={() => findNext(false)}>
                Find next
              </Button>
              <Button
                disabled={blocked || !first}
                onClick={() => findNext(true)}
              >
                Replace
              </Button>
              <Button
                disabled={blocked || !first}
                variant="contained"
                onClick={replaceAll}
              >
                Replace all
              </Button>
            </>
          )}
          {panel === "images" && image && (
            <>
              <Button
                color="error"
                onClick={() => {
                  commit(replaceMarkdown(current.current, image, ""));
                  closePanel();
                }}
              >
                Remove image
              </Button>
              <Button
                variant="contained"
                onClick={() => {
                  commit(
                    replaceMarkdown(
                      current.current,
                      image,
                      markdownImage(image.url, first, second),
                    ),
                  );
                  closePanel();
                }}
              >
                Save image details
              </Button>
            </>
          )}
          {panel === "clear" && (
            <Button
              color="error"
              variant="contained"
              onClick={() => {
                commit({ value: "", start: 0, end: 0 });
                closePanel();
              }}
            >
              Clear content
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </>
  );
}
