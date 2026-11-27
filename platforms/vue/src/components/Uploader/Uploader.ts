import { defineComponent, h, onBeforeUnmount, ref, shallowRef, useId, type PropType, type SlotsType, type VNode, type VNodeChild } from "vue";
import {
  dropzoneKeyEndsDrag,
  fileIconFormatOf,
  fileUploadModel,
  keepFocusAfterRemoval,
  uploaderActionButton,
  uploaderAddedFiles,
  uploaderFileItemModel,
  uploaderSingleFile,
  type ButtonSize,
  type UploaderFileState,
  type UploaderThumbnail,
} from "@zen-ds/core";
import "../../_shared/core-icons";
import { dataAttrs } from "../../_shared/attrs";
import { useZenLabels } from "../../_shared/context";
import { slotContent } from "../../_shared/slots";
import { Button, IconButton } from "../Button/Button";
import { FileIcon } from "../FileIcon/FileIcon";
import { Icon } from "../Icon/Icon";
import { ProgressBar } from "../Progress/Progress";

export type { UploaderFileState } from "@zen-ds/core";

/**
 * A file in the list (React: UploaderFile); `caption` and `error` take text or a vnode. Not VNodeChild: its nested arrays
 * make `ref<UploaderFile[]>()` unwrap without end (TS2589), and an app keeps its files in a ref.
 */
export interface UploaderFile {
  id: string;
  name: string;
  /** Pre-formatted size, e.g. "1.2 MB". */
  size?: string;
  state?: UploaderFileState;
  /** 0–100 while uploading. */
  progress?: number;
  /** Figma Additional Caption while uploading, e.g. "7 seconds left". */
  caption?: string | number | VNode;
  /** Error text for State=Alert. */
  error?: string | number | VNode;
  /** Figma Thumbnail=Photo: an image URL. */
  previewUrl?: string;
}

type FileHandler = (file: UploaderFile) => void;

/** The file handlers: props rather than emits, as the File-Item draws Remove, Replace and Retry only when they are given. */
const handlers = {
  /** Shows Remove (Cancel upload while uploading); `@remove` sets it. */
  onRemove: { type: Function as PropType<FileHandler> },
  /** Replaceable: shows Replace, to swap the file; `@replace` sets it. */
  onReplace: { type: Function as PropType<FileHandler> },
  /** Alert: shows Retry, to try again; `@retry` sets it. */
  onRetry: { type: Function as PropType<FileHandler> },
};

/** A text prop and its slot of the same name: the slot wins. */
const contentOf = (slot: (() => VNodeChild) | undefined, value: VNodeChild): VNodeChild => slotContent(slot) ?? value;

/**
 * Figma Primitives/Uploader/File-Item (1581:22739), React: UploaderFileItem. Name Body/Base/Bold · details Caption/Regular
 * (size, error, caption) · an 8px Neutral progress while uploading; Alert switches to Negative/Subtle. Remove, Replace and
 * Retry show when their handler is given (`@remove`, `@replace`, `@retry`). When the item is removed while focus is in it
 * (or right after its Remove button), focus moves to the next item's Remove button, else the previous item's, else the
 * field's upload button. Only `data-*` attributes reach the `<li>`, as in React.
 */
