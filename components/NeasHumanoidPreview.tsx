"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const teams = [
  ["ENG-01", "Engineering", "Rope access · Renewables · Industrial inspection"],
  ["HSE-02", "HSEQ", "Risk review · Method statements · Compliance"],
  ["PRJ-03", "Projects", "Planning · Resources · Progress intelligence"],
  ["OPS-04", "Operations", "Offshore · Onshore · Power generation"],
];

type HumanoidState = "standby" | "listening" | "thinking" | "speaking";

export default function NeasHumanoidPreview() {
  const [state, setState] = useState<HumanoidState>("standby");

  useEffect(() => {
    const onVoice = (event: Event) => {
      const detail = (event as CustomEvent<{ listening?: boolean }>).detail;
      setState(detail?.listening ? "listening" : "standby");
    };
    const onProcessing = (event: Event) => {
      const detail = (event as CustomEvent<{ processing?: boolean }>).detail;
      setState(detail?.processing ? "thinking" : "standby");
    };
    const onSpeaking = (event: Event) => {
      const detail = (event as CustomEvent<{ speaking?: boolean }>).detail;
      setState(detail?.speaking ? "speaking" : "standby");
    };
    window.addEventListener("neas-ai-voice-state", onVoice);
    window.addEventListener("neas-ai-processing", onProcessing);
    window.addEventListener("neas-ai-speaking", onSpeaking);
    return () => {
      window.removeEventListener("neas-ai-voice-state", onVoice);
      window.removeEventListener("neas-ai-processing", onProcessing);
      window.removeEventListener("neas-ai-speaking", onSpeaking);
    };
  }, []);
  return <main className="neas-humanoid">
    <header className="nh-topbar">
      <Link href="/" className="nh-brand"><span className="nh-mark">N</span><span>NEAS <b>APEX</b><small>HUMANOID LAB</small></span></Link>
      <span className="nh-meta"><i/> LIVE AI STATUS / STATIC PREVIEW</span>
      <Link href="/" className="nh-back">← COMMAND CENTER</Link>
    </header>
    <section className="nh-intro"><p> NEXTEDGE ACCESS SOLUTIONS · AI WORKFORCE</p><h1>Meet the <em>NEAS Sentinel.</em></h1><div>An original humanoid interface concept for engineering intelligence, project coordination and operational support.</div></section>
    <section className="nh-stage" aria-label="Static NEAS Sentinel humanoid preview">
      <div className="nh-grid"/>
      <span className="nh-label nh-left">FIG. 01 / NEAS SENTINEL</span><span className="nh-label nh-right">AI STATE <b>{state.toUpperCase()}</b></span>
      <div className="nh-ring nh-ring-a"/><div className="nh-ring nh-ring-b"/>
      <div className="nh-figure">
        <svg viewBox="0 0 420 520" role="img" aria-labelledby="sentinel-title">
          <title id="sentinel-title">Original geometric NEAS Sentinel humanoid concept</title>
          <defs>
            <linearGradient id="shell" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#31434a"/><stop offset=".5" stopColor="#101d23"/><stop offset="1" stopColor="#070d12"/></linearGradient>
            <linearGradient id="gold" x1="0" y1="0" x2="1" y2="0"><stop stopColor="#6c552d"/><stop offset=".5" stopColor="#e5c27b"/><stop offset="1" stopColor="#72552a"/></linearGradient>
            <radialGradient id="eye"><stop stopColor="#e5ffff"/><stop offset=".35" stopColor="#54dce8"/><stop offset="1" stopColor="#16899b"/></radialGradient>
          </defs>
          <path d="M210 22C133 22 80 78 80 160v60c0 50 31 89 65 109v28l-33 23c-41 29-61 76-68 120h332c-7-44-27-91-68-120l-33-23v-28c34-20 65-59 65-109v-60C340 78 287 22 210 22Z" fill="url(#shell)" stroke="url(#gold)" strokeWidth="2.2"/>
          <path d="M112 158c7-71 45-106 98-106s91 35 98 106l-10 78c-7 46-41 79-88 79s-81-33-88-79Z" fill="#0a151b" stroke="#8c7447" strokeWidth="1.4"/>
          <path d="m124 150 31-39 55-15 55 15 31 39-12 85-31 43-43 14-43-14-31-43Z" fill="none" stroke="#55717a"/>
          <path d="m145 174 42-11 11 18-12 24-37 2Zm130 0-42-11-11 18 12 24 37 2Z" fill="#101f27" stroke="#9d8657"/>
          <ellipse cx="171" cy="185" rx="11" ry="6" fill="url(#eye)"/><ellipse cx="249" cy="185" rx="11" ry="6" fill="url(#eye)"/>
          <path d="m210 180-12 52 12 11 12-11Zm-33 83q33 15 66 0" fill="none" stroke="#b99758" strokeWidth="2" strokeLinecap="round"/>
          <path d="m112 380 98 34 98-34 42 120H70Z" fill="#0b151b" stroke="#927647" strokeWidth="1.5"/>
          <path d="m153 397 57 23 57-23-17 71h-80Z" fill="#0b1820" stroke="#49616a"/>
          <path d="m183 429 27-11 27 11-7 21-20 12-20-12Z" fill="#112b35" stroke="#51b9c4"/><circle cx="210" cy="441" r="8" fill="url(#eye)"/>
          <path d="M210 23V4M80 160H48M340 160h32" stroke="#b99657"/><circle cx="210" cy="4" r="3" fill="#dfc17e"/><circle cx="48" cy="160" r="3" fill="#dfc17e"/><circle cx="372" cy="160" r="3" fill="#dfc17e"/>
        </svg>
      </div>
      <div className="nh-side nh-side-l"><b>PERCEPTION</b><small>Engineering context</small></div><div className="nh-side nh-side-r"><b>INTELLIGENCE</b><small>NEAS AI Core connection</small></div>
      <span className="nh-caption">NEAS SENTINEL · CONCEPT 001 · STATIC RENDER</span>
    </section>
    <section className="nh-lower">
      <div className="nh-panel"><p className="nh-kicker">SPECIALIST CONTEXT</p><h2>Built around NEAS operations</h2><div className="nh-modules">{teams.map(([code,name,desc])=><article key={code}><small>{code}</small><h3>{name}</h3><p>{desc}</p></article>)}</div></div>
      <aside className="nh-panel"><p className="nh-kicker">SEPARATE FUTURE PHASES</p><article className="nh-phase"><small>PHASE 02</small><div><b>Humanoid assembly</b><p>Separate module · Not activated</p></div><strong>PLANNED</strong></article><article className="nh-phase"><small>PHASE 03</small><div><b>Optional camera tracking</b><p>Permission-gated · Camera remains off</p></div><strong>OFF</strong></article><p className="nh-note">The humanoid visual remains static. Its status follows the existing voice assistant events. Microphone access remains user-initiated; no camera, animation loop or device tracking starts on this page.</p></aside>
    </section>
    <footer className="nh-footer"><span>© {new Date().getFullYear()} NEXTEDGE ACCESS SOLUTIONS</span><span>ORIGINAL NEAS DESIGN · NO THIRD-PARTY HUMANOID ASSETS</span></footer>
  </main>;
}
