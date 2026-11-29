import type { InjectionKey } from "vue";
import type { ToastApi } from "../components/Toast/Toast";

/*
 * The toast queue's context (React: Toast's ToastContext). The outermost ZenProvider hosts a ToastProvider, which
 * provides this; useToast() reads it.
 */
export const toastKey: InjectionKey<ToastApi> = Symbol("zen-toast");
