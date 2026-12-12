import React, { Suspense, useEffect, useState } from "react";
import { BackendHealthPill } from "./components/BackendHealthPill";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { useLocalStorageFlag } from "./utils/storage";
import { WorkbenchContext, type SequenceInputPreset } from "./utils/workbenchContext";
import { useLanguage } from "./utils/language";
import { applyUiLanguage } from "./utils/uiTranslation";

const PrimerReversePanel = React.lazy(async () => {
  const mod = await import("./components/PrimerReversePanel");
  return { default: mod.PrimerReversePanel };
});

const SequenceViewer = React.lazy(async () => {
  const mod = await import("./components/SequenceViewer");
  return { default: mod.SequenceViewer };
});

const PrimerPanel = React.lazy(async () => {
  const mod = await import("./components/PrimerPanel");
  return { default: mod.PrimerPanel };
});

const BlastPanel = React.lazy(async () => {
  const mod = await import("./components/BlastPanel");
  return { default: mod.BlastPanel };
});

const BlastOrPanel = React.lazy(async () => {
  const mod = await import("./components/BlastOrPanel");
  return { default: mod.BlastOrPanel };
});

const WorkflowPanel = React.lazy(async () => {
  const mod = await import("./components/WorkflowPanel");
  return { default: mod.WorkflowPanel };
});

const ExonPrimerPanel = React.lazy(async () => {
  const mod = await import("./components/ExonPrimerPanel");
  return { default: mod.ExonPrimerPanel };
});

const SequencePrimerPanel = React.lazy(async () => {
  const mod = await import("./components/SequencePrimerPanel");
  return { default: mod.SequencePrimerPanel };
});

const PrimerBlastPanel = React.lazy(async () => {
  const mod = await import("./components/PrimerBlastPanel");
  return { default: mod.PrimerBlastPanel };
});

const CapsPrimerPanel = React.lazy(async () => {
  const mod = await import("./components/CapsPrimerPanel");
  return { default: mod.CapsPrimerPanel };
});

const DbManagerPanel = React.lazy(async () => {
  const mod = await import("./components/DbManagerPanel");
  return { default: mod.DbManagerPanel };
});

const panels = {
  workflow: WorkflowPanel,
  sequence: SequenceViewer,
  primers: PrimerPanel,
  primer_blast: PrimerBlastPanel,
  primer_reverse: PrimerReversePanel,
  blast: BlastPanel,
  blast_or: BlastOrPanel,
  db_manage: DbManagerPanel,
  exon: ExonPrimerPanel,
  seq_primers: SequencePrimerPanel,
  caps: CapsPrimerPanel,
};
type TabId = keyof typeof panels;

const tabs: { id: TabId; labelJa: string; labelEn: string; descJa: string; descEn: string }[] = [
  {
    id: "workflow",
    labelJa: "ワークフロー", labelEn: "Workflow",
    descJa: "貼り付け→各タブへ送る（よくある流れ）", descEn: "Paste a sequence and send it to the appropriate tool",
  },
  {
    id: "sequence",
    labelJa: "配列ビューア", labelEn: "Sequence viewer",
    descJa: "GC / ORF / 制限酵素 + SeqViz", descEn: "GC / ORF / restriction sites + SeqViz",
  },
  {
    id: "primers",
    labelJa: "プライマー設計", labelEn: "Primer design",
    descJa: "Primer3 条件と増幅領域のハイライト", descEn: "Primer3 design and amplicon highlighting",
  },
  {
    id: "blast",
    labelJa: "BLAST", labelEn: "BLAST",
    descJa: "ユーザー管理DBに対してローカル検索", descEn: "Search user-managed local databases",
  },
  {
    id: "blast_or",
    labelJa: "BLAST-OR", labelEn: "BLAST-OR",
    descJa: "1DB×1クエリでアラインメント表示（ミスマッチ色分け）", descEn: "Inspect one query alignment with mismatch coloring",
  },
  {
    id: "exon",
    labelJa: "CDS / エキソン", labelEn: "CDS/exon primers",
    descJa: "配列中のCDS/エキソンをハイライトして設計・BLAST", descEn: "Highlight CDS/exons, design primers, and run BLAST",
  },
  {
    id: "seq_primers",
    labelJa: "シーケンス用", labelEn: "Sequencing primers",
    descJa: "エキソンを挟む 600–800bp のシーケンス用プライマー", descEn: "Design 600–800 bp sequencing amplicons around exons",
  },
  {
    id: "primer_blast",
    labelJa: "PrimerBLAST", labelEn: "PrimerBLAST",
    descJa: "組み込みPrimerBLAST OSSでPCR設計・特異性確認", descEn: "PCR design and specificity with embedded PrimerBLAST OSS",
  },
  {
    id: "primer_reverse",
    labelJa: "Primer 逆引き", labelEn: "Primer lookup",
    descJa: "既存プライマーペアからユーザーDB上の位置を探索", descEn: "Locate an existing primer pair in user databases",
  },
  {
    id: "db_manage",
    labelJa: "DB管理", labelEn: "DB Manager",
    descJa: "ローカル BLAST DB の一覧・chr/entry 変換・既定セット", descEn: "Register and inspect local BLAST databases",
  },
  {
    id: "caps",
    labelJa: "CAPS", labelEn: "CAPS primers",
    descJa: "指定範囲で共優勢マーカーを大量生成", descEn: "Generate co-dominant marker candidates in a target region",
  },
];

