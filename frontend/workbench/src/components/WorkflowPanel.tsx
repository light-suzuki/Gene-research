import React, { useMemo, useState } from "react";
import { useLanguage } from "../utils/language";
import { useWorkbench } from "../utils/workbenchContext";
import { extractPrimerSeqsFromLine, normalizePrimerSeq, parseFastaPrimers } from "../utils/primerInput";
import { normalizeWorkflowSequence } from "../utils/workflowSequence";
import { useToast } from "./ToastProvider";

type PrimerPair = { left: string; right: string };

const parsePrimerPairs = (text: string): PrimerPair[] => {
  const t = (text || "").trim();
  if (!t) return [];

  const hasFastaHeader = t.split(/\r?\n/).some((l) => l.trim().startsWith(">"));
  let primers: string[] = [];

  if (hasFastaHeader) {
    const fasta = parseFastaPrimers(t);
    primers = fasta.map((e) => e.seq);
  } else {
    const seqs: string[] = [];
    t.split(/\r?\n/).forEach((raw) => {
      extractPrimerSeqsFromLine(raw).forEach((s) => seqs.push(s));
    });
    primers = seqs.map((s) => normalizePrimerSeq(s));
  }

  const pairs: PrimerPair[] = [];
  for (let i = 0; i + 1 < primers.length; i += 2) {
    pairs.push({ left: primers[i], right: primers[i + 1] });
  }
  return pairs;
};

