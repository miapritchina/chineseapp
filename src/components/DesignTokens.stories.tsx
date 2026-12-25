import { useEffect, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Entity } from "./Entity";

// Reads the live computed values of the custom properties in styles.css,
// so this page can never drift from the code.

const COLOR_GROUPS: Record<string, string[]> = {
  Ink: ["--bg", "--ink", "--mut", "--dim", "--line"],
  Meaning: ["--red", "--gold", "--green"],
  "Made of": ["--role-meaning", "--role-sound"],
};

const CHAR_SIZES = [218, 112, 84, 60, 42];

function useToken(name: string): string {
  const [v, setV] = useState("");
  useEffect(() => {
    setV(getComputedStyle(document.documentElement).getPropertyValue(name).trim());
  }, [name]);
  return v;
}

function Swatch({ token }: { token: string }) {
  const value = useToken(token);
  if (!value) return null;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13 }}>
      <span
        style={{
          width: 28,
          height: 28,
          borderRadius: 6,
          background: `var(${token})`,
          border: "1px solid var(--line)",
          flex: "none",
        }}
      />
      <code style={{ minWidth: 190 }}>{token}</code>
      <span style={{ color: "var(--mut)" }}>{value}</span>
    </div>
  );
}

function TokenGallery() {
  return (
    <div style={{ display: "grid", gap: 28, padding: 24, maxWidth: 560 }}>
      {Object.entries(COLOR_GROUPS).map(([group, tokens]) => (
        <section key={group}>
          <h3
            style={{
              margin: "0 0 10px",
              fontSize: 14,
              textTransform: "uppercase",
              letterSpacing: 1,
            }}
          >
            {group}
          </h3>
          <div style={{ display: "grid", gap: 6 }}>
            {tokens.map((t) => (
              <Swatch key={t} token={t} />
            ))}
          </div>
        </section>
      ))}
      <section>
        <h3
          style={{ margin: "0 0 10px", fontSize: 14, textTransform: "uppercase", letterSpacing: 1 }}
        >
          Character sizes, in layout units
        </h3>
        <div style={{ display: "grid", gap: 8 }}>
          {CHAR_SIZES.map((s) => (
            <div key={s} style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <code style={{ minWidth: 50, fontSize: 12 }}>{s}</code>
              <Entity itemKey="好" size={s} />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

const meta = {
  title: "Design System/Tokens",
  component: TokenGallery,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof TokenGallery>;
export default meta;

export const Tokens: StoryObj<typeof meta> = {};
