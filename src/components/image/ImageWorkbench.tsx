import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Archive,
  CheckCircle2,
  Download,
  LockKeyhole,
  Play,
  UploadCloud,
  X
} from "lucide-react";
import {
  createZip,
  downloadBlob,
  formatBytes,
  type OutputFile,
  replaceExtension,
  uniqueName,
  validateImageFiles
} from "../../lib/files";
import {
  extensionForMime,
  processImage,
  readImageDimensions,
  type ImageMime,
  type ResizeOptions
} from "../../lib/image";
import "../workbench.css";

type Mode = "compress" | "resize" | "convert";

interface Props {
  mode: Mode;
}

interface InputImage {
  id: string;
  file: File;
  url: string;
  width: number;
  height: number;
}

const modeCopy: Record<Mode, { action: string; drop: string }> = {
  compress: { action: "开始压缩", drop: "选择要压缩的图片" },
  resize: { action: "调整尺寸", drop: "选择要调整的图片" },
  convert: { action: "转换格式", drop: "选择要转换的图片" }
};

function mimeForFile(file: File): ImageMime {
  if (file.type === "image/png") return "image/png";
  if (file.type === "image/webp") return "image/webp";
  return "image/jpeg";
}

export default function ImageWorkbench({ mode }: Props) {
  const [items, setItems] = useState<InputImage[]>([]);
  const [results, setResults] = useState<OutputFile[]>([]);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [quality, setQuality] = useState(mode === "compress" ? 78 : 90);
  const [outputMime, setOutputMime] = useState<ImageMime>("image/webp");
  const [background, setBackground] = useState("#ffffff");
  const [resizeMode, setResizeMode] = useState<ResizeOptions["mode"]>("longest");
  const [width, setWidth] = useState(1920);
  const [height, setHeight] = useState(1080);
  const [percent, setPercent] = useState(50);
  const [longest, setLongest] = useState(1600);
  const [lockRatio, setLockRatio] = useState(true);
  const [allowUpscale, setAllowUpscale] = useState(false);
  const cancelled = useRef(false);
  const itemsRef = useRef(items);
  const resultsRef = useRef(results);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  useEffect(() => {
    resultsRef.current = results;
  }, [results]);

  useEffect(
    () => () => {
      for (const item of itemsRef.current) URL.revokeObjectURL(item.url);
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
    const combined = [...items.map((item) => item.file), ...selected];
    const validation = validateImageFiles(combined);
    if (validation) {
      setError(validation);
      return;
    }
    clearResults();

    try {
      const created: InputImage[] = [];
      for (const file of selected) {
        const dimensions = await readImageDimensions(file);
        created.push({
          id: `${file.name}-${file.lastModified}-${crypto.randomUUID()}`,
          file,
          url: URL.createObjectURL(file),
          ...dimensions
        });
      }
      setItems((current) => [...current, ...created]);
    } catch {
      setError("有图片无法读取，可能文件已损坏或格式与扩展名不一致。");
    }
  };

  const removeItem = (id: string) => {
    setItems((current) => {
      const target = current.find((item) => item.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return current.filter((item) => item.id !== id);
    });
    clearResults();
  };

  const clearAll = () => {
    for (const item of items) URL.revokeObjectURL(item.url);
    setItems([]);
    clearResults();
    setError("");
  };

  const processFiles = async () => {
    if (items.length === 0) {
      setError("请先选择图片。");
      return;
    }
    clearResults();
    setError("");
    setProcessing(true);
    cancelled.current = false;
    const nextResults: OutputFile[] = [];
    const usedNames = new Set<string>();

    try {
      for (let index = 0; index < items.length; index += 1) {
        if (cancelled.current) break;
        const item = items[index];
        const targetMime = mode === "convert" ? outputMime : mimeForFile(item.file);
        const resize: ResizeOptions | undefined =
          mode === "resize"
            ? {
                mode: resizeMode,
                width,
                height,
                percent,
                longest,
                lockRatio,
                allowUpscale
              }
            : undefined;
        const output = await processImage(item.file, {
          mime: targetMime,
          quality: quality / 100,
          background,
          resize
        });
        const extension = extensionForMime(targetMime);
        const stemSuffix = mode === "compress" ? "-compressed" : mode === "resize" ? "-resized" : "";
        const name = uniqueName(
          replaceExtension(`${item.file.name.replace(/\.[^.]+$/, "")}${stemSuffix}`, extension),
          usedNames
        );
        const warning =
          mode === "compress" && targetMime === "image/png" && output.blob.size >= item.file.size
            ? "PNG 体积未减小，建议使用“图片转格式”转换为 WebP。"
            : undefined;
        nextResults.push({
          name,
          blob: output.blob,
          url: URL.createObjectURL(output.blob),
          meta: `${output.width} × ${output.height} · ${formatBytes(output.blob.size)}`,
          warning
        });
        setResults([...nextResults]);
        setProgress(Math.round(((index + 1) / items.length) * 100));
        await new Promise((resolve) => window.setTimeout(resolve, 0));
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "图片处理失败，请减少文件数量后重试。");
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
    downloadBlob(zip, `轻处理-${mode === "compress" ? "压缩图片" : mode === "resize" ? "调整尺寸" : "格式转换"}.zip`);
  };

  return (
    <div className="workbench" data-testid={`image-${mode}-workbench`}>
      <div className="workbench-bar">
        <span className="local-state">
          <LockKeyhole aria-hidden="true" /> 浏览器本地处理
        </span>
        <span className="limit-copy">最多 20 张 · 单张 25MB · JPG / PNG / WebP</span>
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
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={(event) => {
              void addFiles([...(event.target.files ?? [])]);
              event.target.value = "";
            }}
          />
          <div>
            <span className="dropzone-icon"><UploadCloud aria-hidden="true" /></span>
            <strong>{modeCopy[mode].drop}</strong>
            <span>点击选择，或把图片拖到这里</span>
          </div>
        </label>

        {error && (
          <div className="error-box" role="alert">
            <AlertCircle aria-hidden="true" /> <span>{error}</span>
          </div>
        )}

        {items.length > 0 && (
          <div className="workspace-grid">
            <section className="panel" aria-label="已选择图片">
              <div className="panel-heading">
                <h2>已选择图片</h2>
                <button className="text-button" type="button" onClick={clearAll} disabled={processing}>
                  清空全部
                </button>
              </div>
              <div className="file-list">
                {items.map((item) => (
                  <div className="file-row" key={item.id}>
                    <img className="file-thumb" src={item.url} alt="" />
                    <div className="file-copy">
                      <div className="file-name" title={item.file.name}>{item.file.name}</div>
                      <div className="file-meta">
                        {item.width} × {item.height} · {formatBytes(item.file.size)}
                      </div>
                    </div>
                    <button
                      className="icon-button"
                      type="button"
                      aria-label={`移除 ${item.file.name}`}
                      onClick={() => removeItem(item.id)}
                      disabled={processing}
                    >
                      <X aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            </section>

            <section className="panel settings" aria-label="处理设置">
              <div className="panel-heading"><h2>处理设置</h2></div>

              {mode === "convert" && (
                <>
                  <div className="field">
                    <span className="field-label">输出格式</span>
                    <select className="select" value={outputMime} onChange={(e) => setOutputMime(e.target.value as ImageMime)}>
                      <option value="image/webp">WebP（体积更小）</option>
                      <option value="image/jpeg">JPG（兼容性好）</option>
                      <option value="image/png">PNG（支持透明）</option>
                    </select>
                  </div>
                  {outputMime === "image/jpeg" && (
                    <div className="field">
                      <label htmlFor="background">透明区域填充色</label>
                      <input
                        id="background"
                        className="color-input"
                        type="color"
                        value={background}
                        onChange={(e) => setBackground(e.target.value)}
                      />
                    </div>
                  )}
                </>
              )}

              {mode === "resize" && (
                <>
                  <div className="field">
                    <span className="field-label">调整方式</span>
                    <div className="segment">
                      <button type="button" className={resizeMode === "longest" ? "active" : ""} onClick={() => setResizeMode("longest")}>最长边</button>
                      <button type="button" className={resizeMode === "pixels" ? "active" : ""} onClick={() => setResizeMode("pixels")}>像素</button>
                      <button type="button" className={resizeMode === "percent" ? "active" : ""} onClick={() => setResizeMode("percent")}>百分比</button>
                    </div>
                  </div>
                  {resizeMode === "longest" && (
                    <div className="field">
                      <label htmlFor="longest">最长边（像素）</label>
                      <input id="longest" className="number-input" type="number" min="1" max="12000" value={longest} onChange={(e) => setLongest(Number(e.target.value))} />
                    </div>
                  )}
                  {resizeMode === "percent" && (
                    <div className="field">
                      <label htmlFor="percent">缩放百分比</label>
                      <input id="percent" className="number-input" type="number" min="1" max={allowUpscale ? 400 : 100} value={percent} onChange={(e) => setPercent(Number(e.target.value))} />
                    </div>
                  )}
                  {resizeMode === "pixels" && (
                    <>
                      <div className="field-row">
                        <div className="field">
                          <label htmlFor="width">宽度</label>
                          <input id="width" className="number-input" type="number" min="1" max="12000" value={width} onChange={(e) => setWidth(Number(e.target.value))} />
                        </div>
                        <div className="field">
                          <label htmlFor="height">高度</label>
                          <input id="height" className="number-input" type="number" min="1" max="12000" value={height} disabled={lockRatio} onChange={(e) => setHeight(Number(e.target.value))} />
                        </div>
                      </div>
                      <label className="checkbox-row">
                        <input type="checkbox" checked={lockRatio} onChange={(e) => setLockRatio(e.target.checked)} />
                        锁定原图比例（高度将自动计算）
                      </label>
                    </>
                  )}
                  <label className="checkbox-row">
                    <input type="checkbox" checked={allowUpscale} onChange={(e) => setAllowUpscale(e.target.checked)} />
                    允许放大超过原图尺寸
                  </label>
                </>
              )}

              {mode !== "resize" && outputMime !== "image/png" && (
                <div className="field">
                  <label htmlFor="quality">图片质量</label>
                  <div className="range-row">
                    <input id="quality" type="range" min="35" max="100" value={quality} onChange={(e) => setQuality(Number(e.target.value))} />
                    <span className="range-value">{quality}%</span>
                  </div>
                  <span className="field-help">质量越低，通常文件越小。建议保持在 70% 以上。</span>
                </div>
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
                  <div className="result-preview"><img src={result.url} alt={`${result.name} 预览`} /></div>
                  <div className="result-copy">
                    <div className="result-name" title={result.name}>{result.name}</div>
                    <div className="result-meta">{result.meta}</div>
                    {result.warning && <div className="result-warning">{result.warning}</div>}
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
