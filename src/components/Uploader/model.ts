import type { ZenLabels } from "../_shared/labels";
import { typographyStyles } from "../../tokens/typography.generated";

/*
 * Uploader's framework-free part (the web core, src/core): file states, what a File-Item and the File-Upload field render
 * for a set of props, the files a pick or a drop adds, and where focus goes when a file item leaves the list. React's
 * FileUpload and UploaderFileItem and the Vue port both draw from it (tools/code-languages/vue-parity.mjs).
 */

export type UploaderFileState = "uploading" | "uploaded" | "replaceable" | "alert";

/** The fields of an UploaderFile the models read (`caption` and `error` are the framework's content). */
type UploaderFileFields = { name: string; size?: string; state?: UploaderFileState; previewUrl?: string; caption?: unknown; error?: unknown };

/** Figma File-Item Thumbnail. */
export type UploaderThumbnail = "none" | "file" | "photo";

/** File-Item icon buttons: Flat Primary 2XSmall (16px icons, 24px hit areas). */
export const uploaderActionButton = { appearance: "flat", level: "primary", size: "2xs" } as const;

/** What a File-Item draws for its file; `has*` say which handlers the app gave. */
export function uploaderFileItemModel(file: UploaderFileFields, thumbnail: UploaderThumbnail | undefined, labels: ZenLabels, { hasReplace, hasRetry }: { hasReplace: boolean; hasRetry: boolean }) {
  const state: UploaderFileState = file.state ?? "uploaded";
  const kind: UploaderThumbnail = thumbnail ?? (file.previewUrl ? "photo" : "none");
  const error = state === "alert" && Boolean(file.error);
  return {
    state,
    kind,
    showsFileIcon: kind === "file",
    showsPhoto: kind === "photo" && Boolean(file.previewUrl),
    nameClass: `zen-upload-file__name ${typographyStyles["Body/Base/Bold"]}`,
    detailsClass: `zen-upload-file__details ${typographyStyles["Caption/Regular"]}`,
    showsReplace: state === "replaceable" && hasReplace,
    showsRetry: state === "alert" && hasRetry,
    replaceLabel: labels.replaceFile(file.name),
    retryLabel: labels.retryFile(file.name),
    /** Uploading: the Remove control cancels the upload. */
    removeLabel: state === "uploading" ? labels.cancelUpload(file.name) : labels.removeItem(file.name),
    showsError: error,
    /** The dot between the error and the size. */
    showsErrorDot: error && Boolean(file.size),
    showsSize: Boolean(file.size),
    /** Uploading: the dot and the Additional Caption after the size. */
    showsCaption: state === "uploading" && Boolean(file.caption),
    showsProgress: state === "uploading",
    progressLabel: labels.uploadingFile(file.name),
  };
}

/** The control that takes focus in a file item: its Remove (or Cancel upload) button, else its last action. */
export const uploaderItemFocusTarget = (item: Element | undefined) =>
  item?.querySelector<HTMLElement>(".zen-upload-file__remove") ?? item?.querySelector<HTMLElement>(".zen-upload-file__actions button:last-of-type") ?? null;

/**
 * Keeps keyboard focus in the list when a file item leaves it, so it never falls back to the page body. Call it while
 * the item is still in the DOM (React: the layout cleanup; Vue: before unmount). If focus was in the item, or its Remove
 * button was pressed, focus moves to the Remove button of the item that takes its place (the next one), else the previous
 * item's, else the field's upload button (the drop zone or Choose File), once the framework has committed the new list.
 */
export function keepFocusAfterRemoval(item: HTMLElement | null, removeRequested: boolean) {
  if (!item?.isConnected) return;
  const focusWasInside = item.contains(item.ownerDocument.activeElement);
  if (!focusWasInside && !removeRequested) return;
  const list = item.parentElement;
  const itemsOf = (parent: Element | null) => (parent ? Array.from(parent.children).filter((child) => child.classList.contains("zen-upload-file")) : []);
  const index = itemsOf(list).indexOf(item);
  const field = item.closest(".zen-file-upload");
  queueMicrotask(() => {
    // Still in the page (StrictMode re-runs effects, or the item only moved): nothing was removed.
    if (item.isConnected) return;
    const active = item.ownerDocument.activeElement;
    if (active && active !== item.ownerDocument.body) return;
    const items = list?.isConnected ? itemsOf(list) : [];
    const target = uploaderItemFocusTarget(items[index]) ?? uploaderItemFocusTarget(items[index - 1])
      ?? (field?.isConnected ? field.querySelector<HTMLElement>(".zen-dropzone, .zen-file-upload__button .zen-button") : null);
    target?.focus();
  });
}

