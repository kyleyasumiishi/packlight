import { useState } from 'react';
import { generateShareToken, revokeShareToken } from '../../api/trips.js';

interface ShareTripButtonProps {
  tripId: string;
  shareToken: string | null;
  onUpdate: () => void;
}

export function ShareTripButton({ tripId, shareToken, onUpdate }: ShareTripButtonProps) {
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);

  async function copyToClipboard(text: string): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      setCopyError(true);
      setTimeout(() => setCopyError(false), 3000);
      return false;
    }
  }

  async function handleShare() {
    setLoading(true);
    try {
      const token = await generateShareToken(tripId);
      const url = `${window.location.origin}/share/${token}`;
      const ok = await copyToClipboard(url);
      if (ok) {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
      onUpdate();
    } catch {
      // API error handled
    } finally {
      setLoading(false);
    }
  }

  async function handleRevoke() {
    setLoading(true);
    try {
      await revokeShareToken(tripId);
      onUpdate();
    } catch {
      // API error handled
    } finally {
      setLoading(false);
    }
  }

  async function handleCopyLink() {
    if (!shareToken) return;
    const url = `${window.location.origin}/share/${shareToken}`;
    const ok = await copyToClipboard(url);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  if (shareToken) {
    return (
      <div className="flex items-center gap-2">
        <button
          onClick={handleCopyLink}
          className="px-3 py-1.5 text-sm bg-emerald-500 text-white rounded-lg hover:bg-emerald-600 transition-colors"
        >
          {copyError ? 'Copy failed' : copied ? 'Copied!' : 'Copy Share Link'}
        </button>
        <button
          onClick={handleRevoke}
          disabled={loading}
          className="px-3 py-1.5 text-sm border border-red-300 dark:border-red-700 text-red-600 dark:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 disabled:opacity-50 transition-colors"
        >
          Revoke
        </button>
      </div>
    );
  }

  return (
    <button
      onClick={handleShare}
      disabled={loading}
      className="px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-700 rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-50 transition-colors"
    >
      {loading ? 'Sharing...' : 'Share Trip'}
    </button>
  );
}
