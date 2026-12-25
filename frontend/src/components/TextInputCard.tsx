import React, { useState } from 'react';
import { ClipboardPaste, FileText, Link2, Search, Trash2 } from 'lucide-react';

interface TextInputCardProps {
  disabled: boolean;
  onSubmit: (payload: { text?: string; url?: string }) => void;
}

export const TextInputCard: React.FC<TextInputCardProps> = ({ disabled, onSubmit }) => {
  const [text, setText] = useState('');
  const [url, setUrl] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const handlePasteText = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) {
        setText(clip);
        setUrl('');
        setLocalError(null);
      }
    } catch {
      setLocalError('Clipboard access was blocked by your browser. Please paste directly with Ctrl+V / Cmd+V.');
    }
  };

  const handleClear = () => {
    setText('');
    setUrl('');
    setLocalError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    const trimmedUrl = url.trim();
    const trimmedText = text.trim();

    if (!trimmedUrl && !trimmedText) {
      setLocalError('Please paste a news article/claim or enter a news URL.');
      return;
    }

    if (trimmedUrl) {
      if (!/^https?:\/\/.+/i.test(trimmedUrl)) {
        setLocalError('Please enter a valid URL starting with http:// or https://.');
        return;
      }
      onSubmit({ url: trimmedUrl });
      return;
    }

    if (trimmedText.length < 15) {
      setLocalError('Please enter at least 15 characters so VERITY can identify a claim.');
      return;
    }

    onSubmit({ text: trimmedText });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md"
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Text or News URL</h2>
            <p className="text-xs text-slate-500">Paste a claim, full article, or live web link</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handlePasteText}
            disabled={disabled}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            <ClipboardPaste className="h-3.5 w-3.5" />
            Paste
          </button>
          <button
            type="button"
            onClick={handleClear}
            disabled={disabled || (!text && !url)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear
          </button>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-4">
        <div>
          <label htmlFor="news-text" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
            News Article or Claim
          </label>
          <textarea
            id="news-text"
            rows={7}
            value={text}
            disabled={disabled}
            onChange={(e) => {
              setText(e.target.value);
              if (e.target.value.trim() && url) setUrl('');
              setLocalError(null);
            }}
            placeholder="Paste a news article, social media post, or factual claim here..."
            className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60"
          />
          <div className="mt-1 flex justify-between text-[11px] text-slate-400">
            <span>Individual factual sentences will be extracted automatically</span>
            <span>{text.length.toLocaleString()} / 25,000</span>
          </div>
        </div>

        <div className="relative flex items-center py-0.5">
          <div className="flex-grow border-t border-slate-200" />
          <span className="mx-3 text-xs font-semibold uppercase text-slate-400">OR</span>
          <div className="flex-grow border-t border-slate-200" />
        </div>

        <div>
          <label htmlFor="news-url" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
            News Article URL
          </label>
          <div className="relative">
            <Link2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="news-url"
              type="url"
              value={url}
              disabled={disabled}
              onChange={(e) => {
                setUrl(e.target.value);
                if (e.target.value.trim() && text) setText('');
                setLocalError(null);
              }}
              placeholder="https://www.reuters.com/world/..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-3.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60"
            />
          </div>
        </div>

        {localError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {localError}
          </div>
        )}
      </div>

      <button
        type="submit"
        disabled={disabled}
        className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Search className="h-4 w-4" />
        Analyze News
      </button>
    </form>
  );
};
