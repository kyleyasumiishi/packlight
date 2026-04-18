import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '../contexts/ThemeContext.js';
import { useAuth } from '../contexts/AuthContext.js';
import type { ApiKey } from 'shared';
import type { ApiKeyWithRawKey } from '../api/apiKeys.js';
import { listApiKeys, createApiKey, deleteApiKey } from '../api/apiKeys.js';
import { client } from '../utils/client.js';
import {
  exportItemsCsv,
  exportItemsJson,
  exportAllTripsCsv,
  exportAllTripsJson,
} from '../api/export.js';
import { useItemsPerPage, useTripsPerPage, type PerPageOption } from '../hooks/usePerPage.js';
import { useTempUnit } from '../hooks/useTempUnit.js';
import { useCompactView } from '../hooks/useCompactView.js';

const PER_PAGE_OPTIONS: { value: PerPageOption; label: string }[] = [
  { value: 25, label: '25' },
  { value: 50, label: '50' },
  { value: 100, label: '100' },
  { value: 'max', label: 'Max' },
];

export function SettingsPage() {
  const { theme, toggleTheme } = useTheme();
  const { logout } = useAuth();
  const navigate = useNavigate();

  // API key state
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [newKeyName, setNewKeyName] = useState('');
  const [createdKey, setCreatedKey] = useState<ApiKeyWithRawKey | null>(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  // Per-page settings
  const { perPage: itemsPerPage, setPerPage: setItemsPerPage } = useItemsPerPage();
  const { perPage: tripsPerPage, setPerPage: setTripsPerPage } = useTripsPerPage();
  const { tempUnit, setTempUnit } = useTempUnit();
  const { compactView, setCompactView } = useCompactView();

  // Account deletion state
  const [showDeleteAccount, setShowDeleteAccount] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);

  const fetchKeys = useCallback(async () => {
    try {
      const data = await listApiKeys();
      setKeys(data);
    } catch {
      // Silently handle — keys will be empty
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchKeys();
  }, [fetchKeys]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyName.trim()) return;

    setCreating(true);
    setError('');
    try {
      const key = await createApiKey(newKeyName.trim());
      setCreatedKey(key);
      setNewKeyName('');
      await fetchKeys();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create API key');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await deleteApiKey(id);
      setKeys((prev) => prev.filter((k) => k.id !== id));
      if (createdKey?.id === id) setCreatedKey(null);
    } catch {
      // Silently handle
    }
  };

  const handleCopy = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      await client('/api/auth/account', { method: 'DELETE' });
      // Full page reload to clear all auth state and caches
      window.location.href = '/';
    } catch {
      setDeleting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 pb-24 md:pb-8">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">Settings</h1>

      <div className="space-y-6">
        {/* Appearance */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Appearance</h2>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-900 dark:text-white">Dark mode</p>
              <p className="text-xs text-gray-500 dark:text-gray-500">Toggle between dark and light theme</p>
            </div>
            <button
              onClick={toggleTheme}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                theme === 'dark' ? 'bg-emerald-500' : 'bg-gray-300'
              }`}
            >
              <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                theme === 'dark' ? 'translate-x-6' : 'translate-x-1'
              }`} />
            </button>
          </div>
        </div>

        {/* Display */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Display</h2>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-900 dark:text-white">Items per page</p>
                <p className="text-xs text-gray-500 dark:text-gray-500">Number of items shown on the catalog page</p>
              </div>
              <select
                value={String(itemsPerPage)}
                onChange={(e) => setItemsPerPage(e.target.value === 'max' ? 'max' : Number(e.target.value) as 25 | 50 | 100)}
                className="px-3 py-1.5 text-sm rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {PER_PAGE_OPTIONS.map((opt) => (
                  <option key={String(opt.value)} value={String(opt.value)}>{opt.label}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-900 dark:text-white">Trips per page</p>
                <p className="text-xs text-gray-500 dark:text-gray-500">Number of trips shown on the trips page</p>
              </div>
              <select
                value={String(tripsPerPage)}
                onChange={(e) => setTripsPerPage(e.target.value === 'max' ? 'max' : Number(e.target.value) as 25 | 50 | 100)}
                className="px-3 py-1.5 text-sm rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {PER_PAGE_OPTIONS.map((opt) => (
                  <option key={String(opt.value)} value={String(opt.value)}>{opt.label}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-900 dark:text-white">Temperature unit</p>
                <p className="text-xs text-gray-500 dark:text-gray-500">Unit for weather temperatures on trip pages</p>
              </div>
              <div className="flex rounded-lg border border-gray-300 dark:border-gray-700 overflow-hidden">
                <button
                  onClick={() => setTempUnit('F')}
                  className={`px-3 py-1.5 text-sm font-medium transition-colors ${
                    tempUnit === 'F'
                      ? 'bg-emerald-500 text-white'
                      : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700'
                  }`}
                >
                  °F
                </button>
                <button
                  onClick={() => setTempUnit('C')}
                  className={`px-3 py-1.5 text-sm font-medium transition-colors ${
                    tempUnit === 'C'
                      ? 'bg-emerald-500 text-white'
                      : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700'
                  }`}
                >
                  °C
                </button>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-900 dark:text-white">Compact view</p>
                <p className="text-xs text-gray-500 dark:text-gray-500">Hide images and use tighter layout on Trips and Items pages</p>
              </div>
              <button
                onClick={() => setCompactView(!compactView)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  compactView ? 'bg-emerald-500' : 'bg-gray-300 dark:bg-gray-600'
                }`}
              >
                <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  compactView ? 'translate-x-6' : 'translate-x-1'
                }`} />
              </button>
            </div>
          </div>
        </div>

        {/* Export Data */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">Export Data</h2>
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
            Download your data as CSV or JSON. Your data is always yours.
          </p>

          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
              <div>
                <p className="text-sm font-medium text-gray-900 dark:text-white">All Trips</p>
                <p className="text-xs text-gray-500 dark:text-gray-500">All trips with lists, sections, and items</p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={exportAllTripsCsv}
                  className="px-3 py-1.5 text-xs font-medium bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
                >
                  CSV
                </button>
                <button
                  onClick={exportAllTripsJson}
                  className="px-3 py-1.5 text-xs font-medium bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
                >
                  JSON
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
              <div>
                <p className="text-sm font-medium text-gray-900 dark:text-white">Item Catalog</p>
                <p className="text-xs text-gray-500 dark:text-gray-500">All items with categories, weights, and usage counts</p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={exportItemsCsv}
                  className="px-3 py-1.5 text-xs font-medium bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
                >
                  CSV
                </button>
                <button
                  onClick={exportItemsJson}
                  className="px-3 py-1.5 text-xs font-medium bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
                >
                  JSON
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* API Keys */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">API Keys</h2>
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
            Create API keys to connect PackLight with Claude Desktop, Claude.ai, or other MCP clients. Maximum 5 keys.
          </p>

          {/* Newly created key banner */}
          {createdKey && (
            <div className="mb-4 p-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-lg">
              <p className="text-sm font-medium text-emerald-800 dark:text-emerald-200 mb-1">
                API key created! Copy it now — it won&apos;t be shown again.
              </p>
              <div className="flex items-center gap-2">
                <code className="flex-1 text-xs bg-white dark:bg-gray-800 px-3 py-2 rounded border border-gray-200 dark:border-gray-700 font-mono text-gray-900 dark:text-gray-100 break-all">
                  {createdKey.rawKey}
                </code>
                <button
                  onClick={() => handleCopy(createdKey.rawKey)}
                  className="shrink-0 px-3 py-2 text-xs font-medium bg-emerald-500 text-white rounded hover:bg-emerald-600 transition-colors"
                >
                  {copied ? 'Copied!' : 'Copy'}
                </button>
              </div>
            </div>
          )}

          {/* Create form */}
          <form onSubmit={handleCreate} className="flex gap-2 mb-4">
            <input
              type="text"
              value={newKeyName}
              onChange={(e) => setNewKeyName(e.target.value)}
              placeholder="Key name (e.g. Claude Desktop)"
              className="flex-1 px-3 py-2 text-sm bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              disabled={creating || keys.length >= 5}
            />
            <button
              type="submit"
              disabled={creating || !newKeyName.trim() || keys.length >= 5}
              className="px-4 py-2 text-sm font-medium bg-emerald-500 text-white rounded-lg hover:bg-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {creating ? 'Creating...' : 'Create'}
            </button>
          </form>

          {error && (
            <p className="text-sm text-red-500 mb-4">{error}</p>
          )}

          {/* Key list */}
          {loading ? (
            <p className="text-sm text-gray-500">Loading...</p>
          ) : keys.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-gray-500">No API keys yet.</p>
          ) : (
            <div className="space-y-2">
              {keys.map((key) => (
                <div
                  key={key.id}
                  className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-lg"
                >
                  <div>
                    <p className="text-sm font-medium text-gray-900 dark:text-white">{key.name}</p>
                    <p className="text-xs text-gray-500 font-mono">
                      {key.keyPrefix}... &middot; Created {new Date(key.createdAt * 1000).toLocaleDateString()}
                    </p>
                  </div>
                  <button
                    onClick={() => handleDelete(key.id)}
                    className="text-xs text-red-500 hover:text-red-600 font-medium transition-colors"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Account */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Account</h2>

          {/* Logout — visible on mobile since the top nav is hidden */}
          <div className="md:hidden mb-4">
            <button
              onClick={handleLogout}
              className="w-full py-2 rounded-lg border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 text-sm font-medium hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            >
              Log out
            </button>
          </div>

          {/* Delete account */}
          <div>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
              Permanently delete your account and all associated data. This action cannot be undone.
            </p>
            <button
              onClick={() => setShowDeleteAccount(true)}
              className="px-4 py-2 text-sm font-medium border border-red-300 dark:border-red-700 text-red-600 dark:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
            >
              Delete Account
            </button>
          </div>
        </div>
      </div>

      {/* Delete account confirmation modal */}
      {showDeleteAccount && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-900 rounded-lg p-6 max-w-sm w-full border border-gray-200 dark:border-gray-800">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">Delete Account?</h3>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
              This will permanently delete your account and all your trips, items, lists, and API keys. This cannot be undone.
            </p>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
              Type <strong className="text-gray-900 dark:text-white">delete</strong> to confirm:
            </p>
            <input
              type="text"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="delete"
              autoCapitalize="off"
              autoCorrect="off"
              className="w-full px-3 py-2 text-sm bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-red-500 mb-4"
            />
            <div className="flex gap-3">
              <button
                onClick={handleDeleteAccount}
                disabled={deleting || deleteConfirmText.trim().toLowerCase() !== 'delete'}
                className="flex-1 px-4 py-2 bg-red-500 text-white rounded-lg font-medium hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {deleting ? 'Deleting...' : 'Delete Account'}
              </button>
              <button
                onClick={() => {
                  setShowDeleteAccount(false);
                  setDeleteConfirmText('');
                }}
                className="px-4 py-2 text-gray-600 dark:text-gray-400 border border-gray-300 dark:border-gray-700 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
