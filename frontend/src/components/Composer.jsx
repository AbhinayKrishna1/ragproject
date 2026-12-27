import { useLayoutEffect, useRef } from "react";

export default function Composer({ value, onChange, onSend, onAttach, busy }) {
  const textarea = useRef(null);
  const canSend = value.trim().length > 0 && !busy;

  // Grow with the content, up to a limit, like ChatGPT/Gemini.
  useLayoutEffect(() => {
    const node = textarea.current;
    node.style.height = "auto";
    node.style.height = `${Math.min(node.scrollHeight, 200)}px`;
  }, [value]);

  const send = () => {
    if (canSend) onSend(value);
  };

  return (
    <form
      className="composer"
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
    >
      <button className="composer-icon" type="button" aria-label="Add PDFs" onClick={onAttach}>
        +
      </button>
      <label className="sr-only" htmlFor="question">Ask about your documents</label>
      <textarea
        id="question"
        ref={textarea}
        rows={1}
        maxLength={1000}
        autoComplete="off"
        placeholder="Ask about your documents…"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            send();
          }
        }}
      />
      <button className="send" type="submit" aria-label="Send" disabled={!canSend}>
        {busy ? <span className="spinner" aria-hidden="true" /> : <span aria-hidden="true">↑</span>}
      </button>
    </form>
  );
}
