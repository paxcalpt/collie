// pi 1.10.0 with the pi-fabric extension over Herdr (field case 2026-12-16): Fabric draws its activity
// panel at the bottom of the screen, under pi's footer and one blank row: a head row naming the session
// (`● SEC-629 …`), one row per agent or shell task (`○ 400a8ff6 spilled · 18h07m · …`, tree rows
// `├─ ○ …`) and `↓ N more`. Its timers tick every second. Before the profile's `footerRows` the frame
// walk found no box under such a panel, and every send was refused `unconfirmed`.

import { describe, expect, it } from "vitest";

import { idleFor, rowsOf } from "../../test/surface-corpus";
import { findInputFrame } from "./frame";

const E = "\x1b";
const paint = (rgb: string, text: string): string => `${E}[0m${E}[38;2;${rgb}m${text}${E}[0m`;
const RULE = paint("115;217;54", "─".repeat(100));
const BOX = [RULE, `${E}[0m${E}[7m ${E}[0m${" ".repeat(99)}`, RULE];
/** An extension's painted footer in pi's place: no cwd row, so only `underPainted` lets it pass. */
const PAINTED_FOOTER = [paint("255;221;51", "🤖 anthropic/model • medium • project • main • ◎ 97.1% • ctx 9% of 1.0m"), paint("244;244;245", "trusted | quota 5h 5% · 7d 14%"), paint("244;244;245", "staging: 4")];
/** pi's own footer: the cwd row, then the token row. */
const PI_FOOTER = [paint("86;95;115", "~/project (main)"), paint("86;95;115", "↑12k ↓3k $0.12 9.1%/200k (auto)   anthropic/model")];
const PANEL = [
  `${paint("115;217;54", "●")} ${paint("255;221;51", "SEC-629")} ${paint("149;169;159", "Commit, check tail")}${paint("86;95;115", " · 4/4 calls · 1 actor · 5 shells · 10s · ↓ to manage")}`,
  `${paint("255;221;51", "○")} ${paint("149;169;159", "worker")}  ${paint("149;169;159", "reading files")}${paint("86;95;115", " · model · 3 calls · 12s")}`,
  `${paint("86;95;115", "├─ ")}${paint("255;221;51", "○")} ${paint("149;169;159", "scout")}  ${paint("149;169;159", "thinking")}`,
  `${paint("255;221;51", "○")} ${paint("149;169;159", "400a8ff6")} ${paint("149;169;159", "spilled")}${paint("86;95;115", " · 18h07m · ")}${paint("149;169;159", "bash run.sh 2>&1 | tee -a /tmp/run.log")}`,
  `${paint("255;221;51", "○")} ${paint("149;169;159", "cb337ebf")} ${paint("149;169;159", "spilled")}${paint("86;95;115", " · 9h22m · ")}${paint("149;169;159", "sleep 43200")}`,
  paint("86;95;115", "↓ 2 more"),
];
const screen = (...parts: string[][]): string => ["done", "", ...parts.flat()].join("\r\n");
const frameOf = (raw: string) => findInputFrame(rowsOf(raw), idleFor("pi")!);

describe("pi's box over the Fabric panel", () => {
  it("finds the box under a painted footer with the panel under it", () => {
    expect(frameOf(screen(BOX, PAINTED_FOOTER))?.bottom).toBe(4);
    expect(frameOf(screen(BOX, PAINTED_FOOTER, [""], PANEL))?.bottom).toBe(4);
  });

  it("finds the box under pi's own footer with the panel under it", () => {
    expect(frameOf(screen(BOX, PI_FOOTER, [""], PANEL))?.bottom).toBe(4);
  });

  it("finds no box when a row that is no panel row stands in the panel", () => {
    const dialog = [...PANEL.slice(0, 2), paint("244;244;245", "Do you want to proceed?"), ...PANEL.slice(2)];
    expect(frameOf(screen(BOX, PAINTED_FOOTER, [""], dialog))).toBeNull();
  });

  it("finds no box when the panel has no blank row over it", () => {
    expect(frameOf(screen(BOX, PAINTED_FOOTER, PANEL))).toBeNull();
  });
});
