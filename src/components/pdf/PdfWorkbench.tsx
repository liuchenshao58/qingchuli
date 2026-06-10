import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Archive,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  FileText,
  LockKeyhole,
  Play,
  UploadCloud,
  X
} from "lucide-react";
import { PDFDocument } from "pdf-lib";
import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import {
  baseName,
  createZip,
  downloadBlob,
  formatBytes,
  type OutputFile,
  uniqueName,
  validatePdfFiles
} from "../../lib/files";
import { allPageIndexes, parsePageRanges } from "../../lib/pdf";
import { limits } from "../../config";
import "../workbench.css";

GlobalWorkerOptions.workerSrc = pdfWorker;

type Mode = "merge" | "split" | "render";

interface Props {
  mode: Mode;
}

interface InputPdf {
  id: string;
  file: File;
  pages: number;
}

const modeCopy: Record<Mode, { action: string; drop: string; multiple: boolean }> = {
  merge: { action: "合并 PDF", drop: "选择要合并的 PDF", multiple: true },
  split: { action: "拆分 PDF", drop: "选择要拆分的 PDF", multiple: false },
  render: { action: "转换为图片", drop: "选择要转换的 PDF", multiple: false }
};

function bytesToBlob(bytes: Uint8Array, type: string): Blob {
  return new Blob([Uint8Array.from(bytes).buffer], { type });
}

function canvasToBlob(canvas: HTMLCanvasElement, type: "image/jpeg" | "image/png", quality: number) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("浏览器无法生成页面图片。"))),
      type,
      quality
    );
  });
}

