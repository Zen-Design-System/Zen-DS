import { useId, useLayoutEffect, useRef, useState, type DragEvent, type KeyboardEvent, type ReactNode, type Ref } from "react";
import { useMergedRefs } from "../_shared/merge-refs";
import { Button, IconButton, type ButtonSize } from "../Button";
import { FileIcon, fileIconFormatOf } from "../FileIcon";
import { Icon } from "../Icon";
import { ProgressBar } from "../Progress";
import { useZenLabels } from "../_shared/zen-context";
import "./uploader.css";
import "../Icon/core";
import { useNested, type NestedOverrides } from "../_shared/nested";
import { dataAttributes } from "../_shared/data-attributes";
import { dropzoneKeyEndsDrag, fileUploadModel, keepFocusAfterRemoval, uploaderActionButton, uploaderAddedFiles, uploaderFileItemModel, uploaderSingleFile, type UploaderFileState } from "./model";

export type { UploaderFileState } from "./model";

export interface UploaderFile {
  id: string;
  name: string;
  /** Pre-formatted size, e.g. "1.2 MB". */
  size?: string;
  state?: UploaderFileState;
  /** 0–100 while uploading. */
  progress?: number;
  /** Figma Additional Caption while uploading, e.g. "7 seconds left". */
  caption?: ReactNode;
  /** Error text for State=Alert. */
  error?: ReactNode;
  /** Figma Thumbnail=Photo: an image URL. */
  previewUrl?: string;
}


export interface UploaderFileItemProps {
  file: UploaderFile;
  /** Figma Thumbnail: none · file (icon-media-file 36px via FileIcon) · photo (previewUrl). Defaults to photo when previewUrl is set. */
  thumbnail?: "none" | "file" | "photo";
  /** Figma Theme: Default (Surface + Pale border) · Overlay (Liquid-Glass/Normal + Effect/Overlay, no border — for photos, dark or busy backgrounds). */
  theme?: "default" | "overlay";
  onRemove?: (file: UploaderFile) => void;
  /** Replaceable: swap the file. */
  onReplace?: (file: UploaderFile) => void;
  /** Alert: try again. */
  onRetry?: (file: UploaderFile) => void;
  /** The root `<li>` element. */
  ref?: Ref<HTMLLIElement>;
}

/**
 * Keeps keyboard focus in the list when a file item leaves it, so it never falls back to the page body. If focus was
 * in the item, or its Remove button was pressed, focus moves to the Remove button of the item that takes its place (the
 * next one), else the previous item's, else the field's upload button (the drop zone or Choose File). Runs in the layout
 * cleanup, while the item is still in the DOM, and moves focus once React has committed the new list.
 */
function useFocusAfterRemoval() {
  const itemRef = useRef<HTMLLIElement>(null);
  const removeRequested = useRef(false);
  useLayoutEffect(() => {
    const item = itemRef.current;
    return () => keepFocusAfterRemoval(item, removeRequested.current);
  }, []);
  return { itemRef, requestRemove: () => { removeRequested.current = true; } };
}

/**
 * Figma Primitives/Uploader/File-Item (1581:22739): padding Medium, gap Small, Corner-Radius/Large.
 * Name Body/Base/Bold · details Caption/Regular Neutral/Light (gap XSmall, 4px dot) · 8px Neutral progress while uploading.
 * Alert switches to Negative/Subtle with the error as help text. Actions are 16px icons 12px apart (24px hit areas).
 * When the item is removed while focus is in it (or right after its Remove button), focus moves to the next item's
 * Remove button, else the previous item's, else the field's upload button, so keyboard users stay in the list.
 */
