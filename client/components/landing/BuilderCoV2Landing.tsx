/**
 * Builderco v2 landing — pixel-faithful port of the approved Builderco-v2.html
 * prototype. The markup, stylesheet and scroll engine are the prototype's own
 * files (builderco-v2.body.html / .css / .script.js) so the page looks and
 * animates exactly like the preview. Do NOT restyle or re-implement these in
 * React/Tailwind; edit the three source files instead.
 *
 * Routing: [data-auth] and [data-modal] / [data-cat] CTAs are mapped to real
 * routes below. The click listener runs in the capture phase so the
 * prototype's own modal handlers never fire for them.
 */
import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import css from "./builderco-v2.css?raw";
import body from "./builderco-v2.body.html?raw";
import script from "./builderco-v2.script.js?raw";

const FONT_HREF =
  "https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:ital,wght@0,400;0,500;0,600;0,700;0,800;1,700&family=Space+Grotesk:wght@500;600;700&display=swap";

// The prototype runs the live app's own copy intact; this only hides the
// app-wide floating call launcher so it cannot sit on top of the hero.
const HIDE_APP_CHROME = `
body.lv2-landing [data-voice-call],
body.lv2-landing .voice-assistant-fab,
body.lv2-landing [aria-label*="oice call" i],
body.lv2-landing [aria-label*="oice assistant" i]{display:none!important}
`;

export default function BuilderCoV2Landing() {
  const rootRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    // 1. Fonts (removed on unmount so the app UI is left untouched)
    const font = document.createElement("link");
    font.rel = "stylesheet";
    font.href = FONT_HREF;
    font.setAttribute("data-bc-v2", "");
    document.head.appendChild(font);

    // 2. Route the CTAs (capture phase, before the prototype's own handlers)
    const onClick = (e: MouseEvent) => {
      const t = e.target as HTMLElement | null;
      if (!t || !t.closest) return;
      const el = t.closest<HTMLElement>("[data-modal],[data-cat],[data-auth]");
      if (!el) return;

      e.preventDefault();
      e.stopPropagation();

      if (el.dataset.auth === "site") {
        navigate("/home");
        return;
      }
      if (el.dataset.auth === "login") {
        navigate("/login");
        return;
      }
      if (el.dataset.auth === "register") {
        // Registered from the landing: the register flow drops the app chrome.
        navigate("/register?from=landing");
        return;
      }

      let to = "/home";
      if (el.dataset.modal === "join") to = "/join";
      if (el.closest("#materials")) {
        to = el.dataset.modal === "join" ? "/register-supplier" : "/materials";
      }
      if (/agency/i.test(el.textContent || "")) to = "/register-agency";
      navigate(to);
    };
    root.addEventListener("click", onClick, true);

    // 3. Run the scroll engine; track what it registers so it can be undone
    const w = window as any;
    const added: Array<[EventTarget, string, any, any]> = [];
    const timers: number[] = [];
    let stopped = false;
    const realRAF = w.requestAnimationFrame.bind(w);
    const realWin = w.addEventListener.bind(w);
    const realDoc = document.addEventListener.bind(document);
    const realST = w.setTimeout.bind(w);
    w.addEventListener = (t: string, f: any, o?: any) => {
      added.push([w, t, f, o]);
      realWin(t, f, o);
    };
    document.addEventListener = (t: string, f: any, o?: any) => {
      added.push([document, t, f, o]);
      realDoc(t, f, o);
    };
    w.requestAnimationFrame = (cb: FrameRequestCallback) =>
      stopped ? 0 : realRAF(cb);
    w.setTimeout = (cb: any, ms?: number, ...a: any[]) => {
      const id = realST(cb, ms, ...a);
      timers.push(id);
      return id;
    };
    try {
      // eslint-disable-next-line no-new-func
      new Function(script)();
    } finally {
      // only the synchronous registration phase is patched
      w.addEventListener = realWin;
      document.addEventListener = realDoc;
      w.setTimeout = realST;
    }

    return () => {
      stopped = true;
      root.removeEventListener("click", onClick, true);
      added.forEach(([t, n, f, o]) => t.removeEventListener(n, f, o));
      timers.forEach((id) => clearTimeout(id));
      root.innerHTML = body; // restore pristine markup (StrictMode / re-mount safe)
      font.remove();
      document.documentElement.classList.remove("js");
      document.body.style.overflow = "";
      w.requestAnimationFrame = realRAF;
    };
  }, [navigate]);

  // The stylesheet is rendered with the first paint (not appended after it),
  // otherwise the raw 27KB of markup flashes unstyled for one frame.
  return (
    <>
      <style data-bc-v2 dangerouslySetInnerHTML={{ __html: css + HIDE_APP_CHROME }} />
      <div
        ref={rootRef}
        id="bc-root"
        dangerouslySetInnerHTML={{ __html: body }}
      />
    </>
  );
}
