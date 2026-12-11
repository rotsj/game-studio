// Patch the live counter in place. A ticket's identity is its order number, including
// when a second guest orders the same recipe. Station hardware stays mounted throughout.
const key = (node: Node) => (node instanceof Element ? node.getAttribute('data-key') : null);

export function patch(live: Node, next: Node) {
  if (live.isEqualNode(next)) return;
  if (!(live instanceof Element) || !(next instanceof Element)) {
    live.nodeValue = next.nodeValue;
    return;
  }
  for (const attr of [...live.attributes])
    if (!next.hasAttribute(attr.name)) live.removeAttribute(attr.name);
  for (const attr of [...next.attributes])
    if (live.getAttribute(attr.name) !== attr.value) live.setAttribute(attr.name, attr.value);
  const wanted = [...next.childNodes];
  const keys = new Set(wanted.map(key));
  const existing = new Map<string, Node>();
  for (const child of [...live.childNodes]) {
    const id = key(child);
    if (id && !keys.has(id)) child.remove();
    else if (id) existing.set(id, child);
  }
  let cursor = live.firstChild;
  for (const child of wanted) {
    const id = key(child);
    const match = id
      ? existing.get(id)
      : cursor && !key(cursor) && cursor.nodeName === child.nodeName
        ? cursor
        : undefined;
    if (!match) {
      live.insertBefore(child, cursor);
      continue;
    }
    if (match !== cursor) live.insertBefore(match, cursor);
    patch(match, child);
    cursor = match.nextSibling;
  }
  while (cursor) {
    const old = cursor;
    cursor = cursor.nextSibling;
    live.removeChild(old);
  }
}