export function UploaderFileItem({ file, thumbnail, theme = "default", onRemove, onReplace, onRetry, ref, ...rest }: UploaderFileItemProps) {
  const t = useZenLabels();
  const nest = useNested();
  const item = uploaderFileItemModel(file, thumbnail, t, { hasReplace: Boolean(onReplace), hasRetry: Boolean(onRetry) });
  const { itemRef, requestRemove } = useFocusAfterRemoval();
  const mergedItemRef = useMergedRefs(itemRef, ref);
  return (
    <li {...dataAttributes(rest)} ref={mergedItemRef} className="zen-upload-file" data-state={item.state} data-tone={theme}>
      <div className="zen-upload-file__row">
        {item.showsFileIcon ? <FileIcon className="zen-upload-file__type" format={fileIconFormatOf(file.name)} size="xl" /> : null}
        {item.showsPhoto ? <img className="zen-upload-file__photo" src={file.previewUrl} alt="" /> : null}
        <div className="zen-upload-file__content">
          <div className="zen-upload-file__main">
            <span className={item.nameClass} title={file.name}>{file.name}</span>
            <span className="zen-upload-file__actions">
              {item.showsReplace && onReplace ? nest("Replace", <IconButton {...uploaderActionButton} aria-label={item.replaceLabel} onClick={() => onReplace(file)} icon={<Icon name="icon-refresh-ccw-02-line" />} />) : null}
              {item.showsRetry && onRetry ? nest("Retry", <IconButton {...uploaderActionButton} aria-label={item.retryLabel} onClick={() => onRetry(file)} icon={<Icon name="icon-refresh-ccw-01-line" />} />) : null}
              {onRemove ? nest("Remove", <IconButton className="zen-upload-file__remove" {...uploaderActionButton} aria-label={item.removeLabel} onClick={() => { requestRemove(); onRemove(file); }} icon={<Icon name="icon-x-small-line" />} />) : null}
            </span>
          </div>
          <div className={item.detailsClass}>
            {item.showsError ? <span className="zen-upload-file__error" role="alert"><Icon name="icon-alert-circle-line" decorative />{file.error}</span> : null}
            {item.showsErrorDot ? <span className="zen-upload-file__dot" aria-hidden="true" /> : null}
            {item.showsSize ? <span>{file.size}</span> : null}
            {item.showsCaption ? <><span className="zen-upload-file__dot" aria-hidden="true" /><span>{file.caption}</span></> : null}
          </div>
        </div>
      </div>
      {item.showsProgress ? <ProgressBar value={file.progress ?? 0} theme="neutral" aria-label={item.progressLabel} /> : null}
    </li>
  );
}

export interface FileUploadProps {
  /** Figma hasLabel. */
  label?: ReactNode;
  /** Figma hasHelperText (or the error text when `error` is set). */
  helpText?: ReactNode;
  /** Field-level error (State=Alert on the drop zone), e.g. "Max 800 KB". */
  error?: ReactNode;
  /** Figma Type: Drag & Drop (dropzone) or Browse Button. */
  type?: "dropzone" | "button";
  /** Type=Button: the Choose File button's size. Small by default, as Figma draws it; `md` (40) or `lg` on a phone,
   *  where a Small button needs 6px free above and below for its 44px touch area. */
  buttonSize?: ButtonSize;
  /** Dropzone text and caption (Figma Text / Caption). Default text: the locale's “Drag & Drop or Choose file to upload”. */
  text?: ReactNode;
  caption?: ReactNode;
  accept?: string;
  multiple?: boolean;
  /** Called with the picked or dropped files; the app uploads them and feeds `files` back. */
  onFilesAdd?: (files: File[]) => void;
  /** Figma File List: the files to show under the field. */
  files?: UploaderFile[];
  thumbnail?: UploaderFileItemProps["thumbnail"];
  onRemove?: (file: UploaderFile) => void;
  onReplace?: (file: UploaderFile) => void;
  onRetry?: (file: UploaderFile) => void;
  /** Browse button label. Default: the locale's “Choose File”. */
  buttonLabel?: ReactNode;
  /** Figma DragDrop-Field Extended: Yes (default) stacks icon, text and caption; No is a single 48px row (icon + text). */
  extended?: boolean;
  className?: string;
  /** Figma instance overrides: props of the file rows and Choose File button it draws, by layer (`{ Button: { level: "secondary" }, "File-Item[f1]/Remove": { level: "secondary" } }`). Written by Zen Studio;
   *  app code sets files / buttonLabel. */
  overrides?: NestedOverrides;
  /** The root `<div>` element. */
  ref?: Ref<HTMLDivElement>;
}

/**
 * Figma Uploader/File-Upload (1581:22708): Label → Drag & Drop field (Primitives/Uploader/DragDrop-Field, Extended) or a
 * “Choose File” button → Help-Text → File-Item list (gap XSmall). The drop zone is a real button (Enter/Space open the
 * picker) that also accepts dropped files; Dragover shows the 2px dashed Focus/Neutral/Subtle stroke.
 * Removing a file keeps focus in the field: the next file's Remove button, else the previous one's, else the upload
 * button (also when a single-file field shows its drop zone or Choose File button again). Apps need no refocus code.
 */
