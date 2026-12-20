"use client";

import { useEffect, useRef, useState } from "react";

interface BeltCardSpec {
  id: string;
  metricValue: string;
  metricLabelEn: string;
  metricLabelHi: string;
  code: string;
}

const BELT_CARDS: readonly BeltCardSpec[] = [
  {
    id: "competency",
    metricValue: "94%",
    metricLabelEn: "Verified",
    metricLabelHi: "सत्यापित",
    code: `{
  "table": "CompetencyEvidence",
  "mode": "APPEND_ONLY",
  "competency": "STAT-101",
  "source": "COURSE_COMPLETION",
  "level": 4,
  "weight": 0.85,
  "validityMonths": 24,
  // verified: 94% confidence
  "auditAction": "EVIDENCE_APPENDED"
}`,
  },
  {
    id: "gaps",
    metricValue: "L2 → L4",
    metricLabelEn: "Gap Exact",
    metricLabelHi: "सटीक अंतराल",
    code: `{
  "engine": "gap-domain.ts",
  "kind": "CURRENT_ROLE",
  "competency": "TECH-201",
  "targetLevel": 4,
  "effectiveLevel": 2,
  "gapLevels": 2,
  "priority": "CRITICAL",
  "needsDiagnostic": false,
  // deterministic SQL + pure math
  "status": "ACTION_REQUIRED"
}`,
  },
  {
    id: "idp",
    metricValue: "W1–W8",
    metricLabelEn: "DAG Valid",
    metricLabelHi: "DAG मान्य",
    code: `{
  "plan": "IdpPlan",
  "weeklyHourBudget": 4,
  "horizonWeeks": 8,
  "chain": [
    "IGOT-TECH-101",
    "NSSTA-TECH-201"
  ],
  "prerequisiteOrder": "VALID",
  "tpacSeatsAvailable": 14,
  // zero redundant courses
  "totalPlannedHours": 26.5
}`,
  },
  {
    id: "proctor",
    metricValue: "0 / 3",
    metricLabelEn: "Proctored",
    metricLabelHi: "निरीक्षित",
    code: `{
  "entity": "AssessmentAttempt",
  "detector": "BlazeFace Local",
  "fullscreenLock": true,
  "strikeCount": 0,
  "proctoringStatus": "CLEAN",
  "citation": "PLFS-2026 · p.4",
  "questionStatus": "ACTIVE",
  // zero frames leave browser
  "smeVerified": true
}`,
  },
  {
    id: "heatmap",
    metricValue: "+1.2L",
    metricLabelEn: "Live DB",
    metricLabelHi: "लाइव DB",
    code: `{
  "query": "DivisionHeatmap",
  "divisions": [
    "NAD", "SDRD", "DIID", "NSSTA"
  ],
  "avgLiftLevels": 1.2,
  "pairedObservations": 48,
  "lowMasteryFlags": 0,
  "sdmxCompatible": true,
  // pre/post verified delta
  "source": "PostgreSQL + pgvector"
}`,
  },
  {
    id: "audit",
    metricValue: "100%",
    metricLabelEn: "Immutable",
    metricLabelHi: "अपरिवर्तनीय",
    code: `{
  "log": "AuditLog",
  "action": "GOVERNANCE_TRANSITION",
  "actorRole": "ADMIN",
  "scopeCheck": "ABAC_PASSED",
  "entityType": "TrainingBatch",
  "transaction": "ATOMIC",
  "csvSafety": "FORMULA_ESCAPED",
  // immutable compliance record
  "retention": "PERMANENT"
}`,
  },
];

