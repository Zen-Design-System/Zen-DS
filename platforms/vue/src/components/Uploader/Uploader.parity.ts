import type { ParitySpec } from "../../../parity";

const noop = () => undefined;

// The playground's files: one uploading, one uploaded, one that failed.
const uploading = { id: "f1", name: "brand-guidelines.pdf", size: "1.2 MB", state: "uploading", progress: 64, caption: "7 seconds left" };
const uploaded = { id: "f2", name: "tokens.json", size: "86 KB", state: "uploaded" };
const failed = { id: "f3", name: "hero-banner.png", size: "2.4 MB", state: "alert", error: "File is over 2 MB" };
const photo = { id: "p1", name: "team-offsite.jpg", size: "640 KB", state: "uploaded", previewUrl: "/media/offsite.webp" };

export default {
  FileUpload: {
    // The playground: Attachments, Drag & Drop, Extended, Multiple, file thumbnails, the three files, Remove and Retry.
    base: {
      label: "Attachments",
      caption: "JPG, PNG or PDF. Max size of 2 MB",
      helpText: "Up to 5 files.",
      multiple: true,
      thumbnail: "file",
      files: [uploading, uploaded, failed],
      onRemove: noop,
      onRetry: noop,
    },
    cases: [
      { $label: "no files", files: [] },
      { $label: "no files, no help, no caption", files: [], helpText: undefined, caption: undefined },
      { $label: "field error", error: "Only JPG, PNG or PDF files are allowed." },
      { $label: "field error without help text", error: "Max 800 KB", helpText: undefined, files: [] },
      { $label: "not extended hides the caption", extended: false, files: [] },
      { $label: "single file: replaceable, Replace opens the picker", multiple: false, files: [uploaded] },
      { $label: "single file without state", multiple: false, files: [{ id: "s1", name: "contract.docx", size: "120 KB" }] },
      { $label: "single file uploading", multiple: false, files: [uploading] },
      { $label: "single file failed, no label", multiple: false, files: [failed], label: undefined },
      { $label: "single file, app's own Replace", multiple: false, files: [uploaded], onReplace: noop },
      { $label: "single file, nothing to remove", multiple: false, files: [uploaded], onRemove: undefined, onRetry: undefined },
      { $label: "files without handlers", onRemove: undefined, onRetry: undefined },
      { $label: "multiple, a replaceable file with Replace", files: [{ ...uploaded, state: "replaceable" }], onReplace: noop },
      { $label: "multiple, a replaceable file without Replace", files: [{ ...uploaded, state: "replaceable" }] },
      { thumbnail: "none" },
      { thumbnail: "photo", files: [photo, uploaded] },
      { $label: "photo by default", thumbnail: undefined, files: [photo, uploaded] },
      { $label: "drop zone", type: "dropzone" },
      { $label: "browse button", type: "button" },
      { $label: "browse button, no files", type: "button", files: [] },
      { $label: "browse button md, own label", type: "button", buttonSize: "md", buttonLabel: "Browse files", files: [] },
      { $label: "browse button, error", type: "button", buttonSize: "large", error: "Max 800 KB", files: [] },
      { $label: "browse button, no help", type: "button", helpText: undefined, files: [] },
      { $label: "browse button, single file", type: "button", multiple: false, files: [uploaded] },
      { $label: "own drop text", text: "Drop your logo here", caption: undefined, accept: "image/*,.svg" },
      { $label: "empty drop text", text: "", files: [] },
      { $label: "nodes", label: { $: "strong", children: "Receipts" }, helpText: { $: "em", children: "PDF only" }, caption: { $: "span", children: "Up to 10 MB" }, text: { $: "span", children: "Drop the receipt" }, files: [] },
      { $label: "node error", error: { $: "strong", children: "Too large" }, files: [] },
      { $label: "node button label", type: "button", buttonLabel: { $: "span", children: "Pick" }, files: [] },
      // Only class and data-* reach the root, as in React.
      { class: "upload-field", id: "dropped", style: { marginTop: "8px" }, "data-testid": "upload", "data-invalid": "ignored", files: [] },
    ],
  },
  UploaderFileItem: {
    // One uploaded file with its type icon and Remove, as a File-Upload list draws it.
    base: { file: uploaded, thumbnail: "file", onRemove: noop },
    cases: [
      { file: uploading },
      { $label: "uploading, no progress or caption", file: { id: "u2", name: "notes.txt", state: "uploading" } },
      { file: failed, onRetry: noop },
      { $label: "alert without Retry", file: failed },
      { $label: "alert without size", file: { id: "a2", name: "scan.pdf", state: "alert", error: "Upload failed" } },
      { $label: "alert without error", file: { id: "a3", name: "scan.pdf", size: "3 MB", state: "alert" } },
      { $label: "replaceable with Replace", file: { ...uploaded, state: "replaceable" }, onReplace: noop },
      { $label: "replaceable without Replace", file: { ...uploaded, state: "replaceable" } },
      { $label: "photo", file: photo, thumbnail: undefined },
      { $label: "photo without a preview", file: uploaded, thumbnail: "photo" },
      { $label: "no thumbnail by default", file: uploaded, thumbnail: undefined },
      { $label: "no Remove", onRemove: undefined },
      { $label: "overlay, every action", theme: "overlay", file: failed, onRetry: noop, onReplace: noop },
      // Only data-* reach the <li>.
      { class: "row", id: "dropped", style: { opacity: 0.5 }, "data-testid": "file-row", "data-state": "ignored" },
    ],
  },
} satisfies ParitySpec;