export function FileUpload({ label, helpText, error, type = "dropzone", buttonSize = "sm", text: textProp, caption, accept, multiple = false, onFilesAdd, files = [], thumbnail, onRemove, onReplace, onRetry, buttonLabel: buttonLabelProp, extended = true, className, overrides, ref, ...rest }: FileUploadProps) {
  const nest = useNested(overrides);
  const t = useZenLabels();
  const text = textProp === undefined ? t.dropzoneText : textProp;
  const buttonLabel = buttonLabelProp ?? t.chooseFile;
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const id = useId();
  const add = (list: FileList | null) => { const added = uploaderAddedFiles(list, multiple); if (added) onFilesAdd?.(added); };
  const onDrop = (event: DragEvent<HTMLElement>) => { event.preventDefault(); setDragging(false); add(event.dataTransfer.files); };
  const open = () => inputRef.current?.click();
  const field = fileUploadModel({ id, fileCount: files.length, multiple, extended, dropzone: type === "dropzone", hasLabel: Boolean(label), hasHelp: Boolean(helpText), hasError: Boolean(error), hasCaption: Boolean(caption), dragging, labels: t });
  // Single-file field: Figma shows the file as State=Replaceable; Replace re-opens the picker unless the app handles it.
  const items = field.single
    ? [nest("File-Item", <UploaderFileItem key={files[0].id} file={uploaderSingleFile(files[0])} thumbnail={thumbnail} onRemove={onRemove} onReplace={onReplace ?? (() => open())} onRetry={onRetry} />, files[0].id)]
    : files.map((file) => nest("File-Item", <UploaderFileItem key={file.id} file={file} thumbnail={thumbnail} onRemove={onRemove} onReplace={onReplace} onRetry={onRetry} />, file.id));
  return (
    <div {...dataAttributes(rest)} ref={ref} className={["zen-file-upload", className].filter(Boolean).join(" ")} {...field.rootAttributes}>
      <div className="zen-file-upload__field">
      {label ? <label className={field.labelClass} htmlFor={field.labelFor} id={field.ids.label}>{label}</label> : null}
      <input ref={inputRef} className="zen-file-upload__input" type="file" accept={accept} multiple={multiple} tabIndex={-1} aria-hidden="true" onChange={(event) => { add(event.target.files); event.target.value = ""; }} />
      {field.single ? <ul className="zen-file-upload__list" {...field.singleListAttributes}>{items}</ul> : type === "dropzone" ? (
        <button
          id={field.ids.trigger}
          type="button"
          className="zen-dropzone"
          {...field.dropzoneAttributes}
          aria-describedby={field.describedBy}
          onClick={open}
          onKeyDown={(event: KeyboardEvent<HTMLButtonElement>) => { if (dropzoneKeyEndsDrag(event.key)) setDragging(false); }}
          onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          <span className="zen-dropzone__icon"><Icon name="icon-upload-cloud-line" decorative /></span>
          <span className="zen-dropzone__content">
            <span className={field.textClass}>{text}</span>
            {field.showsCaption ? <span id={field.ids.caption} className={field.captionClass}>{caption}</span> : null}
          </span>
          {/* Figma State=Dragover: 2px INSIDE stroke with dashPattern [4,4] — drawn as an SVG rect for the exact dash. */}
          {field.showsDash ? <svg className="zen-dropzone__dash" aria-hidden="true" focusable="false"><rect width="100%" height="100%" /></svg> : null}
        </button>
      ) : (
        <span className="zen-file-upload__button">{nest("Button", <Button id={field.ids.trigger} {...field.browseButton} size={buttonSize} onClick={open} aria-describedby={field.describedBy}>{buttonLabel}</Button>)}</span>
      )}
      {field.showsHelp ? (
        <span id={field.ids.help} className={field.helpClass} data-tone={field.helpTone}>
          {error ? <Icon name="icon-alert-circle-line" decorative /> : null}{error ?? helpText}
        </span>
      ) : null}
      </div>
      {field.showsList ? <ul className="zen-file-upload__list" aria-label={field.listLabel}>{items}</ul> : null}
    </div>
  );
}