export const UploaderFileItem = defineComponent({
  name: "UploaderFileItem",
  inheritAttrs: false,
  props: {
    file: { type: Object as PropType<UploaderFile>, required: true },
    /** Figma Thumbnail: none · file (the format's FileIcon) · photo (previewUrl). Defaults to photo when previewUrl is set. */
    thumbnail: { type: String as PropType<UploaderThumbnail> },
    /** Figma Theme: default (Surface + Pale border) · overlay (Liquid-Glass, for photos and busy backgrounds). */
    theme: { type: String as PropType<"default" | "overlay">, default: "default" },
    ...handlers,
  },
  setup(props, { attrs }) {
    const labels = useZenLabels();
    const element = shallowRef<HTMLLIElement | null>(null);
    let removeRequested = false;
    // Before unmount the item is still in the page: where focus goes is decided now, moved once the list has updated.
    onBeforeUnmount(() => keepFocusAfterRemoval(element.value, removeRequested));
    return () => {
      const file = props.file;
      const item = uploaderFileItemModel(file, props.thumbnail, labels.value, { hasReplace: Boolean(props.onReplace), hasRetry: Boolean(props.onRetry) });
      const dot = () => h("span", { class: "zen-upload-file__dot", "aria-hidden": "true" });
      return h("li", { ...dataAttrs(attrs), ref: (node: unknown) => { element.value = node as HTMLLIElement | null; }, class: "zen-upload-file", "data-state": item.state, "data-tone": props.theme }, [
        h("div", { class: "zen-upload-file__row" }, [
          item.showsFileIcon ? h(FileIcon, { class: "zen-upload-file__type", format: fileIconFormatOf(file.name), size: "xl" }) : null,
          item.showsPhoto ? h("img", { class: "zen-upload-file__photo", src: file.previewUrl, alt: "" }) : null,
          h("div", { class: "zen-upload-file__content" }, [
            h("div", { class: "zen-upload-file__main" }, [
              h("span", { class: item.nameClass, title: file.name }, file.name),
              h("span", { class: "zen-upload-file__actions" }, [
                item.showsReplace ? h(IconButton, { ...uploaderActionButton, "aria-label": item.replaceLabel, icon: "icon-refresh-ccw-02-line", onClick: () => props.onReplace?.(file) }) : null,
                item.showsRetry ? h(IconButton, { ...uploaderActionButton, "aria-label": item.retryLabel, icon: "icon-refresh-ccw-01-line", onClick: () => props.onRetry?.(file) }) : null,
                props.onRemove
                  ? h(IconButton, { class: "zen-upload-file__remove", ...uploaderActionButton, "aria-label": item.removeLabel, icon: "icon-x-small-line", onClick: () => { removeRequested = true; props.onRemove?.(file); } })
                  : null,
              ]),
            ]),
            h("div", { class: item.detailsClass }, [
              item.showsError ? h("span", { class: "zen-upload-file__error", role: "alert" }, [h(Icon, { name: "icon-alert-circle-line", decorative: true }), file.error]) : null,
              item.showsErrorDot ? dot() : null,
              item.showsSize ? h("span", null, file.size) : null,
              ...(item.showsCaption ? [dot(), h("span", null, [file.caption])] : []),
            ]),
          ]),
        ]),
        item.showsProgress ? h(ProgressBar, { value: file.progress ?? 0, theme: "neutral", "aria-label": item.progressLabel }) : null,
      ]);
    };
  },
});

/**
 * Figma Uploader/File-Upload (1581:22708), React: FileUpload. Label → Drag & Drop field (Extended) or a "Choose File"
 * button → Help-Text → File-Item list. The drop zone is a real button (Enter/Space open the picker) that also accepts
 * dropped files; Dragover shows the 2px dashed stroke. `@files-add` gets the picked or dropped files; the app uploads them
 * and feeds `files` back. A single-file field shows its file in place of the field. Removing a file keeps focus in the
 * field. `label`, `help-text`, `error`, `text`, `caption` and `button-label` take text or a slot of the same name. Only
 * `class` and `data-*` attributes reach the root, as in React.
 *
 *   <FileUpload label="Attachments" help-text="Up to 5 files." multiple :files="files" @files-add="upload" @remove="remove" />
 */
