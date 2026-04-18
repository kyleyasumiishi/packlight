import { createBrowserRouter } from 'react-router-dom';
import { ProtectedRoute } from './components/ProtectedRoute.js';
import { AppShell } from './components/layout/AppShell.js';
import { LandingPage } from './pages/LandingPage.js';
import { LoginPage } from './pages/LoginPage.js';
import { RegisterPage } from './pages/RegisterPage.js';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage.js';
import { ResetPasswordPage } from './pages/ResetPasswordPage.js';
import { TripsPage } from './pages/TripsPage.js';
import { TripDetailPage } from './pages/TripDetailPage.js';
import { ListDetailPage } from './pages/ListDetailPage.js';
import { ItemsPage } from './pages/ItemsPage.js';
import { ItemDetailPage } from './pages/ItemDetailPage.js';
import { SettingsPage } from './pages/SettingsPage.js';
import { FavoritesPage } from './pages/FavoritesPage.js';
import { ShareTripPage } from './pages/ShareTripPage.js';
import { NotFoundPage } from './pages/NotFoundPage.js';

export const router = createBrowserRouter([
  // Public routes
  { path: '/', element: <LandingPage /> },
  { path: '/login', element: <LoginPage /> },
  { path: '/register', element: <RegisterPage /> },
  { path: '/forgot-password', element: <ForgotPasswordPage /> },
  { path: '/reset-password/:token', element: <ResetPasswordPage /> },
  { path: '/share/:shareToken', element: <ShareTripPage /> },

  // Protected routes
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppShell />,
        children: [
          { path: '/trips', element: <TripsPage /> },
          { path: '/trips/:tripId', element: <TripDetailPage /> },
          { path: '/trips/:tripId/lists/:listId', element: <ListDetailPage /> },
          { path: '/favorites', element: <FavoritesPage /> },
          { path: '/items', element: <ItemsPage /> },
          { path: '/items/:itemId', element: <ItemDetailPage /> },
          { path: '/settings', element: <SettingsPage /> },
        ],
      },
    ],
  },

  // Catch-all
  { path: '*', element: <NotFoundPage /> },
]);
