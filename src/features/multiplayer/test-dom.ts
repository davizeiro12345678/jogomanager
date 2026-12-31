import { act, type ReactNode } from "react";

/**
 * The little of a page that React needs to mount and update a screen in the node
 * test environment, which has no DOM. Only tests import it.
 */
export class TestNode extends EventTarget {
  nodeType = 1;
  parentNode: TestNode | null = null;
  childNodes: TestNode[] = [];
  attributes: Record<string, string> = {};
  style: Record<string, unknown> = { setProperty() {} };
  namespaceURI = "http://www.w3.org/1999/xhtml";
  nodeValue = "";
  value = "";
  [key: string]: unknown;

  constructor(
    readonly nodeName: string,
    readonly ownerDocument: unknown,
  ) {
    super();
  }
  get tagName() {
    return this.nodeName;
  }
  get firstChild(): TestNode | null {
    return this.childNodes[0] ?? null;
  }
  get lastChild(): TestNode | null {
    return this.childNodes.at(-1) ?? null;
  }
  get nextSibling(): TestNode | null {
    const siblings = this.parentNode?.childNodes ?? [];
    return siblings[siblings.indexOf(this) + 1] ?? null;
  }
  get textContent(): string {
    return this.nodeType === 3
      ? this.nodeValue
      : this.childNodes.map((n) => n.textContent).join("");
  }
  set textContent(text: string) {
    this.childNodes = [];
    if (!text) return;
    const node = new TestNode("#text", this.ownerDocument);
    node.nodeType = 3;
    node.nodeValue = text;
    this.appendChild(node);
  }
  setAttribute(name: string, value: string) {
    this.attributes[name] = String(value);
  }
  removeAttribute(name: string) {
    delete this.attributes[name];
  }
  removeChild(child: TestNode) {
    this.childNodes = this.childNodes.filter((node) => node !== child);
    child.parentNode = null;
    return child;
  }
  insertBefore(child: TestNode, before: TestNode | null) {
    child.parentNode?.removeChild(child);
    const at = before ? this.childNodes.indexOf(before) : this.childNodes.length;
    this.childNodes.splice(at, 0, child);
    child.parentNode = this;
    return child;
  }
  appendChild(child: TestNode) {
    return this.insertBefore(child, null);
  }
  contains(node: TestNode | null): boolean {
    return node === this || this.childNodes.some((child) => child.contains(node));
  }
  get options() {
    return this.all((node) => node.nodeName === "OPTION");
  }
  /** Every element below this one that passes the test. */
  all(test: (node: TestNode) => boolean): TestNode[] {
    return this.childNodes.flatMap((node) => [
      ...(node.nodeType === 1 && test(node) ? [node] : []),
      ...node.all(test),
    ]);
  }
  /** What React handed to the element, handlers included. */
  get props(): Record<string, (event?: unknown) => void> {
    const key = Object.keys(this).find((name) => name.startsWith("__reactProps$"));
    return (key ? this[key] : {}) as Record<string, (event?: unknown) => void>;
  }
}

/** Puts `window` and `document` in the globals; call it before importing react-dom/client. */
export function installTestDom() {
  const document = new TestNode("#document", null) as TestNode & { hidden: boolean };
  document.nodeType = 9;
  document.hidden = false;
  const create = (name: string) => new TestNode(name.toUpperCase(), document);
  document["createElement"] = create;
  document["createElementNS"] = (_space: string, name: string) => create(name);
  document["createTextNode"] = (text: string) => {
    const node = new TestNode("#text", document);
    node.nodeType = 3;
    node.nodeValue = text;
    return node;
  };
  document["documentElement"] = create("html");
  document["body"] = create("body");
  document["activeElement"] = null;
  const page = Object.assign(new EventTarget(), {
    document,
    location: { search: "", href: "http://localhost/" },
    setTimeout: (...args: Parameters<typeof setTimeout>) => setTimeout(...args),
    clearTimeout: (id?: number) => clearTimeout(id),
    setInterval: (...args: Parameters<typeof setInterval>) => setInterval(...args),
    clearInterval: (id?: number) => clearInterval(id),
    getSelection: () => null,
    HTMLIFrameElement: class {},
  });
  document["defaultView"] = page;
  Object.assign(globalThis, { window: page, document, IS_REACT_ACT_ENVIRONMENT: true });
  return { document, page };
}

/** Mounts a screen; `show` draws it again with other properties. */
export async function mountScreen(screen: ReactNode) {
  const { createRoot } = await import("react-dom/client");
  const container = new TestNode("DIV", document);
  const root = createRoot(container as unknown as HTMLElement);
  await act(async () => root.render(screen));
  return {
    container,
    show: (next: ReactNode) => act(async () => root.render(next)),
    unmount: () => act(async () => root.unmount()),
  };
}