export const FileUpload = defineComponent({
  name: "FileUpload",
  inheritAttrs: false,
  props: {
    /** Figma hasLabel. */
    label: { type: [String, Number] },
    /** Figma hasHelperText (or the error text when `error` is set). */
    helpText: { type: [String, Number] },
    /** Field-level error (State=Alert on the drop zone), e.g. "Max 800 KB". */
    error: { type: [String, Number] },
    /** Figma Type: Drag & Drop (dropzone) or Browse Button. */
    type: { type: String as PropType<"dropzone" | "button">, default: "dropzone" },
    /** Type=Button: the Choose File button's size (Small, as Figma draws it; md or lg on a phone). */
    buttonSize: { type: String as PropType<ButtonSize>, default: "sm" },
    /** Dropzone text (Figma Text). Default: the locale's "Drag & Drop or Choose file to upload". */
    text: { type: [String, Number] },
    /** Dropzone caption (Figma Caption), Extended only. */
    caption: { type: [String, Number] },
    accept: { type: String },
    multiple: { type: Boolean, default: false },
    /** Figma File List: the files to show under the field. */
    files: { type: Array as PropType<UploaderFile[]>, default: () => [] },
    thumbnail: { type: String as PropType<UploaderThumbnail> },
    ...handlers,
    /** Browse button label. Default: the locale's "Choose File". */
    buttonLabel: { type: [String, Number] },
    /** Figma DragDrop-Field Extended: true (default) stacks icon, text and caption; false is a single 48px row. */
    extended: { type: Boolean, default: true },
  },
  emits: {
    /** The picked or dropped files (the first only unless `multiple`). */
    filesAdd: (files: File[]) => Array.isArray(files),
  },
  slots: Object as SlotsType<{ label?: () => VNodeChild; helpText?: () => VNodeChild; error?: () => VNodeChild; text?: () => VNodeChild; caption?: () => VNodeChild; buttonLabel?: () => VNodeChild }>,
  setup(props, { attrs, slots, emit }) {
    const labels = useZenLabels();
    const id = useId();
    const dragging = ref(false);
    const input = shallowRef<HTMLInputElement | null>(null);
    const add = (list: FileList | null | undefined) => { const added = uploaderAddedFiles(list, props.multiple); if (added) emit("filesAdd", added); };
    const open = () => input.value?.click();
    return () => {
      const t = labels.value;
      const label = contentOf(slots.label, props.label);
      const helpText = contentOf(slots.helpText, props.helpText);
      const error = contentOf(slots.error, props.error);
      const caption = contentOf(slots.caption, props.caption);
      const text = contentOf(slots.text, props.text === undefined ? t.dropzoneText : props.text);
      const buttonLabel = contentOf(slots.buttonLabel, props.buttonLabel ?? t.chooseFile);
      const files = props.files;
      const field = fileUploadModel({ id, fileCount: files.length, multiple: props.multiple, extended: props.extended, dropzone: props.type === "dropzone", hasLabel: Boolean(label), hasHelp: Boolean(helpText), hasError: Boolean(error), hasCaption: Boolean(caption), dragging: dragging.value, labels: t });
      const itemProps = { thumbnail: props.thumbnail, onRemove: props.onRemove, onRetry: props.onRetry };
      // Single-file field: Figma shows the file as State=Replaceable; Replace re-opens the picker unless the app handles it.
      const items = field.single
        ? [h(UploaderFileItem, { key: files[0].id, file: uploaderSingleFile(files[0]), ...itemProps, onReplace: props.onReplace ?? (() => open()) })]
        : files.map((file) => h(UploaderFileItem, { key: file.id, file, ...itemProps, onReplace: props.onReplace }));
      const trigger = field.single
        ? h("ul", { class: "zen-file-upload__list", ...field.singleListAttributes }, items)
        : props.type === "dropzone"
          ? h("button", {
            id: field.ids.trigger,
            type: "button",
            class: "zen-dropzone",
            ...field.dropzoneAttributes,
            "aria-describedby": field.describedBy,
            onClick: open,
            onKeydown: (event: KeyboardEvent) => { if (dropzoneKeyEndsDrag(event.key)) dragging.value = false; },
            onDragover: (event: DragEvent) => { event.preventDefault(); dragging.value = true; },
            onDragleave: () => { dragging.value = false; },
            onDrop: (event: DragEvent) => { event.preventDefault(); dragging.value = false; add(event.dataTransfer?.files); },
          }, [
            h("span", { class: "zen-dropzone__icon" }, [h(Icon, { name: "icon-upload-cloud-line", decorative: true })]),
            h("span", { class: "zen-dropzone__content" }, [
              h("span", { class: field.textClass }, [text]),
              field.showsCaption ? h("span", { id: field.ids.caption, class: field.captionClass }, [caption]) : null,
            ]),
            // Figma State=Dragover: 2px INSIDE stroke with dashPattern [4,4] — drawn as an SVG rect for the exact dash.
            field.showsDash ? h("svg", { class: "zen-dropzone__dash", "aria-hidden": "true", focusable: "false" }, [h("rect", { width: "100%", height: "100%" })]) : null,
          ])
          : h("span", { class: "zen-file-upload__button" }, [
            h(Button, { id: field.ids.trigger, ...field.browseButton, size: props.buttonSize, onClick: open, "aria-describedby": field.describedBy }, () => [buttonLabel]),
          ]);
      return h("div", { ...dataAttrs(attrs), class: ["zen-file-upload", attrs.class], ...field.rootAttributes }, [
        h("div", { class: "zen-file-upload__field" }, [
          label ? h("label", { class: field.labelClass, for: field.labelFor, id: field.ids.label }, [label]) : null,
          h("input", {
            ref: (node: unknown) => { input.value = node as HTMLInputElement | null; },
            class: "zen-file-upload__input",
            type: "file",
            accept: props.accept,
            multiple: props.multiple,
            tabindex: -1,
            "aria-hidden": "true",
            onChange: (event: Event) => { const target = event.target as HTMLInputElement; add(target.files); target.value = ""; },
          }),
          trigger,
          field.showsHelp
            ? h("span", { id: field.ids.help, class: field.helpClass, "data-tone": field.helpTone }, [
              error ? h(Icon, { name: "icon-alert-circle-line", decorative: true }) : null,
              error ?? helpText,
            ])
            : null,
        ]),
        field.showsList ? h("ul", { class: "zen-file-upload__list", "aria-label": field.listLabel }, items) : null,
      ]);
    };
  },
});
