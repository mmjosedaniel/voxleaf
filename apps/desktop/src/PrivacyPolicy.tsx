import { useId, useMemo, useRef, useState } from "react";
import { useUi } from "./ui-language";
import policy from "../../../docs/store/privacy/index.html?raw";

// Use the same copy as the standalone page. Only its text enters the UI.
// No HTML injection, WebView navigation or network request is needed.
export function PrivacyPolicy({ home = false }: { readonly home?: boolean }) {
  const { language, t } = useUi();
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [title, ...sections] = useMemo(() => {
    const document = new DOMParser().parseFromString(policy, "text/html");
    return Array.from(
      document.querySelectorAll(`article[lang="${language}"] > *`),
      (node) => ({ heading: node.tagName === "H3", text: node.textContent }),
    );
  }, [language]);
  const content = (
    <div className="privacy-copy" lang={language}>
      {sections.map(({ heading, text }) =>
        heading ? <h3 key={text}>{text}</h3> : <p key={text}>{text}</p>,
      )}
    </div>
  );

  if (!home) {
    return (
      <details onToggle={(event) => setExpanded(event.currentTarget.open)}>
        <summary>{title?.text}</summary>
        {expanded && content}
      </details>
    );
  }

  return (
    <>
      <button
        type="button"
        className="privacy-open"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        {title?.text}
      </button>
      <dialog ref={dialog} className="privacy-dialog" aria-labelledby={titleId}>
        <header>
          <h2 id={titleId}>{title?.text}</h2>
          <button type="button" onClick={() => dialog.current?.close()}>
            {t("Close")}
          </button>
        </header>
        <div role="region" aria-labelledby={titleId} tabIndex={0}>
          {content}
        </div>
      </dialog>
    </>
  );
}
