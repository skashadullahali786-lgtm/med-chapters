import assert from "node:assert/strict";
import { registerHooks } from "node:module";
registerHooks({
  resolve(specifier, context, next) {
    return next(
      /^\.\/(blocks)$/.test(specifier) && context.parentURL?.includes("/lib/")
        ? specifier + ".ts"
        : specifier,
      context,
    );
  },
});
const { editableText, editableBlockHtml } = await import("../lib/document-editing.ts");
// DOM-shaped fixtures include both standard lists and the nesting emitted by browser indent commands.
const text = (value) => ({ nodeType: 3, textContent: value });
const el = (tag, children = [], attributes = {}) => ({
  nodeType: 1,
  tagName: tag.toUpperCase(),
  childNodes: children,
  children: children.filter((child) => child.nodeType === 1),
  getAttribute: (name) => attributes[name] ?? null,
});
const strong = el("strong", [text("Parent")]);
const nested = el("ul", [el("li", [text("Child qualification [1]")])]);
assert.equal(
  editableText(el("div", [el("ul", [el("li", [strong, nested])])]), "list"),
  "**Parent**\n  Child qualification [1]",
);
assert.equal(
  editableText(el("div", [el("ul", [el("li", [text("Parent")]), nested])]), "list"),
  "Parent\n  Child qualification [1]",
);
assert.equal(
  editableText(
    el("div", [text("Preserve leading text"), el("ul", [el("li", [text("Listed fact")])])]),
    "list",
  ),
  "Preserve leading text\nListed fact",
);
assert.equal(
  editableText(el("div", [el("ul", [el("li", [text("Mechanism"), nested])])]), "detail"),
  "- Mechanism\n  - Child qualification [1]",
);
assert.equal(
  editableText(el("div", [el("strong", [text("600")]), text(" mg [1]")]), "paragraph"),
  "**600** mg [1]",
);
assert.equal(
  editableText(
    el("div", [text("Important "), el("strong", [text("term")]), text(" [1]")]),
    "clinical",
  ),
  "Important **term** [1]",
);
assert.equal(
  editableText(el("div", [text("First"), el("div", [text("Second")])]), "paragraph"),
  "First\nSecond",
);
assert.equal(
  editableText(el("div", [text("Retain text"), el("script", [text("unsafe code")])]), "paragraph"),
  "Retain text",
);
assert.equal(
  editableText(
    el("div", [el("a", [text("Unsafe label")], { href: "javascript:alert(1)" })]),
    "paragraph",
  ),
  "Unsafe label",
);
assert.match(
  editableBlockHtml({
    id: "complex",
    kind: "detail",
    text: "| Feature | Finding |\n| --- | --- |\n| A | Important qualifier |",
  }),
  /Important qualifier/,
);
console.log(
  "Document serialization: browser indentation, nested qualifiers, citations, unsafe markup, callouts and leading text passed.",
);
