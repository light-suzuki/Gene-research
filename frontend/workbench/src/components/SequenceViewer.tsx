import React, { useEffect, useState } from "react";
import { bioapiClient } from "../api/bioapiClient";
import { SequenceTrack } from "./SequenceTrack";
import { SeqvizViewer } from "./SeqvizViewer";
import type {
  BasicAnalysisResponse,
  OrfResult,
  RestrictionCutSite,
} from "../types/sequence";
import { downloadMarkdown, openPrintViewForMarkdown } from "../utils/exportReport";
import { useWorkbench } from "../utils/workbenchContext";
import { useLanguage } from "../utils/language";
import { RestrictionPattern } from "./RestrictionPattern";
import { EnzymePicker } from "./EnzymePicker";

// シンプルな Linear View ベースのシーケンス解析 UI
export const SequenceViewer: React.FC = () => {
  const [language] = useLanguage();
  const en = language === "en";
  const [sequence, setSequence] = useState<string>("");
  const [enzymesInput, setEnzymesInput] = useState<string>("EcoRI,BamHI");
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const { presetSequenceInput, setPresetSequenceInput } = useWorkbench();

  const [basic, setBasic] = useState<BasicAnalysisResponse | null>(null);
  const [orfs, setOrfs] = useState<OrfResult[]>([]);
  const [restrictionSites, setRestrictionSites] = useState<
    RestrictionCutSite[]
  >([]);
  useEffect(() => {
    if ((presetSequenceInput?.target ?? "sequence") !== "sequence") return;
    const preset = presetSequenceInput?.sequence?.trim();
    if (!preset) return;
    setSequence(preset);
    setPresetSequenceInput?.(null);
  }, [presetSequenceInput, setPresetSequenceInput]);

  const handleAnalyze = async () => {
    const trimmed = sequence.trim();
    if (!trimmed) {
      setError(en ? "Enter a DNA sequence first." : "まずは塩基配列を入力してください。");
      return;
    }

    setLoading(true);
    setError(null);
    setBasic(null);
    setOrfs([]);
    setRestrictionSites([]);

    try {
      // enzymesInput をカンマ区切りで分割し、空白を取り除く
      const enzymes = enzymesInput
        .split(",")
        .map((e) => e.trim())
        .filter((e) => e.length > 0);

      const [basicRes, orfRes, restrictionRes] = await Promise.all([
        bioapiClient.analyzeBasic({
          sequence: trimmed,
          include_translation: false,
        }),
        bioapiClient.analyzeOrfs({
          sequence: trimmed,
          min_aa_length: 50,
        }),
        enzymes.length > 0
          ? bioapiClient.analyzeRestriction({
              sequence: trimmed,
              enzymes,
            })
          : Promise.resolve({
              sequence_length: trimmed.length,
              results: [],
            }),
      ]);

      setBasic(basicRes);
      setOrfs(orfRes.orfs);
      setRestrictionSites(restrictionRes.results);
    } catch (e) {
      const msg =
        e instanceof Error ? e.message : (en ? "An unexpected analysis error occurred." : "解析中に思わぬエラーが起きました。");
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const buildMarkdownReport = (): string => {
    if (!basic) return "";
    const dt = new Date();
    const lines: string[] = [];
    lines.push("# Sequence 解析レポート");
    lines.push("");
    lines.push(`- 作成時刻: ${dt.toLocaleString()}`);
    lines.push(`- 配列長: ${basic.length} bp`);
    lines.push(`- GC 含量: ${basic.gc_percent.toFixed(2)} %`);
    lines.push("");

    if (orfs.length > 0) {
      lines.push("## ORF 候補");
      lines.push("");
      lines.push("| # | フレーム | 開始 | 終了 | 長さ (aa) |");
      lines.push("| ---: | ---: | ---: | ---: | ---: |");
      orfs.forEach((orf, idx) => {
        lines.push(
          `| ${idx + 1} | ${orf.frame} | ${orf.start} | ${orf.end} | ${orf.length_aa} |`,
        );
      });
      lines.push("");
    }

    if (restrictionSites.length > 0) {
      lines.push("## 制限酵素サイト");
      lines.push("");
      lines.push("| 酵素 | 切断位置 (1-based) |");
      lines.push("| --- | --- |");
      restrictionSites.forEach((site) => {
        const cuts =
          site.cut_positions.length > 0
            ? site.cut_positions.join(", ")
            : "なし";
        lines.push(`| ${site.enzyme} | ${cuts} |`);
      });
      lines.push("");
    }

    lines.push("## 入力配列");
    lines.push("");
    const normalized = sequence.replace(/\s+/g, "").toUpperCase();
    lines.push("```");
    lines.push(normalized || "(空)");
    lines.push("```");
    lines.push("");

    return lines.join("\n");
  };

  return (
    <section className="sequence-analysis">
      <h2 className="panel-title">{en ? "Sequence analysis & SeqViz" : "配列解析・SeqViz"}</h2>
      <div className="sequence-fields">
        <label className="sequence-source">
          <span>{en ? "DNA sequence" : "DNA 配列"}<small>FASTA / DNA</small></span>
          <textarea
            className="seq-textarea"
            rows={8}
            spellCheck={false}
            autoCapitalize="off"
            placeholder={en ? "Paste a FASTA record or DNA sequence here" : "FASTA または DNA 配列を貼り付けてください"}
            value={sequence}
            onChange={(e) => setSequence(e.target.value)}
          />
        </label>
        <div className="seq-input-panel sequence-options">
          <h3>{en ? "Analysis settings" : "解析条件"}</h3>
          <label className="seq-label">
            <span>
              {en ? "Restriction enzymes" : "制限酵素"}
              <small>{en ? "Comma-separated" : "カンマ区切り"}</small>
            </span>
            <input
              type="text"
              className="seq-input"
              value={enzymesInput}
              onChange={(e) => setEnzymesInput(e.target.value)}
            />
          </label>
          <EnzymePicker onAdd={name => setEnzymesInput(previous => Array.from(new Set([...previous.split(",").map(value => value.trim()).filter(Boolean),name])).join(","))} />
          <button
            type="button"
            className="seq-button"
            onClick={handleAnalyze}
            disabled={loading}
          >
            {loading ? (en ? "Analyzing..." : "解析中...") : (en ? "Analyze sequence" : "配列を解析")}
          </button>
          {error && <p role="alert" className="seq-error">{en ? "Error" : "エラー"}: {error}</p>}
        </div>
      </div>

      <div className="seq-results sequence-output" aria-busy={loading}>
        <div className="sequence-output-header">
          <h3>{en ? "Analysis results" : "解析結果"}</h3>
          {basic && (
            <div className="primer-row">
              <button
                type="button"
                className="seq-button secondary"
                onClick={() => {
                  const md = buildMarkdownReport();
                  if (!md) return;
                  downloadMarkdown(md, "sequence_analysis");
                }}
                disabled={!basic}
              >
                {en ? "Save Markdown" : "Markdown で保存"}
              </button>
              <button
                type="button"
                className="seq-button secondary"
                onClick={() => {
                  const md = buildMarkdownReport();
                  if (!md) return;
                  openPrintViewForMarkdown(md, "Sequence 解析レポート");
                }}
                disabled={!basic}
              >
                {en ? "Print / Save PDF" : "印刷 / PDF 保存"}
              </button>
            </div>
          )}
        </div>
        {basic && (
          <section className="seq-result-block">
            <dl className="sequence-metrics">
              <div><dt>{en ? "Length" : "配列長"}</dt><dd>{basic.length} bp</dd></div>
              <div><dt>{en ? "GC content" : "GC 含量"}</dt><dd>{basic.gc_percent.toFixed(2)} %</dd></div>
            </dl>
            {(orfs.length > 0 || restrictionSites.length > 0) && (
              <SequenceTrack
                length={basic.length}
                orfs={orfs}
                restrictionSites={restrictionSites}
              />
            )}
            <div className="seqviz-wrapper">
              <SeqvizViewer
                sequence={sequence}
                name="Custom sequence"
              />
            </div>
          </section>
        )}

        {orfs.length > 0 && (
          <section className="seq-result-block">
            <h4>{en ? "ORF candidates" : "ORF の候補"}</h4>
            <table className="seq-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>{en ? "Frame" : "フレーム"}</th>
                  <th>{en ? "Start" : "開始"}</th>
                  <th>{en ? "End" : "終了"}</th>
                  <th>{en ? "Length (aa)" : "長さ (aa)"}</th>
                </tr>
              </thead>
              <tbody>
                {orfs.map((orf, idx) => (
                  <tr key={`${orf.frame}-${orf.start}-${orf.end}-${idx}`}>
                    <td>{idx + 1}</td>
                    <td>{orf.frame}</td>
                    <td>{orf.start}</td>
                    <td>{orf.end}</td>
                    <td>{orf.length_aa}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {restrictionSites.length > 0 && (
          <section className="seq-result-block">
            <h4>{en ? "Restriction sites" : "制限酵素サイト"}</h4>
            <table className="seq-table">
              <thead>
                <tr>
                  <th>{en ? "Enzyme" : "酵素"}</th>
                  <th>{en ? "First base after cleavage (1-based)" : "切断後の最初の塩基（1始まり）"}</th>
                </tr>
              </thead>
              <tbody>
                {restrictionSites.map((site) => (
                  <tr key={site.enzyme}>
                    <td>{site.enzyme}</td>
                    <td>
                      {site.cut_positions.length > 0
                        ? site.cut_positions.join(", ")
                        : (en ? "No recorded cuts" : "記録された切断なし")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {restrictionSites.map(site => <details key={site.enzyme}><summary>{site.enzyme} · {en ? "Show cleavage sequence" : "切断配列を表示"}</summary><RestrictionPattern detail={site.enzyme_detail} /></details>)}
          </section>
        )}

        {!basic && !loading && !error && (
          <p className="sequence-empty">
            {en
              ? "Run the analysis to view sequence length, GC content, ORFs, restriction sites and the SeqViz map."
              : "解析を実行すると、配列長・GC 含量・ORF・制限酵素サイトと SeqViz のマップが表示されます。"}
          </p>
        )}
      </div>
    </section>
  );
};
