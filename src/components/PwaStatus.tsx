import { useEffect, useState } from "react";
import { registerSW } from "virtual:pwa-register";
import "./pwa-status.css";

export default function PwaStatus() {
  const [offline, setOffline] = useState(false);
  const [needRefresh, setNeedRefresh] = useState(false);
  const [update, setUpdate] = useState<((reloadPage?: boolean) => Promise<void>) | null>(null);

  useEffect(() => {
    const sync = () => setOffline(!navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);

    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        setNeedRefresh(true);
      }
    });
    setUpdate(() => updateSW);

    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  if (!offline && !needRefresh) return null;

  return (
    <div className="pwa-toast" role="status" aria-live="polite">
      <div>
        <strong>{offline ? "当前处于离线状态" : "轻处理有新版本"}</strong>
        <span>{offline ? "已缓存的工具仍可继续使用。" : "刷新后即可使用最新功能。"}</span>
      </div>
      {needRefresh && (
        <button type="button" onClick={() => void update?.(true)}>
          立即更新
        </button>
      )}
    </div>
  );
}
