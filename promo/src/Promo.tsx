import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import {
  AbsoluteFill,
  Html5Audio,
  Img,
  Sequence,
  continueRender,
  delayRender,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "@fontsource/ibm-plex-mono/700.css";

export const FPS = 30;

// The app's zellige palette.
const C = {
  page: "#f7f8f6",
  panel: "#eef1ee",
  line: "#d9e0da",
  ink: "#17201b",
  muted: "#5d6861",
  primary: "#087a32",
  white: "#ffffff",
  dark: "#1f2421",
};
const FONT = '"IBM Plex Mono", monospace';
const LINK = "github.com/YASSINE-azmi/ZlijaNote";

/**
 * Scene lengths in frames (30 fps). Each fits its voice line (public/voice/N.mp3, starting
 * VOICE_LEAD frames in) with a short breath after it, so the voice flows without gaps.
 * Re-measure these if a voice clip is replaced.
 */
const VOICE_LEAD = 6;
const LENGTHS = { logo: 66, file: 141, visual: 151, code: 96, browser: 134, end: 166 };
const SCENES = Object.fromEntries(
  Object.entries(LENGTHS).map(([name, len], i, all) => [name, [all.slice(0, i).reduce((sum, [, l]) => sum + l, 0), len]]),
) as Record<keyof typeof LENGTHS, readonly [number, number]>;
export const DURATION = Object.values(LENGTHS).reduce((sum, l) => sum + l, 0);

export function Promo() {
  const { width, height } = useVideoConfig();
  // Fonts must be ready before a frame is captured.
  const [fontsHandle] = useState(() => delayRender("Loading IBM Plex Mono"));
  useEffect(() => {
    Promise.all(["400", "500", "700"].map((w) => document.fonts.load(`${w} 32px "IBM Plex Mono"`))).then(() =>
      continueRender(fontsHandle),
    );
  }, [fontsHandle]);

  // Everything is drawn on a stage 1080 units tall; 16:9 just gets a wider stage.
  const scale = height / 1080;
  const stageWidth = width / scale;

  return (
    <AbsoluteFill style={{ background: C.page, fontFamily: FONT, color: C.ink }}>
      <div
        style={{
          position: "absolute",
          width: stageWidth,
          height: 1080,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
          overflow: "hidden",
        }}
      >
        <Background />
        {Object.entries(SCENES).map(([name, [from, duration]]) => (
          <Sequence key={name} from={from} durationInFrames={duration}>
            <Fade duration={duration} first={name === "logo"} last={name === "end"}>
              {name === "logo" && <LogoScene />}
              {name === "file" && <FileScene />}
              {name === "visual" && <VisualScene />}
              {name === "code" && <CodeScene />}
              {name === "browser" && <BrowserScene />}
              {name === "end" && <EndScene />}
            </Fade>
          </Sequence>
        ))}
      </div>
      {/* Background music sits well under the voice; the track itself fades in and out. */}
      <Html5Audio src={staticFile("music.wav")} volume={0.15} />
      {/* Voice-over: public/voice/1..6.mp3, one per scene. */}
      {Object.values(SCENES).map(([from], i) => (
        <Sequence key={i} from={from + VOICE_LEAD} layout="none">
          <Html5Audio src={staticFile(`voice/${i + 1}.mp3`)} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
}

/** Fades a scene in and out (not in at the very start, not out at the very end). */
function Fade({ duration, first, last, children }: { duration: number; first: boolean; last: boolean; children: ReactNode }) {
  const frame = useCurrentFrame();
  const fadeIn = first ? 1 : interpolate(frame, [0, 10], [0, 1], { extrapolateRight: "clamp" });
  const fadeOut = last ? 1 : interpolate(frame, [duration - 10, duration], [1, 0], { extrapolateLeft: "clamp" });
  return <AbsoluteFill style={{ opacity: Math.min(fadeIn, fadeOut) }}>{children}</AbsoluteFill>;
}

/** A few faint zellige stars drifting slowly behind everything. */
function Background() {
  const frame = useCurrentFrame();
  const stars = [
    { x: -60, y: -80, size: 420, speed: 0.08 },
    { x: 1500, y: 640, size: 520, speed: -0.06 },
    { x: 900, y: -260, size: 300, speed: 0.1 },
  ];
  return (
    <>
      {stars.map((s, i) => (
        <svg
          key={i}
          viewBox="0 0 36 36"
          width={s.size}
          height={s.size}
          style={{ position: "absolute", left: s.x, top: s.y, opacity: 0.05, transform: `rotate(${frame * s.speed}deg)` }}
        >
          <path d={STAR} fill={C.primary} />
        </svg>
      ))}
    </>
  );
}

// The 8-point zellige star from the ZlijaNote mark.
const STAR =
  "M18 7.2L21.1 10.5166L25.6368 10.3632L25.4834 14.9003L28.8 18L25.4834 21.0997L25.6368 25.6368L21.0997 25.4834L18 28.8L14.9003 25.4834L10.3632 25.6368L10.5166 21.0997L7.2 18L10.5166 14.9003L10.3632 10.3632L14.9003 10.5166Z";

function useSpring(delay = 0, damping = 14) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - delay, fps, config: { damping } });
}

/** The big line of text each scene tells. */
function Caption({ children, delay = 0, top = 120 }: { children: ReactNode; delay?: number; top?: number }) {
  const p = useSpring(delay, 18);
  return (
    <div
      style={{
        position: "absolute",
        top,
        left: 0,
        right: 0,
        padding: "0 60px",
        textAlign: "center",
        fontSize: 58,
        fontWeight: 700,
        letterSpacing: -1.5,
        opacity: p,
        transform: `translateY(${(1 - p) * 30}px)`,
      }}
    >
      {children}
    </div>
  );
}

const centered: CSSProperties = { position: "absolute", left: 0, right: 0, display: "flex", justifyContent: "center" };

function LogoScene() {
  const frame = useCurrentFrame();
  const mark = useSpring(0, 12);
  const word = interpolate(frame, [16, 30], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ position: "relative", width: 900, height: 180, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Img
          src={staticFile("logo-mark.svg")}
          style={{
            position: "absolute",
            width: 180,
            height: 180,
            opacity: 1 - word,
            transform: `scale(${mark}) rotate(${(1 - mark) * -90}deg)`,
          }}
        />
        <Img src={staticFile("logo-full.svg")} style={{ width: 900, opacity: word, transform: `scale(${0.92 + word * 0.08})` }} />
      </div>
    </AbsoluteFill>
  );
}

function FileScene() {
  const frame = useCurrentFrame();
  // The note card turns over and comes back as the .html file it really is.
  const turn = interpolate(frame, [45, 75], [0, 180], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const showFile = turn > 90;
  return (
    <AbsoluteFill>
      <Caption>Your notes are real HTML files.</Caption>
      <div style={{ ...centered, top: 330 }}>
        <div
          style={{
            width: 520,
            height: 560,
            borderRadius: 28,
            background: C.white,
            border: `3px solid ${showFile ? C.primary : C.line}`,
            boxShadow: "0 30px 60px rgba(23,32,27,0.12)",
            transform: `perspective(1400px) rotateY(${showFile ? turn - 180 : turn}deg)`,
            padding: 40,
            display: "flex",
            flexDirection: "column",
            gap: 18,
          }}
        >
          {showFile ? (
            <>
              <div style={{ fontSize: 120, fontWeight: 700, color: C.primary, marginTop: 70, textAlign: "center" }}>&lt;/&gt;</div>
              <div style={{ fontSize: 34, fontWeight: 700, textAlign: "center" }}>rust-ownership.html</div>
              <div style={{ fontSize: 24, color: C.muted, textAlign: "center" }}>opens in any browser</div>
            </>
          ) : (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <Star size={36} />
                <span style={{ fontSize: 36, fontWeight: 700 }}>Rust Ownership</span>
              </div>
              <Lines count={6} />
              <div style={{ marginTop: "auto", fontSize: 22, color: C.muted }}>#rust · 3 minutes ago</div>
            </>
          )}
        </div>
      </div>
    </AbsoluteFill>
  );
}

function Star({ size, color = C.primary }: { size: number; color?: string }) {
  return (
    <svg viewBox="0 0 36 36" width={size} height={size}>
      <rect width="36" height="36" rx="4" fill={color} />
      <path d={STAR} fill={C.page} />
    </svg>
  );
}

function Lines({ count, width = 100 }: { count: number; width?: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} style={{ height: 14, borderRadius: 7, background: C.line, width: `${i === count - 1 ? width * 0.6 : width}%` }} />
      ))}
    </div>
  );
}