const paths = {
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 5 2.2c-1.4 1-2 1.3-2 2.8m0 3h.01",
  rail: "M5 10l7-7 7 7M5 20l7-7 7 7",
  print: "M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6z M17 11.5h1",
  language: "M2 6h12M8 3v3m3 0Q9 14 3 17M5 9q2 4 6 6m1 6 5-13 5 13m-8-4h6",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6",
  align: "M3 5h8m4 0h6M3 12h4m4 0h10M3 19h13m4 0h1",
  pair: "M3 7h16m-4-4 4 4-4 4m6 6H5m4-4-4 4 4 4",
  cut: "M9 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM9 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM8 8l12 12M8 16 20 4",
};

function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}

const groups = [
  { id: "input", ja: "配列", en: "Sequence", icon: "align", tools: ["workflow", "sequence"] },
  { id: "primer", ja: "プライマー", en: "Primers", icon: "pair", tools: ["primers", "primer_blast", "primer_reverse"] },
  { id: "marker", ja: "マーカー", en: "Markers", icon: "cut", tools: ["exon", "seq_primers", "caps"] },
  { id: "blast", ja: "BLAST", en: "BLAST", icon: "search", tools: ["blast", "blast_or", "db_manage"] },
] as const satisfies ReadonlyArray<{
  id: string; ja: string; en: string; icon: keyof typeof paths; tools: readonly TabId[];
}>;
type Group = (typeof groups)[number];
const mode = import.meta.env.VITE_WORKBENCH_MODE;
const focused = groups.find((group) => group.id !== "input" && group.id === mode);
const initialTab: TabId = focused?.tools[0] ?? "workflow";
const toolsFor = (group: Group) => tabs.filter(tab => group.tools.some(id => id === tab.id));