export default function PdfWorkbench({ mode }: Props) {
  const [items, setItems] = useState<InputPdf[]>([]);
  const [results, setResults] = useState<OutputFile[]>([]);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [splitMode, setSplitMode] = useState<"range" | "each">("range");
  const [pageRange, setPageRange] = useState("1-3");
  const [imageFormat, setImageFormat] = useState<"image/jpeg" | "image/png">("image/jpeg");
  const [scale, setScale] = useState(1.5);
  const cancelled = useRef(false);
  const dragIndex = useRef<number | null>(null);
  const resultsRef = useRef(results);

  useEffect(() => {
    resultsRef.current = results;
  }, [results]);

  useEffect(
    () => () => {
      for (const result of resultsRef.current) URL.revokeObjectURL(result.url);
    },
    []
  );

  const clearResults = () => {
    for (const result of resultsRef.current) URL.revokeObjectURL(result.url);
    setResults([]);
    setProgress(0);
  };

  const addFiles = async (selected: File[]) => {
    setError("");
    const candidateFiles =
      mode === "merge" ? [...items.map((item) => item.file), ...selected] : selected.slice(0, 1);
    const validation = validatePdfFiles(candidateFiles, mode !== "merge");
    if (validation) {
      setError(validation);
      return;
    }
    clearResults();

    try {
      const created: InputPdf[] = [];
      for (const file of selected) {
        const document = await PDFDocument.load(await file.arrayBuffer(), {
          ignoreEncryption: false,
          updateMetadata: false
        });
        created.push({
          id: `${file.name}-${file.lastModified}-${crypto.randomUUID()}`,
          file,
          pages: document.getPageCount()
        });
        if (mode !== "merge") break;
      }
      const combined = mode === "merge" ? [...items, ...created] : created;
      const totalPages = combined.reduce((sum, item) => sum + item.pages, 0);
      if (totalPages > limits.pdfPages) {
        setError(`PDF 总页数不能超过 ${limits.pdfPages} 页。`);
        return;
      }
      setItems(combined);
      if (mode !== "merge" && created[0]) {
        setPageRange(created[0].pages >= 3 ? "1-3" : `1-${created[0].pages}`);
      }
    } catch (cause) {
      const message = cause instanceof Error ? cause.message.toLowerCase() : "";
      setError(
        message.includes("encrypt")
          ? "这个 PDF 已加密。轻处理不会尝试绕过密码，请先使用原密码解除保护。"
          : "PDF 无法读取，文件可能已损坏、被加密或格式不完整。"
      );
    }
  };

  const removeItem = (id: string) => {
    setItems((current) => current.filter((item) => item.id !== id));
    clearResults();
  };

  const moveItem = (from: number, to: number) => {
    if (to < 0 || to >= items.length || from === to) return;
    setItems((current) => {
      const next = [...current];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
    clearResults();
  };

  const mergePdfs = async (): Promise<OutputFile[]> => {
    if (items.length < 2) throw new Error("请至少选择两个 PDF。");
    const merged = await PDFDocument.create();
    for (let index = 0; index < items.length; index += 1) {
      if (cancelled.current) break;
      const source = await PDFDocument.load(await items[index].file.arrayBuffer(), {
        ignoreEncryption: false,
        updateMetadata: false
      });
      const copied = await merged.copyPages(source, source.getPageIndices());
      for (const page of copied) merged.addPage(page);
      setProgress(Math.round(((index + 1) / items.length) * 90));
    }
    if (cancelled.current) return [];
    const bytes = await merged.save();
    const blob = bytesToBlob(bytes, "application/pdf");
    setProgress(100);
    return [{
      name: "轻处理-合并结果.pdf",
      blob,
      url: URL.createObjectURL(blob),
      meta: `${merged.getPageCount()} 页 · ${formatBytes(blob.size)}`
    }];
  };

  const splitPdf = async (): Promise<OutputFile[]> => {
    const item = items[0];
    if (!item) throw new Error("请先选择一个 PDF。");
    const source = await PDFDocument.load(await item.file.arrayBuffer(), {
      ignoreEncryption: false,
      updateMetadata: false
    });
    const outputs: OutputFile[] = [];
    const usedNames = new Set<string>();
    const selections =
      splitMode === "each"
        ? allPageIndexes(item.pages).map((page) => [page])
        : [parsePageRanges(pageRange, item.pages)];

    for (let index = 0; index < selections.length; index += 1) {
      if (cancelled.current) break;
      const selectedPages = selections[index];
      const output = await PDFDocument.create();
      const copied = await output.copyPages(source, selectedPages);
      for (const page of copied) output.addPage(page);
      const bytes = await output.save();
      const blob = bytesToBlob(bytes, "application/pdf");
      const suffix =
        splitMode === "each"
          ? `page-${String(selectedPages[0] + 1).padStart(3, "0")}`
          : `pages-${selectedPages.map((page) => page + 1).join("-")}`;
      const name = uniqueName(`${baseName(item.file.name)}-${suffix}.pdf`, usedNames);
      outputs.push({
        name,
        blob,
        url: URL.createObjectURL(blob),
        meta: `${selectedPages.length} 页 · ${formatBytes(blob.size)}`
      });
      setResults([...outputs]);
      setProgress(Math.round(((index + 1) / selections.length) * 100));
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    }
    return outputs;
  };

  const renderPdf = async (): Promise<OutputFile[]> => {
    const item = items[0];
    if (!item) throw new Error("请先选择一个 PDF。");
    const loadingTask = getDocument({ data: new Uint8Array(await item.file.arrayBuffer()) });
    const pdfDocument = await loadingTask.promise;
    const outputs: OutputFile[] = [];
    const extension = imageFormat === "image/png" ? "png" : "jpg";

    try {
      for (let pageNumber = 1; pageNumber <= pdfDocument.numPages; pageNumber += 1) {
        if (cancelled.current) break;
        const page = await pdfDocument.getPage(pageNumber);
        const viewport = page.getViewport({ scale });
        const canvas = window.document.createElement("canvas");
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        await page.render({
          canvas,
          viewport,
          background: imageFormat === "image/jpeg" ? "#ffffff" : undefined
        }).promise;
        const blob = await canvasToBlob(canvas, imageFormat, 0.9);
        const name = `${baseName(item.file.name)}-page-${String(pageNumber).padStart(3, "0")}.${extension}`;
        outputs.push({
          name,
          blob,
          url: URL.createObjectURL(blob),
          meta: `${canvas.width} × ${canvas.height} · ${formatBytes(blob.size)}`
        });
        page.cleanup();
        canvas.width = 1;
        canvas.height = 1;
        setResults([...outputs]);
        setProgress(Math.round((pageNumber / pdfDocument.numPages) * 100));
        await new Promise((resolve) => window.setTimeout(resolve, 0));
      }
    } finally {
      await loadingTask.destroy();
    }
    return outputs;
  };

  const processFiles = async () => {
    if (items.length === 0) {
      setError("请先选择 PDF。");
      return;
    }
    clearResults();
    setError("");
    setProcessing(true);
    cancelled.current = false;

    try {
      const outputs =
        mode === "merge" ? await mergePdfs() : mode === "split" ? await splitPdf() : await renderPdf();
      setResults(outputs);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "PDF 处理失败，请检查文件后重试。");
    } finally {
      setProcessing(false);
    }
  };

  const downloadAll = async () => {
    if (results.length === 1) {
      downloadBlob(results[0].blob, results[0].name);
      return;
    }
    const zip = await createZip(results);
    downloadBlob(zip, `轻处理-${mode === "split" ? "PDF拆分" : "PDF转图片"}.zip`);
  };

  return (
    <div className="workbench" data-testid={`pdf-${mode}-workbench`}>
      <div className="workbench-bar">
        <span className="local-state"><LockKeyhole aria-hidden="true" /> 浏览器本地处理</span>
        <span className="limit-copy">总计 100MB · 最多 500 页 · 不支持加密 PDF</span>
      </div>
      <div className="workbench-body">
        <label
          className={`dropzone ${dragging ? "dragging" : ""}`}
          onDragEnter={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragOver={(event) => event.preventDefault()}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            void addFiles([...event.dataTransfer.files]);
          }}
        >
          <input
            type="file"
            accept="application/pdf,.pdf"
            multiple={modeCopy[mode].multiple}
            onChange={(event) => {
              void addFiles([...(event.target.files ?? [])]);
              event.target.value = "";
            }}
          />
          <div>
            <span className="dropzone-icon"><UploadCloud aria-hidden="true" /></span>
            <strong>{modeCopy[mode].drop}</strong>
            <span>点击选择，或把 PDF 拖到这里</span>
          </div>
        </label>

        {error && (
          <div className="error-box" role="alert">
            <AlertCircle aria-hidden="true" /> <span>{error}</span>
          </div>
        )}

        {items.length > 0 && (
          <div className="workspace-grid">
            <section className="panel" aria-label="已选择 PDF">
              <div className="panel-heading">
                <h2>{mode === "merge" ? "合并顺序" : "已选择文件"}</h2>
                <button className="text-button" type="button" onClick={() => { setItems([]); clearResults(); }} disabled={processing}>
                  清空全部
                </button>
              </div>
              <div className="file-list">
                {items.map((item, index) => (
                  <div
                    className="file-row"
                    key={item.id}
                    draggable={mode === "merge" && !processing}
                    onDragStart={() => { dragIndex.current = index; }}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={() => {
                      if (dragIndex.current !== null) moveItem(dragIndex.current, index);
                      dragIndex.current = null;
                    }}
                  >
                    <span className="file-type-icon"><FileText aria-hidden="true" size={20} /> PDF</span>
                    <div className="file-copy">
                      <div className="file-name" title={item.file.name}>{item.file.name}</div>
                      <div className="file-meta">{item.pages} 页 · {formatBytes(item.file.size)}</div>
                    </div>
                    {mode === "merge" ? (
                      <div className="order-controls">
                        <button type="button" aria-label="上移" disabled={index === 0 || processing} onClick={() => moveItem(index, index - 1)}><ArrowUp size={15} /></button>
                        <button type="button" aria-label="下移" disabled={index === items.length - 1 || processing} onClick={() => moveItem(index, index + 1)}><ArrowDown size={15} /></button>
                        <button type="button" aria-label={`移除 ${item.file.name}`} disabled={processing} onClick={() => removeItem(item.id)}><X size={15} /></button>
                      </div>
                    ) : (
                      <button className="icon-button" type="button" aria-label={`移除 ${item.file.name}`} disabled={processing} onClick={() => removeItem(item.id)}>
                        <X aria-hidden="true" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>

            <section className="panel settings" aria-label="处理设置">
              <div className="panel-heading"><h2>处理设置</h2></div>

              {mode === "merge" && (
                <div className="notice-box">
                  <FileText aria-hidden="true" />
                  <span>拖动文件或使用箭头调整顺序。页面将按列表从上到下合并。</span>
                </div>
              )}

              {mode === "split" && (
                <>
                  <div className="field">
                    <span className="field-label">拆分方式</span>
                    <div className="segment two">
                      <button type="button" className={splitMode === "range" ? "active" : ""} onClick={() => setSplitMode("range")}>提取页码</button>
                      <button type="button" className={splitMode === "each" ? "active" : ""} onClick={() => setSplitMode("each")}>每页单独</button>
                    </div>
                  </div>
                  {splitMode === "range" && (
                    <div className="field">
                      <label htmlFor="page-range">页码范围</label>
                      <input id="page-range" className="text-input" value={pageRange} onChange={(e) => setPageRange(e.target.value)} placeholder="例如：1-3, 5, 8-10" />
                      <span className="field-help">使用逗号分隔，重复页码会自动去重并按顺序排列。</span>
                    </div>
                  )}
                </>
              )}

              {mode === "render" && (
                <>
                  <div className="field">
                    <span className="field-label">图片格式</span>
                    <div className="segment two">
                      <button type="button" className={imageFormat === "image/jpeg" ? "active" : ""} onClick={() => setImageFormat("image/jpeg")}>JPG</button>
                      <button type="button" className={imageFormat === "image/png" ? "active" : ""} onClick={() => setImageFormat("image/png")}>PNG</button>
                    </div>
                  </div>
                  <div className="field">
                    <label htmlFor="scale">输出清晰度</label>
                    <select id="scale" className="select" value={scale} onChange={(e) => setScale(Number(e.target.value))}>
                      <option value={1}>1x（体积较小）</option>
                      <option value={1.5}>1.5x（推荐）</option>
                      <option value={2}>2x（更清晰）</option>
                    </select>
                  </div>
                </>
              )}

              <div className="action-row">
                {processing ? (
                  <button className="secondary-button" type="button" onClick={() => { cancelled.current = true; }}>
                    <X aria-hidden="true" /> 取消后续
                  </button>
                ) : (
                  <button className="primary-button" type="button" onClick={() => void processFiles()}>
                    <Play aria-hidden="true" /> {modeCopy[mode].action}
                  </button>
                )}
              </div>

              {(processing || progress > 0) && (
                <div className="progress-wrap" aria-live="polite">
                  <div className="progress-copy"><span>{processing ? "正在处理…" : "处理完成"}</span><span>{progress}%</span></div>
                  <div className="progress-track"><div className="progress-bar" style={{ width: `${progress}%` }} /></div>
                </div>
              )}
            </section>
          </div>
        )}

        {results.length > 0 && (
          <section className="results" aria-label="处理结果">
            <div className="results-heading">
              <h2><CheckCircle2 aria-hidden="true" /> 已完成 {results.length} 个文件</h2>
              <button className="secondary-button" type="button" onClick={() => void downloadAll()}>
                {results.length > 1 ? <Archive aria-hidden="true" /> : <Download aria-hidden="true" />}
                {results.length > 1 ? "下载全部 ZIP" : "下载文件"}
              </button>
            </div>
            <div className="result-grid">
              {results.map((result) => (
                <article className="result-card" key={result.name}>
                  <div className="result-preview">
                    {result.blob.type === "application/pdf" ? (
                      <span className="result-pdf">PDF</span>
                    ) : (
                      <img src={result.url} alt={`${result.name} 预览`} />
                    )}
                  </div>
                  <div className="result-copy">
                    <div className="result-name" title={result.name}>{result.name}</div>
                    <div className="result-meta">{result.meta}</div>
                    <button className="result-download" type="button" onClick={() => downloadBlob(result.blob, result.name)}>
                      <Download aria-hidden="true" /> 下载
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