export const WorkflowPanel: React.FC = () => {
  const [language] = useLanguage();
  const t = (ja: string, en: string) => language === "ja" ? ja : en;
  const { showToast } = useToast();
  const { setActiveTab, setPresetSequenceInput, setPresetBlastQuery, setPresetReversePair } = useWorkbench();
  const [seqText, setSeqText] = useState<string>("");
  const [primerText, setPrimerText] = useState<string>("");
  const [pairIndex, setPairIndex] = useState<number>(0);

  const seqResult = useMemo(() => normalizeWorkflowSequence(seqText), [seqText]);
  const normalizedSeq = seqResult.ok ? seqResult.sequence : "";
  const seqError = seqResult.ok ? "" : t(
    seqResult.error,
    seqResult.error.includes("FASTA")
      ? "Enter one raw sequence or one FASTA record. Do not combine records or formats."
      : "Check the sequence for invalid characters. The input has not been modified.",
  );
  const primerPairs = useMemo(() => parsePrimerPairs(primerText), [primerText]);

  const selectedPair = primerPairs[pairIndex] ?? null;

  const copyText = async (text: string, label: string) => {
    const content = (text || "").trim();
    if (!content) return;
    try {
      await navigator.clipboard.writeText(content);
      showToast(t(`${label}をコピーしました`, `Copied ${label}.`), "success");
    } catch {
      showToast(t(`${label}をコピーできませんでした`, `Could not copy ${label}.`), "error");
    }
  };

  const sendSequenceTo = (tab: "sequence" | "blast" | "primer_blast") => {
    if (!seqResult.ok) {
      showToast(seqError, "error");
      return;
    }
    if (!normalizedSeq) {
      showToast(t("FASTA または塩基配列を貼り付けてください。", "Paste FASTA or raw sequence data."), "error");
      return;
    }
    if (tab === "sequence" || tab === "primer_blast") {
      setPresetSequenceInput?.({ sequence: tab === "primer_blast" ? seqText : normalizedSeq, target: tab });
      setActiveTab?.(tab);
      return;
    }
    setPresetBlastQuery?.({ sequence: normalizedSeq });
    setActiveTab?.("blast");
  };

  const sendPairToReverse = () => {
    if (!selectedPair) {
      showToast(t("プライマーが 1 ペア以上必要です。", "Enter at least one primer pair."), "error");
      return;
    }
    setPresetReversePair?.({ primer1: selectedPair.left, primer2: selectedPair.right });
    setActiveTab?.("primer_reverse");
  };

  return (
    <section className="workflow">
      <div className="workflow-intro">
        <div>
          <h2 className="panel-title">{t("ワークフロー", "Workflow")}</h2>
          <p>{t("配列またはプライマーを貼り付けて、送信先のツールを選びます。", "Paste a sequence or primer pair, then choose a destination.")}</p>
        </div>
        <button
          type="button"
          className="seq-button secondary"
          onClick={() => setActiveTab?.("db_manage")}
          title={t("検索に使う既定のデータベースを変更します", "Change the default search databases")}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
            <ellipse cx="12" cy="5.5" rx="8" ry="3" />
            <path d="M4 5.5v13c0 4 16 4 16 0v-13M4 12c0 4 16 4 16 0" />
          </svg>
          {t("DB管理を開く", "Manage databases")}
        </button>
      </div>

      <div className="workflow-columns">
        <div>
          <div className="workflow-editor">
            <div className="workflow-caption">
              <label htmlFor="workflow-sequence">{t("塩基配列", "Sequence")}</label>
              <span>{t("FASTA / 生配列", "FASTA / raw sequence")}</span>
            </div>
            <textarea
              id="workflow-sequence"
              className="seq-textarea"
              aria-describedby="workflow-length"
              aria-invalid={Boolean(seqError)}
              spellCheck={false}
              rows={7}
              value={seqText}
              onChange={(e) => setSeqText(e.target.value)}
              placeholder={t("ここに 1 配列を貼り付けてください", "Paste one sequence here")}
            />
            <div className="workflow-status">
              <span id="workflow-length">{t("正規化後", "Normalized")} <strong>{normalizedSeq.length.toLocaleString()} bp</strong></span>
              <button type="button" className="link-button" onClick={() => void copyText(normalizedSeq, t("配列", "sequence"))} disabled={!normalizedSeq}>
                {t("配列をコピー", "Copy sequence")}
              </button>
            </div>
          </div>
          {seqError && <p className="seq-error" role="alert">{seqError}</p>}
          <details open>
            <summary>{t("配列の送信先", "Send sequence to")}</summary>
            <div className="workflow-destinations">
              <button type="button" onClick={() => sendSequenceTo("sequence")} disabled={!normalizedSeq}>
                <strong>{t("配列解析", "Sequence analysis")}</strong>
                <span>{t("GC含量・ORF・制限酵素", "GC content, ORFs and restriction sites")}</span>
              </button>
              <button type="button" onClick={() => sendSequenceTo("primer_blast")} disabled={!normalizedSeq}>
                <strong>PrimerBLAST</strong>
                <span>{t("PCR設計・特異性確認", "PCR design and specificity")}</span>
              </button>
              <button type="button" onClick={() => sendSequenceTo("blast")} disabled={!normalizedSeq}>
                <strong>BLAST</strong>
                <span>{t("ローカルDBを検索", "Search local databases")}</span>
              </button>
            </div>
          </details>
        </div>

        <div>
          <div className="workflow-editor">
            <div className="workflow-caption">
              <label htmlFor="workflow-primers">{t("プライマー", "Primers")}</label>
              <span>{t("2行で1ペア / FASTA", "Two lines per pair / FASTA")}</span>
            </div>
            <textarea
              id="workflow-primers"
              className="seq-textarea"
              aria-describedby="workflow-pair-count"
              spellCheck={false}
              rows={7}
              value={primerText}
              onChange={(e) => setPrimerText(e.target.value)}
              placeholder={t("ここにプライマーペアを貼り付けてください", "Paste primer pairs here")}
            />
            <div className="workflow-status">
              <span id="workflow-pair-count">{t("検出", "Pairs detected")} <strong>{primerPairs.length.toLocaleString()}{t(" ペア", "")}</strong></span>
              <button type="button" className="link-button" onClick={() => void copyText(primerText, t("プライマー原文", "original primer text"))} disabled={!primerText.trim()}>
                {t("プライマー原文をコピー", "Copy original text")}
              </button>
            </div>
          </div>
          <details open>
            <summary>{t("プライマー逆引き", "Primer lookup")}</summary>
            <label className="seq-label">
              {t("使用するペア", "Selected pair")}
              <select
                className="seq-input"
                disabled={!primerPairs.length}
                value={String(pairIndex)}
                onChange={(e) => setPairIndex(Math.max(0, Number(e.target.value) || 0))}
              >
                {primerPairs.length ? (
                  primerPairs.map((p, idx) => (
                    <option key={`${idx}-${p.left}-${p.right}`} value={String(idx)}>
                      #{idx + 1} ({p.left.length}/{p.right.length}) {p.left.slice(0, 12)}… / {p.right.slice(0, 12)}…
                    </option>
                  ))
                ) : (
                  <option value="0">{t("未選択", "No pair selected")}</option>
                )}
              </select>
            </label>
            {selectedPair && <p className="workflow-pair"><code>{selectedPair.left}</code> / <code>{selectedPair.right}</code></p>}
            <p className="seq-hint">{t("F / R の向きは逆引き画面で自動判定します。", "Primer lookup detects F / R orientation automatically.")}</p>
            <button type="button" className="seq-button" onClick={sendPairToReverse} disabled={!selectedPair}>
              {t("このペアを逆引きへ送る", "Send pair to lookup")}
            </button>
          </details>
        </div>
      </div>
    </section>
  );
};
