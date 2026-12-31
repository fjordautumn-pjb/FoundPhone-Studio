import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Phone } from "../Phone";
import { validateWork, type Work } from "../schema";
import "../styles.css";
import "./player.css";
function StoryPlayer() {
  const [work, setWork] = useState<Work | null>(null),
    [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    let active = true;
    const timeout = window.setTimeout(() => {
      abort.abort();
      if (active) setError("加载超时，请重试或切换网络");
    }, 15000);
    fetch(
      new URLSearchParams(location.search).get("preview") === "test"
        ? "./test-work.json"
        : new URLSearchParams(location.search).get("template") === "blank"
          ? "./blank-work.json"
          : "./work.json",
      { signal: abort.signal, cache: attempt ? "reload" : "default" },
    )
      .then((r) => {
        if (!r.ok) throw Error("缺少作品文件，请运行 npm run story:build");
        return r.json();
      })
      .then((x) => {
        if (!active || abort.signal.aborted) return;
        const w = validateWork(x);
        document.title =
          w.id === "new-year-2027-phone" || w.title === "捡手机"
            ? w.title
            : w.title + " · 捡手机";
        setWork(w);
      })
      .catch((e) => {
        if (active && e.name !== "AbortError") setError(String(e));
      })
      .finally(() => window.clearTimeout(timeout));
    return () => { active = false; window.clearTimeout(timeout); abort.abort(); };
  }, [attempt]);
  return (
    <main className="story-runtime">
      {work ? (
        <Phone work={work} />
      ) : (
        <div role="status"><p>{error || "正在打开手机…"}</p>{error && <button type="button" onClick={() => { setError(""); setAttempt((n) => n + 1); }}>重新加载</button>}</div>
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<StoryPlayer />);
