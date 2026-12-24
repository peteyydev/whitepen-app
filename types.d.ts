/* What the checker is told about, because it can't see it for itself. Nothing here is in the app. */

/* Something found on the page. The page is made of plain strings, so what a search gives back could be any of these. */
type Found = HTMLElement
  & Pick<HTMLInputElement, 'value' | 'checked' | 'disabled' | 'select' | 'files' | 'setSelectionRange' | 'readOnly'>
  & Pick<HTMLDialogElement, 'open' | 'showModal' | 'close'>
  & Pick<HTMLFormElement, 'elements' | 'requestSubmit' | 'reset'>;

interface ParentNode {
  querySelector(selectors: string): Found | null;
  querySelectorAll(selectors: string): NodeListOf<Found>;
}
interface Element {
  closest(selectors: string): Found | null;
  blur(): void;
  focus(options?: FocusOptions): void;
  readonly dataset: DOMStringMap;
}
interface Window {
  /* What electron/preload.cjs hands over. */
  whitepen: any;
  /* For the tests. */
  __app: any;
  copied: string;
}

declare module '*.css';
declare module '*.svg' { const text: string; export default text; }
declare module '*.md' { const text: string; export default text; }
declare module '*/pdf.min.mjs' { export const getDocument: any, PDFWorker: any, OPS: any, Util: any, AnnotationMode: any; }
