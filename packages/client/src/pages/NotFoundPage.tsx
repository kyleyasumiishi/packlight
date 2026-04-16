import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center px-4 bg-gray-50 dark:bg-gray-950">
      <h1 className="text-6xl font-bold text-gray-300 dark:text-gray-700 mb-4">404</h1>
      <p className="text-lg text-gray-600 dark:text-gray-400 mb-8">Page not found</p>
      <Link to="/" className="px-6 py-2 rounded-lg bg-emerald-500 text-white font-medium hover:bg-emerald-600 transition-colors">
        Go home
      </Link>
    </div>
  );
}