function hash32(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function renderMiniAppCard(id: string) {
  if (id === "competency") {
    return (
      <div className="sk-belt-card-inner flex flex-col justify-between bg-[#14171D] p-[5cqw] text-white">
        <div className="flex items-center justify-between border-b border-white/10 pb-[3cqw]">
          <div className="flex items-center gap-[2cqw]">
            <span className="flex h-[6.5cqw] w-[6.5cqw] items-center justify-center rounded-[1.5cqw] bg-[#FF5A1F] font-mono text-[2.6cqw] font-bold">
              SK
            </span>
            <span className="text-[3.1cqw] font-semibold tracking-tight">SankhyaKarm</span>
          </div>
          <span className="rounded-full bg-emerald-500/20 px-[2.4cqw] py-[0.8cqw] font-mono text-[2.2cqw] font-semibold text-emerald-300">
            VERIFIED
          </span>
        </div>

        <div className="space-y-[2.5cqw]">
          <p className="font-mono text-[2.2cqw] uppercase tracking-wider text-slate-400">
            Competency Matrix · FRAC
          </p>
          <p className="text-[6.2cqw] font-bold leading-none tracking-tight">
            84% <span className="font-mono text-[2.8cqw] font-normal text-slate-400">8 Skills</span>
          </p>
          <div className="space-y-[1.8cqw] pt-[1cqw]">
            {[
              { code: "STAT-101", pct: "80%", color: "bg-emerald-400" },
              { code: "TECH-101", pct: "60%", color: "bg-[#FF5A1F]" },
              { code: "DGOV-101", pct: "80%", color: "bg-sky-400" },
              { code: "BEHV-101", pct: "60%", color: "bg-amber-400" },
            ].map((bar) => (
              <div key={bar.code} className="flex items-center gap-[2cqw]">
                <span className="w-[16cqw] font-mono text-[2.1cqw] text-slate-300">
                  {bar.code}
                </span>
                <div className="h-[2.2cqw] flex-1 overflow-hidden rounded-full bg-white/10">
                  <div className={`h-full rounded-full ${bar.color}`} style={{ width: bar.pct }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between font-mono text-[2.1cqw] text-slate-400">
          <span>Append-only ledger</span>
          <span className="text-emerald-300">24 mo validity</span>
        </div>
      </div>
    );
  }

  if (id === "gaps") {
    return (
      <div
        className="sk-belt-card-inner flex flex-col justify-between p-[5cqw] text-[#2A1406]"
        style={{
          background: "linear-gradient(155deg, #FF6A1F 0%, #FF9A4A 48%, #EFD9C4 100%)",
        }}
      >
        <div className="flex items-center justify-between border-b border-[#2A1406]/15 pb-[3cqw]">
          <div className="flex items-center gap-[2cqw]">
            <span className="flex h-[6.5cqw] w-[6.5cqw] items-center justify-center rounded-[1.5cqw] bg-[#2A1406] font-mono text-[2.6cqw] font-bold text-white">
              SK
            </span>
            <span className="text-[3.1cqw] font-semibold tracking-tight">Gap Engine</span>
          </div>
          <span className="rounded-full bg-[#2A1406] px-[2.4cqw] py-[0.8cqw] font-mono text-[2.1cqw] font-semibold text-white">
            CRITICAL
          </span>
        </div>

        <div className="space-y-[2.2cqw]">
          <p className="font-mono text-[2.2cqw] uppercase tracking-wider text-[#2A1406]/70">
            Efficiency vs Execution
          </p>
          <p className="text-[6.8cqw] font-bold leading-none tracking-tight">L2 → L4</p>
          <p className="text-[2.8cqw] font-medium text-[#2A1406]/85">
            SQL &amp; Microdata Pipelines · Current Role
          </p>
          <div className="grid grid-cols-5 gap-[1.4cqw] pt-[2cqw]">
            {[1, 2, 3, 4, 5].map((lvl) => (
              <div
                key={lvl}
                className={`h-[4cqw] rounded-[1cqw] ${
                  lvl <= 2
                    ? "bg-[#2A1406]"
                    : lvl <= 4
                      ? "border-[0.4cqw] border-dashed border-[#2A1406]/70 bg-white/40"
                      : "bg-white/25"
                }`}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between font-mono text-[2.1cqw] text-[#2A1406]/80">
          <span>Deterministic rule</span>
          <span>Gap: -2 Levels</span>
        </div>
      </div>
    );
  }

  if (id === "idp") {
    return (
      <div className="sk-belt-card-inner flex flex-col justify-between bg-[#141820] p-[5cqw] text-white">
        <div className="flex items-center justify-between border-b border-white/10 pb-[3cqw]">
          <div className="flex items-center gap-[2cqw]">
            <span className="flex h-[6.5cqw] w-[6.5cqw] items-center justify-center rounded-[1.5cqw] bg-white font-mono text-[2.6cqw] font-bold text-[#141820]">
              SK
            </span>
            <span className="text-[3.1cqw] font-semibold tracking-tight">IDP Planner</span>
          </div>
          <span className="rounded-full bg-[#FF5A1F]/20 px-[2.4cqw] py-[0.8cqw] font-mono text-[2.1cqw] font-semibold text-[#FFA480]">
            4h / wk
          </span>
        </div>

        <div className="space-y-[2.6cqw]">
          <p className="font-mono text-[2.2cqw] uppercase tracking-wider text-slate-400">
            Constraint-Aware Pathway
          </p>
          <div className="space-y-[2cqw]">
            <div className="rounded-[2cqw] border border-white/10 bg-white/5 p-[2.6cqw]">
              <div className="flex justify-between font-mono text-[2.1cqw] text-emerald-300">
                <span>W1–W3</span>
                <span>iGOT Self-Paced</span>
              </div>
              <p className="mt-[0.8cqw] text-[2.9cqw] font-semibold">
                IGOT-TECH-101 · Python Foundations
              </p>
            </div>
            <div className="ml-[4cqw] h-[2cqw] w-[0.5cqw] bg-[#FF5A1F]" />
            <div className="rounded-[2cqw] border border-[#FF5A1F]/40 bg-[#FF5A1F]/10 p-[2.6cqw]">
              <div className="flex justify-between font-mono text-[2.1cqw] text-[#FFA480]">
                <span>W4–W6</span>
                <span>NSSTA TPAC</span>
              </div>
              <p className="mt-[0.8cqw] text-[2.9cqw] font-semibold">
                NSSTA-TECH-201 · Survey Pipelines
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between font-mono text-[2.1cqw] text-slate-400">
          <span>Prerequisite DAG</span>
          <span className="text-white">26.5 / 32 hrs</span>
        </div>
      </div>
    );
  }

  if (id === "proctor") {
    return (
      <div className="sk-belt-card-inner flex flex-col justify-between bg-[#181412] p-[5cqw] text-white">
        <div className="flex items-center justify-between border-b border-white/10 pb-[3cqw]">
          <div className="flex items-center gap-[2cqw]">
            <span className="flex h-[6.5cqw] w-[6.5cqw] items-center justify-center rounded-[1.5cqw] bg-emerald-600 font-mono text-[2.6cqw] font-bold">
              SK
            </span>
            <span className="text-[3.1cqw] font-semibold tracking-tight">Exam Guard</span>
          </div>
          <span className="rounded-full bg-emerald-500/20 px-[2.4cqw] py-[0.8cqw] font-mono text-[2.1cqw] font-semibold text-emerald-300">
            FACE LOCKED
          </span>
        </div>

        <div className="space-y-[2.6cqw]">
          <div className="relative flex h-[22cqw] items-center justify-center rounded-[2cqw] border border-white/15 bg-black/40">
            <div className="h-[13cqw] w-[13cqw] rounded-[1.8cqw] border-[0.5cqw] border-emerald-400" />
            <span className="absolute left-[2.5cqw] top-[2cqw] font-mono text-[1.9cqw] text-emerald-300">
              ● LOCAL EDGE ML
            </span>
            <span className="absolute bottom-[2cqw] right-[2.5cqw] font-mono text-[1.9cqw] text-slate-300">
              0 / 3 STRIKES
            </span>
          </div>
          <div className="rounded-[2cqw] border border-white/10 bg-white/5 p-[2.6cqw]">
            <p className="font-mono text-[2cqw] text-[#FFA480]">ACTIVE · APPLY · p.4</p>
            <p className="mt-[0.6cqw] text-[2.6cqw] leading-snug text-slate-200">
              Which sampling stage minimizes variance across rural strata?
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between font-mono text-[2.1cqw] text-slate-400">
          <span>Fullscreen locked</span>
          <span className="text-emerald-300">Zero video upload</span>
        </div>
      </div>
    );
  }

  if (id === "heatmap") {
    return (
      <div className="sk-belt-card-inner flex flex-col justify-between bg-[#0F172A] p-[5cqw] text-white">
        <div className="flex items-center justify-between border-b border-white/10 pb-[3cqw]">
          <div className="flex items-center gap-[2cqw]">
            <span className="flex h-[6.5cqw] w-[6.5cqw] items-center justify-center rounded-[1.5cqw] bg-[#FF5A1F] font-mono text-[2.6cqw] font-bold">
              SK
            </span>
            <span className="text-[3.1cqw] font-semibold tracking-tight">DIID Heatmap</span>
          </div>
          <span className="rounded-full bg-white/10 px-[2.4cqw] py-[0.8cqw] font-mono text-[2.1cqw] font-semibold text-emerald-300">
            +1.2L Lift
          </span>
        </div>

        <div className="space-y-[2.2cqw]">
          <p className="font-mono text-[2.2cqw] uppercase tracking-wider text-slate-400">
            Division × FRAC Domain
          </p>
          <div className="grid grid-cols-5 gap-[1.4cqw] font-mono text-[2cqw]">
            {["", "ST", "TC", "DG", "BH"].map((h) => (
              <span key={h} className="text-center text-slate-400">
                {h}
              </span>
            ))}
            {[
              { div: "NAD", cells: ["bg-emerald-600", "bg-amber-600", "bg-emerald-700", "bg-blue-700"] },
              { div: "SDRD", cells: ["bg-emerald-700", "bg-[#FF5A1F]", "bg-amber-600", "bg-emerald-600"] },
              { div: "DIID", cells: ["bg-blue-700", "bg-emerald-600", "bg-emerald-500", "bg-emerald-700"] },
              { div: "NSSTA", cells: ["bg-emerald-500", "bg-blue-600", "bg-emerald-600", "bg-emerald-500"] },
            ].map((row) => (
              <div key={row.div} className="contents">
                <span className="flex items-center text-[1.9cqw] text-slate-300">{row.div}</span>
                {row.cells.map((cls, i) => (
                  <span key={`${row.div}-${i}`} className={`h-[6cqw] rounded-[1cqw] ${cls}`} />
                ))}
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between font-mono text-[2.1cqw] text-slate-400">
          <span>TPAC demand forecast</span>
          <span className="text-white">Live PostgreSQL</span>
        </div>
      </div>
    );
  }

  return (
    <div className="sk-belt-card-inner flex flex-col justify-between bg-[#E9ECF1] p-[5cqw] text-[#121A2A]">
      <div className="flex items-center justify-between border-b border-[#121A2A]/12 pb-[3cqw]">
        <div className="flex items-center gap-[2cqw]">
          <span className="flex h-[6.5cqw] w-[6.5cqw] items-center justify-center rounded-[1.5cqw] bg-[#121A2A] font-mono text-[2.6cqw] font-bold text-white">
            SK
          </span>
          <span className="text-[3.1cqw] font-semibold tracking-tight">Audit Trail</span>
        </div>
        <span className="rounded-full bg-[#121A2A] px-[2.4cqw] py-[0.8cqw] font-mono text-[2.1cqw] font-semibold text-white">
          ABAC OK
        </span>
      </div>

      <div className="space-y-[2cqw]">
        <p className="font-mono text-[2.2cqw] uppercase tracking-wider text-slate-500">
          Immutable Compliance Log
        </p>
        {[
          { tag: "ROLE_CHANGED", note: "Session revoked · transactional" },
          { tag: "ASSESSMENT_SUBMITTED", note: "Proctor CLEAN · 0 strikes" },
          { tag: "GOVERNANCE_TRANSITION", note: "DRAFT → ACTIVE published" },
        ].map((item) => (
          <div
            key={item.tag}
            className="rounded-[1.6cqw] border border-[#121A2A]/12 bg-white px-[2.8cqw] py-[2cqw]"
          >
            <p className="font-mono text-[2.1cqw] font-bold text-[#FF5A1F]">{item.tag}</p>
            <p className="mt-[0.4cqw] text-[2.3cqw] text-slate-600">{item.note}</p>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between font-mono text-[2.1cqw] text-slate-600">
        <span>Formula-safe CSV</span>
        <span className="font-semibold text-[#121A2A]">250+ events</span>
      </div>
    </div>
  );
}

export function ScannerBelt({ locale }: { locale: "en" | "hi" }) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const codeRefs = useRef<Array<HTMLPreElement | null>>([]);
  const metricValueRef = useRef<HTMLSpanElement | null>(null);
  const metricLabelRef = useRef<HTMLSpanElement | null>(null);

  const [hovered, setHovered] = useState(false);
  const hoveredRef = useRef(false);
  hoveredRef.current = hovered;

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let stageW = stage.clientWidth || 1200;
    let stageH = stage.clientHeight || 420;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      stageW = stage.clientWidth || window.innerWidth;
      stageH = stage.clientHeight || 420;
      canvas.width = Math.round(stageW * dpr);
      canvas.height = Math.round(stageH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const getMetrics = () => {
      const cardW = Math.max(210, Math.min(340, stageW * 0.25));
      const cardH = Math.round(cardW * 0.92);
      const gap = Math.max(26, Math.round(cardW * 0.16));
      const stride = cardW + gap;
      const trackLen = stride * BELT_CARDS.length;
      const cardTop = Math.round((stageH - cardH) * 0.56);
      const scanX = stageW * 0.5;
      return { cardW, cardH, gap, stride, trackLen, cardTop, scanX };
    };

    // Start positioned so the second card ("gaps") is crossing the scanner mid-frame.
    let offset = -getMetrics().stride * 0.5;
    let velocity = 0;
    let dragging = false;
    let lastPointerX = 0;
    let lastFrameTime = performance.now();
    let rafId = 0;
    let activeCardIndex = -1;
    const staticSeed = 1;

    // Drifting sparks pool
    const sparks: Array<{ x: number; y: number; vx: number; vy: number; life: number; maxLife: number; size: number }> = [];

    const drawFx = (
      scanX: number,
      cardTop: number,
      cardH: number,
      crossings: Array<{ x: number; cardW: number; cut: number }>,
      nowMs: number,
      dt: number
    ) => {
      ctx.clearRect(0, 0, stageW, stageH);

      const twinkleSeed = prefersReduced ? staticSeed : Math.floor(nowMs / 110); // ~9 Hz

      for (const c of crossings) {
        const rightSpan = c.x + c.cardW - scanX;
        if (rightSpan <= 0 || c.x >= scanX + 18) continue;

        // Orange right-spilling haze inside the crossed card area
        const hazeW = Math.min(150, rightSpan);
        const grad = ctx.createLinearGradient(scanX, 0, scanX + hazeW, 0);
        grad.addColorStop(0, "rgba(255, 90, 31, 0.34)");
        grad.addColorStop(0.35, "rgba(255, 110, 50, 0.16)");
        grad.addColorStop(1, "rgba(255, 90, 31, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(scanX, cardTop, hazeW, cardH);

        // 3px card-local dithered pixel dissolve with 32-bit hash
        const pxSize = 3;
        const maxDissolveW = Math.min(115, rightSpan);
        const cols = Math.floor(maxDissolveW / pxSize);
        const rows = Math.floor(cardH / pxSize);

        for (let col = 0; col < cols; col += 1) {
          const distFromScan = col * pxSize;
          const density = Math.pow(1 - distFromScan / 115, 2.2) * 0.72;
          for (let row = 0; row < rows; row += 1) {
            const h = hash32(col + Math.round(c.x * 0.1), row, twinkleSeed);
            if (h > density) continue;

            const px = scanX + distFromScan;
            const py = cardTop + row * pxSize;
            const hot = distFromScan < 10;
            if (hot) {
              ctx.fillStyle = h < density * 0.4 ? "#FFF3E6" : "#FF4A12";
            } else {
              const alpha = Math.max(0.18, 0.9 - distFromScan / 120);
              ctx.fillStyle = `rgba(255, 90, 31, ${alpha.toFixed(2)})`;
            }
            ctx.fillRect(px, py, pxSize - 0.5, pxSize - 0.5);
          }
        }

        // Spawn drifting ember sparks along the scanner edge
        if (!prefersReduced && Math.random() < 0.55 && sparks.length < 70) {
          sparks.push({
            x: scanX + Math.random() * 6,
            y: cardTop + Math.random() * cardH,
            vx: 26 + Math.random() * 78,
            vy: (Math.random() - 0.5) * 28,
            life: 0,
            maxLife: 0.45 + Math.random() * 0.65,
            size: Math.random() > 0.65 ? 3 : 2,
          });
        }
      }

      // Advance and draw ember sparks
      for (let i = sparks.length - 1; i >= 0; i -= 1) {
        const sp = sparks[i]!;
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        const alpha = 1 - sp.life / sp.maxLife;
        ctx.fillStyle =
          sp.life < 0.12
            ? `rgba(255, 243, 230, ${alpha.toFixed(2)})`
            : `rgba(255, 90, 31, ${alpha.toFixed(2)})`;
        ctx.fillRect(sp.x, sp.y, sp.size, sp.size);
      }
    };

    const tick = (nowMs: number) => {
      rafId = window.requestAnimationFrame(tick);
      if (document.hidden) {
        lastFrameTime = nowMs;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastFrameTime) / 1000));
      lastFrameTime = nowMs;

      const { cardW, cardH, stride, trackLen, cardTop, scanX } = getMetrics();
      const autoSpeed = prefersReduced ? 0 : -0.075 * stageW * (hoveredRef.current ? 0.35 : 1);

      if (!dragging) {
        if (Math.abs(velocity) > 0.5) {
          offset += velocity * dt;
          velocity *= Math.pow(0.06, dt);
        } else {
          velocity = 0;
          offset += autoSpeed * dt;
        }
      }

      // Wrap seamlessly into [0, trackLen)
      offset = ((offset % trackLen) + trackLen) % trackLen;

      const crossings: Array<{ x: number; cardW: number; cut: number }> = [];
      let closestIdx = 0;
      let closestDist = Infinity;

      for (let i = 0; i < BELT_CARDS.length; i += 1) {
        let x = i * stride - offset;
        // Wrap around viewport symmetrically so the belt never leaves a blank hole.
        while (x + cardW < -stride * 0.5) x += trackLen;
        while (x > stageW + stride * 0.5) x -= trackLen;

        const centerDist = Math.abs(x + cardW * 0.5 - scanX);
        if (centerDist < closestDist) {
          closestDist = centerDist;
          closestIdx = i;
        }

        const cut = Math.max(0, Math.min(cardW, scanX - x));
        const rightCut = Math.max(0, Math.min(cardW, x + cardW - scanX));

        const cardEl = cardRefs.current[i];
        const codeEl = codeRefs.current[i];

        if (cardEl) {
          cardEl.style.width = `${cardW}px`;
          cardEl.style.height = `${cardH}px`;
          cardEl.style.transform = `translate3d(${x.toFixed(1)}px, ${cardTop}px, 0)`;

          // Left of scanner = rendered live mini-app UI; right of scanner = dissolved away.
          if (rightCut <= 0) {
            cardEl.style.clipPath = "inset(0 0 0 0 round 16px)";
            cardEl.style.opacity = "1";
          } else if (cut <= 0) {
            cardEl.style.clipPath = `inset(0 ${cardW}px 0 0 round 16px)`;
            cardEl.style.opacity = "0";
          } else {
            cardEl.style.clipPath = `inset(0 ${rightCut.toFixed(1)}px 0 0 round 16px 0 0 16px)`;
            cardEl.style.opacity = "1";
          }
        }

        if (codeEl) {
          codeEl.style.width = `${cardW}px`;
          codeEl.style.height = `${cardH}px`;
          codeEl.style.transform = `translate3d(${x.toFixed(1)}px, ${cardTop}px, 0)`;

          // Right of scanner = revealed structured JSON / schema record.
          if (rightCut <= 0) {
            codeEl.style.clipPath = `inset(0 0 0 ${cardW}px)`;
            codeEl.style.opacity = "0";
          } else if (cut <= 0) {
            codeEl.style.clipPath = "inset(0 0 0 0 round 16px)";
            codeEl.style.opacity = "1";
          } else {
            codeEl.style.clipPath = `inset(0 0 0 ${cut.toFixed(1)}px round 0 16px 16px 0)`;
            codeEl.style.opacity = "1";
          }
        }

        if (rightCut > 0 && cut > 0) {
          crossings.push({ x, cardW, cut });
        }
      }

      if (closestIdx !== activeCardIndex) {
        activeCardIndex = closestIdx;
        const spec = BELT_CARDS[closestIdx];
        if (spec) {
          if (metricValueRef.current) metricValueRef.current.textContent = spec.metricValue;
          if (metricLabelRef.current) {
            metricLabelRef.current.textContent =
              locale === "hi" ? spec.metricLabelHi : spec.metricLabelEn;
          }
        }
      }

      drawFx(scanX, cardTop, cardH, crossings, nowMs, dt);
    };

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastPointerX = e.clientX;
      velocity = 0;
      stage.setPointerCapture?.(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastPointerX;
      lastPointerX = e.clientX;
      offset -= dx;
      velocity = -dx * 22;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      stage.releasePointerCapture?.(e.pointerId);
    };

    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        e.preventDefault();
        offset += e.deltaX * 1.1;
        velocity = e.deltaX * 4;
      }
    };

    window.addEventListener("resize", resize);
    stage.addEventListener("pointerdown", onPointerDown);
    stage.addEventListener("pointermove", onPointerMove);
    stage.addEventListener("pointerup", onPointerUp);
    stage.addEventListener("pointercancel", onPointerUp);
    stage.addEventListener("wheel", onWheel, { passive: false });

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      stage.removeEventListener("pointerdown", onPointerDown);
      stage.removeEventListener("pointermove", onPointerMove);
      stage.removeEventListener("pointerup", onPointerUp);
      stage.removeEventListener("pointercancel", onPointerUp);
      stage.removeEventListener("wheel", onWheel);
    };
  }, [locale]);

  return (
    <div
      ref={stageRef}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      aria-label={
        locale === "hi"
          ? "इंटरैक्टिव दक्षता से संरचित डेटा स्कैनर"
          : "Interactive live UI to deterministic schema scanner belt"
      }
      className="relative h-[370px] w-full cursor-grab select-none overflow-hidden active:cursor-grabbing sm:h-[430px] lg:h-[470px]"
    >
      {/* Floating Metric Pill above scanner line */}
      <div className="pointer-events-none absolute left-1/2 top-3 z-30 flex -translate-x-1/2 flex-col items-center gap-1.5">
        <span className="font-sans text-[11.5px] font-medium text-[#646B75]">
          {locale === "hi" ? "नियतात्मक शासन" : "Deterministic Governance"}
        </span>
        <div className="inline-flex items-center overflow-hidden rounded-full border border-[#FF5A1F]/25 bg-white shadow-sm">
          <span
            ref={metricValueRef}
            className="bg-[#FF5A1F] px-3 py-1 font-mono text-xs font-semibold tabular-nums text-white"
          >
            {BELT_CARDS[1]?.metricValue ?? "L2 → L4"}
          </span>
          <span
            ref={metricLabelRef}
            className="bg-[#FFE1D3] px-3 py-1 font-mono text-[11px] font-semibold text-[#D9430F]"
          >
            {locale === "hi"
              ? (BELT_CARDS[1]?.metricLabelHi ?? "सटीक अंतराल")
              : (BELT_CARDS[1]?.metricLabelEn ?? "Gap Exact")}
          </span>
        </div>
      </div>

      {/* Rendered cards (left of scanner) & structured code twins (right of scanner) */}
      <div className="absolute inset-0 z-10">
        {BELT_CARDS.map((card, i) => (
          <div key={card.id}>
            {/* Twin structured JSON/schema record revealed right of scanner */}
            <pre
              ref={(el) => {
                codeRefs.current[i] = el;
              }}
              aria-hidden="true"
              className="pointer-events-none absolute left-0 top-0 overflow-hidden rounded-2xl border border-[#D7DCE2] bg-white/92 p-4 font-mono text-[10.5px] leading-[1.6] text-[#5C6370] shadow-xs sm:text-[11px]"
              style={{
                willChange: "transform, clip-path",
                WebkitMaskImage:
                  "linear-gradient(90deg, rgba(0,0,0,0.4) 0%, #000 18%, #000 100%)",
                maskImage:
                  "linear-gradient(90deg, rgba(0,0,0,0.4) 0%, #000 18%, #000 100%)",
              }}
            >
              <code>{card.code}</code>
            </pre>

            {/* Pure-DOM mini-app UI card visible left of scanner */}
            <div
              ref={(el) => {
                cardRefs.current[i] = el;
              }}
              className="pointer-events-none absolute left-0 top-0 overflow-hidden rounded-2xl border border-[#0F1115]/10 shadow-[0_18px_38px_-20px_rgba(15,17,21,0.42)]"
              style={{ willChange: "transform, clip-path" }}
            >
              {renderMiniAppCard(card.id)}
            </div>
          </div>
        ))}
      </div>

      {/* 2D Canvas pixel-dissolve haze & sparks */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 h-full w-full"
      />

      {/* Glowing vertical saffron scanner beam */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-6 left-1/2 top-16 z-30 -translate-x-1/2"
      >
        {/* Right-spilling halo */}
        <div
          className="absolute bottom-0 left-0 top-0 w-[42px] blur-[6px]"
          style={{
            background:
              "linear-gradient(90deg, rgba(255, 110, 50, 0.55) 0%, rgba(255, 110, 50, 0.18) 45%, rgba(255, 110, 50, 0) 100%)",
          }}
        />
        {/* 4px core line */}
        <div
          className="h-full w-[4px] rounded-full"
          style={{
            background:
              "linear-gradient(180deg, #ff7a3c 0%, #FF5A1F 48%, #ff7a3c 100%)",
            boxShadow:
              "0 0 12px rgba(255, 90, 31, 0.9), 0 0 28px rgba(255, 90, 31, 0.45)",
          }}
        />
      </div>

      {/* Subtle left & right viewport fades into #EEF0F2 canvas */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 z-30 w-16 bg-gradient-to-r from-[#EEF0F2] to-transparent sm:w-28"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 z-30 w-16 bg-gradient-to-l from-[#EEF0F2] to-transparent sm:w-28"
      />

      {/* Drag hint */}
      <p className="pointer-events-none absolute bottom-2 left-1/2 z-30 -translate-x-1/2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#646B75]">
        {locale === "hi"
          ? "स्कैनर के आर-पार खींचें · होवर करने पर धीमा"
          : "Drag horizontally to scrub · Hover to slow"}
      </p>
    </div>
  );
}