// アプリ全体のルートコンポーネント
export const App: React.FC = () => {
  const [language, setLanguage] = useLanguage();
  const [activeTab, setActiveTab] = useState<TabId>(initialTab);
  const [heroCollapsed, setHeroCollapsed] = useLocalStorageFlag(
    "seqwb_ui_hero_collapsed",
    false,
  );
  const [presetReversePair, setPresetReversePair] = useState<{
    primer1: string;
    primer2: string;
  } | null>(null);
  const [presetBlastQuery, setPresetBlastQuery] = useState<{
    sequence: string;
    label?: string;
  } | null>(null);
  const [presetSequenceInput, setPresetSequenceInput] = useState<SequenceInputPreset | null>(null);
  const [mountedTabs, setMountedTabs] = useState<TabId[]>([initialTab]);
  const help = React.useRef<HTMLDialogElement>(null);
  const lastTool = React.useRef<Partial<Record<Group["id"], TabId>>>({});
  const current = groups.find(group => group.tools.some(id => id === activeTab)) ?? groups[0];
  const text = (ja: string, en: string) => language === "ja" ? ja : en;
  const activate = (id: string) => {
    const target = tabs.find(tab => tab.id === id);
    if (!target) return;
    lastTool.current[current.id] = activeTab;
    setMountedTabs(prev => prev.includes(target.id) ? prev : [...prev, target.id]);
    setActiveTab(target.id);
  };
  const label = (tab: (typeof tabs)[number]) => language === "ja" ? tab.labelJa : tab.labelEn;
  const description = (tab: (typeof tabs)[number]) => language === "ja" ? tab.descJa : tab.descEn;

  useEffect(() => applyUiLanguage(language), [language]);

  return (
    <WorkbenchContext.Provider
      value={{
        setActiveTab: activate,
        presetReversePair,
        setPresetReversePair,
        presetBlastQuery,
        setPresetBlastQuery,
        presetSequenceInput,
        setPresetSequenceInput,
      }}
    >
      <div className="app-shell">
        <header className={`app-hero ${heroCollapsed ? "is-collapsed" : ""}`}>
          <div className="brand">
            <svg className="mark" viewBox="0 0 36 36" aria-hidden="true">
              <path fill="#82bcff" d="M0 6h23v5H0zm13 19h23v5H13z" />
              <path fill="#fff" d="M27 6h9v5h-9zM0 25h9v5H0zm5-9.5h26v5H5z" />
            </svg>
            <h1>Sequence<span>Workbench</span></h1>
          </div>
          <nav className="tab-nav" aria-label={text("ツールグループ", "Tool groups")}>
            {focused ? toolsFor(focused).map(tab => (
              <button key={tab.id} type="button" className={`tab-button ${activeTab === tab.id ? "is-active" : ""}`}
                aria-current={activeTab === tab.id ? "page" : undefined} title={description(tab)}
                onClick={() => activate(tab.id)}>{label(tab)}</button>
            )) : groups.map(group => (
              <button key={group.id} type="button" className={`tab-button ${current === group ? "is-active" : ""}`}
                aria-current={current === group ? "true" : undefined}
                title={toolsFor(group).map(label).join(" · ")}
                onClick={() => { if (group !== current) activate(lastTool.current[group.id] ?? group.tools[0]); }}>
                <Icon name={group.icon} />{text(group.ja, group.en)}
              </button>
            ))}
          </nav>
          <div className="hero-meta">
            <BackendHealthPill />
            <button type="button" title={text("印刷 / PDF保存", "Print / Save PDF")} onClick={() => window.print()}>
              <Icon name="print" /><span>{text("印刷 / PDF保存", "Print / Save PDF")}</span>
            </button>
            <button type="button" title={language === "en" ? "日本語" : "English"} onClick={() => setLanguage(language === "en" ? "ja" : "en")}>
              <Icon name="language" /><span>{language === "en" ? "日本語" : "English"}</span>
            </button>
            <button type="button" title={text("使い方と環境", "Help and environment")} onClick={() => help.current?.showModal()}>
              <Icon name="help" />
            </button>
            <button type="button" className="rail-toggle" aria-expanded={!heroCollapsed}
              title={text(heroCollapsed ? "ヘッダーを展開" : "ヘッダーを折りたたむ", heroCollapsed ? "Expand header" : "Collapse header")}
              onClick={() => setHeroCollapsed((value) => !value)}>
              <Icon name="rail" />
            </button>
          </div>
        </header>
        {!focused && (
          <nav className="tool-strip" aria-label={text("解析ツール", "Analysis tools")}>
            {toolsFor(current).map(tab => (
              <button type="button" key={tab.id} data-tool={tab.id} aria-current={activeTab === tab.id ? "page" : undefined}
                onClick={() => activate(tab.id)} title={description(tab)}>
                {label(tab)}
              </button>
            ))}
          </nav>
        )}
        <dialog className="workbench-help" ref={help} aria-labelledby="help-title">
          <form method="dialog">
            <h2 id="help-title">{text("使い方と環境", "Help and environment")}</h2>
            <button className="seq-button secondary">{text("閉じる", "Close")}</button>
          </form>
          <p>{text("上部のメニューからツールを選びます。ツールを切り替えても入力は残ります。", "Select a tool above. Switching tools keeps your input.")}</p>
          <p>{text("BLAST を使う前に「DB管理」でローカルデータベースを登録してください。", "Before using BLAST, register a local database in DB Manager.")}</p>
          <h3>{text("実行環境", "Environment")}</h3>
          <p>React · Vite · SeqViz / FastAPI / Primer3 · BLAST+</p>
        </dialog>
        <main className="app-main">
          {mountedTabs.map(id => {
            const Panel = panels[id];
            return (
              <div key={id} className={`panel-card ${activeTab === id ? "" : "panel-hidden"}`}>
                <ErrorBoundary title="Sequence Workbench">
                  <Suspense fallback={<p className="seq-hint">{text("読み込み中…", "Loading…")}</p>}>
                    <Panel />
                  </Suspense>
                </ErrorBoundary>
              </div>
            );
          })}
        </main>
      </div>
    </WorkbenchContext.Provider>
  );
};
