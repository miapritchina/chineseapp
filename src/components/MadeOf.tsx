import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { zhSize } from "../lib/hanzi";
import {
  buildTree,
  layoutTrees,
  longNotes,
  noteFitsInTree,
  treeWidth,
  type TreeNode,
} from "../lib/tree";
import { useCharsCtx } from "../state/contexts";

const GLYPH = [92, 72, 58, 52];

interface Props {
  // The word's characters, or the pieces of one character.
  itemKey: string;
  onOpenChar: (char: string) => void;
}

interface Line {
  d: string;
  role: string;
}

const roleClass = (role: string | null) =>
  role === "meaning" || role === "sound" ? `is-${role}` : "";

// "Made of": what a word or character is built from, all the way down.
// Clay lines carry meaning, blue lines carry sound.
export function MadeOf({ itemKey, onOpenChar }: Props) {
  const { chars } = useCharsCtx();
  const ref = useRef<HTMLDivElement>(null);
  const [lines, setLines] = useState<Line[]>([]);

  const { roots, layout, notes } = useMemo(() => {
    const isWord = [...itemKey].length > 1;
    const own = isWord ? null : buildTree(itemKey, chars);
    const trees = own ? own.children : [...new Set(itemKey)].map((c) => buildTree(c, chars));
    const known = trees.filter((t) => chars[t.char] || t.gloss);
    return {
      roots: known,
      layout: layoutTrees(known),
      notes: [...(own?.note ? [own] : []), ...longNotes(known)],
    };
  }, [itemKey, chars]);

  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const draw = () => {
      const origin = box.getBoundingClientRect();
      setLines(
        [...box.querySelectorAll<HTMLElement>("[data-kid]")].map((kid) => {
          const parent = kid.parentElement!.parentElement!.firstElementChild!;
          const p = parent.getBoundingClientRect();
          const k = kid.firstElementChild!.getBoundingClientRect();
          const [x1, y1] = [p.left + p.width / 2 - origin.left, p.bottom - origin.top + 5];
          const [x2, y2] = [k.left + k.width / 2 - origin.left, k.top - origin.top - 5];
          const mid = (y1 + y2) / 2;
          return {
            d: `M${x1} ${y1}C${x1} ${mid} ${x2} ${mid} ${x2} ${y2}`,
            role: kid.dataset.kid ?? "",
          };
        }),
      );
    };
    draw();
    if (typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(draw);
    watch.observe(box);
    return () => watch.disconnect();
  }, [roots]);

  if (roots.length === 0 && notes.length === 0) return null;

  const branch = (node: TreeNode, depth: number, key: number) => {
    const width = treeWidth(node, depth) * layout.scale;
    const role = roleClass(node.role);
    return (
      <div
        key={key}
        className="tree-branch"
        style={{ ["--w" as string]: width, flexGrow: width }}
        data-kid={depth > 0 ? role : undefined}
      >
        <button type="button" className="tree-node" onClick={() => onOpenChar(node.char)}>
          <span className="py">{node.pinyin}</span>
          <span
            className="zh"
            lang="zh-Hans"
            style={zhSize(GLYPH[Math.min(depth, GLYPH.length - 1)] * layout.scale)}
          >
            {node.char}
          </span>
          <span className="tree-gloss">{node.gloss}</span>
          {role && <span className={`tree-role ${role}`}>{node.role}</span>}
        </button>
        {node.children.length > 0 && (
          <div className="tree-kids">{node.children.map((c, i) => branch(c, depth + 1, i))}</div>
        )}
        {node.note && noteFitsInTree(node) && <p className="tree-note">{node.note}</p>}
      </div>
    );
  };

  return (
    <section className="made">
      <h2>Made of</h2>
      {roots.length > 0 && (
        <div className={`tree${layout.stacked ? " is-stacked" : ""}`} ref={ref}>
          <svg className="tree-lines" aria-hidden="true">
            {lines.map((l, i) => (
              <path key={i} d={l.d} className={l.role} />
            ))}
          </svg>
          {roots.map((r, i) => branch(r, 0, i))}
        </div>
      )}
      {notes.length > 0 && (
        <ul className="origins">
          {notes.map((n) => (
            <li key={n.char}>
              <span className="zh" lang="zh-Hans">
                {n.char}
              </span>
              {n.note}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