/** The three blocks that land on the page, in the Visual editor scene. */
const BLOCKS = [
  { label: "Heading", start: 20 },
  { label: "Card", start: 60 },
  { label: "Checklist", start: 100 },
];

function VisualScene() {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill>
      <Caption>Design them visually…</Caption>
      <div style={{ ...centered, top: 280, gap: 40 }}>
        {/* The note page */}
        <div
          style={{
            width: 640,
            height: 680,
            borderRadius: 24,
            background: C.white,
            boxShadow: "0 30px 60px rgba(23,32,27,0.12)",
            padding: 44,
            display: "flex",
            flexDirection: "column",
            gap: 26,
          }}
        >
          {BLOCKS.map((block) => {
            const p = spring({ frame: frame - block.start - 18, fps: FPS, config: { damping: 13 } });
            return (
              <div key={block.label} style={{ opacity: p, transform: `translateY(${(1 - p) * -40}px)` }}>
                <PageBlock label={block.label} />
              </div>
            );
          })}
        </div>
        {/* The Components panel; each tile lifts as it is dragged. */}
        <div style={{ display: "flex", flexDirection: "column", gap: 18, paddingTop: 20 }}>
          <div style={{ fontSize: 26, fontWeight: 700, marginBottom: 4 }}>Components</div>
          {BLOCKS.map((block) => {
            const lift = interpolate(frame, [block.start, block.start + 8, block.start + 20], [0, 1, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
            return (
              <div
                key={block.label}
                style={{
                  width: 220,
                  padding: "20px 0",
                  borderRadius: 16,
                  border: `2px solid ${lift > 0.1 ? C.primary : C.line}`,
                  background: C.white,
                  textAlign: "center",
                  fontSize: 26,
                  fontWeight: 500,
                  color: lift > 0.1 ? C.primary : C.ink,
                  transform: `translateX(${lift * -60}px) scale(${1 + lift * 0.06})`,
                  boxShadow: lift > 0.1 ? "0 16px 30px rgba(8,122,50,0.2)" : "none",
                }}
              >
                {block.label}
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
}

function PageBlock({ label }: { label: string }) {
  if (label === "Heading") return <div style={{ fontSize: 50, fontWeight: 700, color: C.primary }}>Ownership</div>;
  if (label === "Card")
    return (
      <div style={{ border: `2px solid ${C.line}`, borderRadius: 18, padding: 26 }}>
        <div style={{ fontSize: 30, fontWeight: 700, marginBottom: 14 }}>Moves</div>
        <Lines count={3} />
      </div>
    );
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14, fontSize: 28 }}>
      {["Read chapter 4", "Do the exercises"].map((task, i) => (
        <div key={task} style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div
            style={{
              width: 30,
              height: 30,
              borderRadius: 6,
              border: `3px solid ${C.primary}`,
              background: i === 0 ? C.primary : "transparent",
              color: C.white,
              fontSize: 22,
              textAlign: "center",
              lineHeight: "24px",
            }}
          >
            {i === 0 ? "✓" : ""}
          </div>
          {task}
        </div>
      ))}
    </div>
  );
}

const CODE = ["<h1>Ownership</h1>", "<p>Each value has", "   one owner.</p>", "", "h1 { color: #087a32 }"];

function CodeScene() {
  const frame = useCurrentFrame();
  // Types about one character per frame, after a short pause.
  const typed = Math.max(0, Math.floor((frame - 15) * 1.1));
  let budget = typed;
  const lines = CODE.map((line) => {
    const shown = line.slice(0, Math.max(0, budget));
    budget -= line.length + 1;
    return shown;
  });
  const done = (n: number) => lines[n] === CODE[n];
  return (
    <AbsoluteFill>
      <Caption>…or write the code yourself.</Caption>
      <div style={{ ...centered, top: 300, gap: 30 }}>
        <div
          style={{
            width: 500,
            height: 520,
            borderRadius: 24,
            background: C.dark,
            color: "#e8efe9",
            padding: "36px 32px",
            fontSize: 28,
            lineHeight: 1.7,
            boxShadow: "0 30px 60px rgba(23,32,27,0.18)",
          }}
        >
          {lines.map((line, i) => (
            <div key={i} style={{ whiteSpace: "pre", color: i === 4 ? "#9fd3ad" : undefined }}>
              <span style={{ color: "#6c7a70", marginRight: 22 }}>{i + 1}</span>
              {line}
              {line.length < CODE[i].length && line.length > 0 && <span style={{ opacity: frame % 20 < 10 ? 1 : 0 }}>▍</span>}
            </div>
          ))}
        </div>
        <div
          style={{
            width: 440,
            height: 520,
            borderRadius: 24,
            background: C.white,
            padding: 44,
            boxShadow: "0 30px 60px rgba(23,32,27,0.12)",
          }}
        >
          <div style={{ fontSize: 22, color: C.muted, marginBottom: 20 }}>Preview</div>
          {done(0) && <div style={{ fontSize: 50, fontWeight: 700, color: done(4) ? C.primary : C.ink }}>Ownership</div>}
          {done(2) && <div style={{ fontSize: 28, marginTop: 20 }}>Each value has one owner.</div>}
        </div>
      </div>
    </AbsoluteFill>
  );
}

function BrowserScene() {
  const pills = ["Local-first", "No account", "No lock-in"];
  return (
    <AbsoluteFill>
      <Caption>Open them anywhere.</Caption>
      <div style={{ ...centered, top: 260 }}>
        <div style={{ width: 980, borderRadius: 22, overflow: "hidden", boxShadow: "0 30px 70px rgba(23,32,27,0.18)", background: C.white }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "18px 24px", background: C.panel }}>
            {["#e5786d", "#e9c46a", "#6dbf7e"].map((c) => (
              <div key={c} style={{ width: 18, height: 18, borderRadius: 9, background: c }} />
            ))}
            <div
              style={{
                marginLeft: 16,
                flex: 1,
                padding: "10px 20px",
                borderRadius: 12,
                background: C.white,
                fontSize: 22,
                color: C.muted,
                whiteSpace: "nowrap",
                overflow: "hidden",
              }}
            >
              file:///Notes/Rust/notes/rust-ownership.html
            </div>
          </div>
          <div style={{ padding: "40px 70px", display: "flex", flexDirection: "column", gap: 24 }}>
            <PageBlock label="Heading" />
            <PageBlock label="Card" />
            <PageBlock label="Checklist" />
          </div>
        </div>
      </div>
      <div style={{ ...centered, top: 920, gap: 22 }}>
        {pills.map((pill, i) => (
          <Pill key={pill} delay={45 + i * 12}>
            {pill}
          </Pill>
        ))}
      </div>
    </AbsoluteFill>
  );
}

function Pill({ children, delay }: { children: ReactNode; delay: number }) {
  const p = useSpring(delay, 12);
  return (
    <div
      style={{
        padding: "16px 32px",
        borderRadius: 999,
        background: C.primary,
        color: C.white,
        fontSize: 30,
        fontWeight: 700,
        opacity: p,
        transform: `scale(${0.6 + p * 0.4})`,
      }}
    >
      {children}
    </div>
  );
}

function EndScene() {
  const frame = useCurrentFrame();
  const logo = useSpring(0, 16);
  const text = interpolate(frame, [20, 40], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const link = interpolate(frame, [40, 60], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 50 }}>
      <Img src={staticFile("logo-full.svg")} style={{ width: 760, opacity: logo, transform: `scale(${0.9 + logo * 0.1})` }} />
      <div style={{ fontSize: 44, fontWeight: 700, opacity: text, textAlign: "center", padding: "0 60px" }}>
        Free &amp; open source · Windows &amp; Linux
      </div>
      <div
        style={{
          fontSize: 34,
          fontWeight: 500,
          color: C.white,
          background: C.primary,
          padding: "18px 36px",
          borderRadius: 16,
          opacity: link,
        }}
      >
        {LINK}
      </div>
    </AbsoluteFill>
  );
}
