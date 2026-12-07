'use client';

import { useEffect, useRef } from 'react';

/**
 * Minimal WYSIWYG editor for the blog. A contentEditable div driven by a
 * toolbar over the (deprecated but universally supported) `document.execCommand`
 * API. The editor is uncontrolled — React never re-renders its content — so the
 * caret stays put while typing; the parent only receives the HTML on change.
 */
export default function RichTextEditor({ value, onChange }: { value: string; onChange: (html: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (ref.current && ref.current.innerHTML !== value) {
      ref.current.innerHTML = value;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const emit = () => {
    if (ref.current) onChange(ref.current.innerHTML);
  };

  const cmd = (command: string, arg?: string) => {
    ref.current?.focus();
    document.execCommand(command, false, arg);
    emit();
  };

  const addLink = () => {
    const url = window.prompt('Link URL (https://…)');
    if (url) cmd('createLink', url);
  };

  return (
    <div className="rte">
      <div className="rte__toolbar" role="toolbar" aria-label="Formatting">
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => cmd('bold')} title="Bold">
          <strong>B</strong>
        </button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => cmd('italic')} title="Italic">
          <em>I</em>
        </button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => cmd('underline')} title="Underline">
          <u>U</u>
        </button>
        <span className="rte__sep" />
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => cmd('formatBlock', 'h2')} title="Heading">
          H2
        </button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => cmd('formatBlock', 'h3')} title="Subheading">
          H3
        </button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => cmd('formatBlock', 'p')} title="Paragraph">
          ¶
        </button>
        <span className="rte__sep" />
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => cmd('insertUnorderedList')} title="Bullet list">
          • List
        </button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => cmd('insertOrderedList')} title="Numbered list">
          1. List
        </button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => cmd('formatBlock', 'blockquote')} title="Quote">
          ❝
        </button>
        <span className="rte__sep" />
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={addLink} title="Add link">
          Link
        </button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => cmd('removeFormat')} title="Clear formatting">
          ✕
        </button>
      </div>
      <div
        ref={ref}
        className="rte__area"
        contentEditable
        suppressContentEditableWarning
        data-placeholder="Write here…"
        onInput={emit}
        onBlur={emit}
      />
    </div>
  );
}