/** The files a pick or a drop adds: all of them when `multiple`, else the first; null when there are none. */
export function uploaderAddedFiles<F>(list: ArrayLike<F> | null | undefined, multiple: boolean): F[] | null {
  if (!list?.length) return null;
  return Array.from(multiple ? list : [list[0]]);
}

/** Single-file field: Figma shows the file as State=Replaceable (an uploaded file, or one without a state). */
export const uploaderSingleFile = <F extends { state?: UploaderFileState }>(file: F): F =>
  file.state === "uploaded" || !file.state ? { ...file, state: "replaceable" } : file;

/** Escape ends a drag over the drop zone. */
export const dropzoneKeyEndsDrag = (key: string) => key === "Escape";

export type FileUploadModelInput = {
  /** The field's id (useId): the label, trigger, help and caption ids derive from it. */
  id: string;
  fileCount: number;
  multiple: boolean;
  /** `extended` (Figma DragDrop-Field Extended). */
  extended: boolean;
  /** `type="dropzone"`: only the drop zone draws the caption (the Browse Button has none). */
  dropzone: boolean;
  hasLabel: boolean;
  hasHelp: boolean;
  hasError: boolean;
  hasCaption: boolean;
  dragging: boolean;
  labels: ZenLabels;
};

/** What the File-Upload field draws: its ids, root attributes, the drop zone's state and the list. */
export function fileUploadModel({ id, fileCount, multiple, extended, dropzone, hasLabel, hasHelp, hasError, hasCaption, dragging, labels }: FileUploadModelInput) {
  // Figma File-Upload State=Uploaded, File List=Single File: a single-file field shows the File-Item in place of the
  // field; removing it brings the field back. Multiple files keep the field and list the items 16px below.
  const single = !multiple && fileCount > 0;
  const ids = { label: `${id}-label`, trigger: `${id}-trigger`, help: `${id}-help`, caption: `${id}-caption` };
  // aria-describedby names the caption only where it is drawn: a Browse Button pointed at an id nothing had.
  const showsCaption = hasCaption && extended && dropzone;
  return {
    single,
    ids,
    rootAttributes: { "data-invalid": hasError ? "true" : undefined, "data-files": fileCount && !single ? "true" : undefined },
    labelClass: `zen-file-upload__label ${typographyStyles["Body/Small/Regular"]}`,
    /** The label names the trigger; a single-file field has none (its list takes the label instead). */
    labelFor: single ? undefined : ids.trigger,
    /** The single file's list: named by the label, else "File". */
    singleListAttributes: { "aria-labelledby": hasLabel ? ids.label : undefined, "aria-label": hasLabel ? undefined : labels.file },
    describedBy: [hasHelp || hasError ? ids.help : "", showsCaption ? ids.caption : ""].filter(Boolean).join(" ") || undefined,
    dropzoneAttributes: {
      "data-extended": extended ? "true" : "false",
      "data-state": hasError ? "alert" : dragging ? "dragover" : undefined,
      "aria-invalid": hasError ? true : undefined,
    } as const,
    textClass: `zen-dropzone__text ${typographyStyles["Body/Base/Bold"]}`,
    captionClass: `zen-dropzone__caption ${typographyStyles["Caption/Regular"]}`,
    showsCaption,
    /** Figma State=Dragover: 2px INSIDE stroke with dashPattern [4,4] — drawn as an SVG rect for the exact dash. */
    showsDash: dragging && !hasError,
    /** Type=Button: the Choose File button (Main Tertiary). */
    browseButton: { appearance: "main", level: "tertiary" } as const,
    helpClass: `zen-file-upload__help ${typographyStyles["Caption/Regular"]}`,
    helpTone: hasError ? "negative" : undefined,
    showsHelp: hasError || hasHelp,
    /** Multiple files: the list under the field, named "Files". */
    showsList: Boolean(fileCount) && !single,
    listLabel: labels.files,
  };
}
