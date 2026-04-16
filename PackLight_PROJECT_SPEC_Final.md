# PackLight — Project Specification

## Overview

PackLight is a full-stack personal packing list manager built for "one bag" travelers who care
about weight optimization and organized gear. Users manage a global item catalog, organize items
into named lists with drag-and-drop sections within trips, and get weather context for their
destination automatically. Built primarily for personal use (iPhone 14 / Firefox), with read-only
trip sharing in v1 and a full MCP server for AI assistant integration.

**Estimated scope:** ~130–145 source files, ~11,000–13,000 lines of code across 4 monorepo packages.

---

## Tech Stack & Rationale

| Package | Rationale |
|---|---|
| **React 18 + TypeScript + Vite** | Same proven stack as MediaShelf. TypeScript catches schema mismatches between the rich relational model and the UI. Vite's HMR keeps iteration fast. |
| **Tailwind CSS** | Utility-first CSS with dark mode via `dark:` prefix. Keeps styles colocated with components. |
| **React Router v6** | `createBrowserRouter` + `RouterProvider` pattern. Nested layouts for the app shell. |
| **@dnd-kit/core + @dnd-kit/sortable** | Best-in-class drag-and-drop for React. Accessible by default, mobile touch support, works with sorted lists and cross-container dragging (moving items between sections). |
| **Node.js + Express** | Same backend pattern as MediaShelf. Familiar, lightweight, good TypeScript support. |
| **SQLite via better-sqlite3** | Single-file database, perfect for Fly.io persistent volumes. No separate DB service. Foreign keys enforced via `PRAGMA foreign_keys = ON` on every connection. |
| **Drizzle ORM** | Type-safe queries that match the TypeScript schema. Schema migrations generated from diffs. Same as MediaShelf. |
| **Zod** | Validates all incoming API requests. Schema shared with frontend for form validation. |
| **JWT in httpOnly cookies** | Secure auth pattern established in MediaShelf. Cookies sent automatically, not accessible to JavaScript. |
| **Open-Meteo API** | Completely free, no API key required. Provides geocoding (destination → lat/lng), 16-day forecasts, and historical climate averages. |
| **Resend** | Email delivery for password reset. Same as MediaShelf. |
| **Fly.io** | Free tier with persistent volumes for SQLite. Docker-based deployment. Same as MediaShelf. |
| **Vitest + Supertest** | Fast test runner compatible with Vite. Supertest for HTTP endpoint tests. |
| **helmet** | Security headers (X-Frame-Options, CSP, etc.) applied to all Express responses. |
| **express-rate-limit** | Rate limiting on auth and password reset routes to prevent brute-force attacks. |
| **MCP SDK** | Anthropic's Model Context Protocol SDK. Exposes PackLight operations as AI-callable tools. Same pattern as MediaShelf. |

---

## Scope

### In Scope (v1)

- User registration, login, logout, password reset via email
- Trips: create, read, update, delete, copy (deep copy with all lists/sections/items)
- Trip cover image via URL with fallback placeholder
- Trip weather: geocode destination → fetch forecast (≤16 days) or historical climate averages (>16 days) from Open-Meteo
- Trip read-only sharing via share token (public URL, no account required to view)
- Trip membership table built for future collaboration (v2), single-member in v1
- Global item catalog per user: create, read, update, delete items
- Item fields: name (required), description (opt), weight + unit g/lb (opt), photo URL (opt), notes (opt), category (opt)
- Item detail view showing "Used in N trips" derived from join tables
- Items browsable and searchable from catalog view
- Packing lists within trips: create, rename, delete, reorder (drag-and-drop)
- Sections within lists: create, rename, delete, reorder (drag-and-drop); sections carry their items when reordered
- "Uncategorized" implicit section at bottom of each list for unassigned items
- Show/hide sections toggle per list (flat view vs. grouped view), persisted per list. **Flat view is display-only flattening:** all items render in one continuous list (ordered by section sortOrder, then item sortOrder within section), but section membership is preserved in the data. In flat view, "Add item" places items into Uncategorized. **Drag-and-drop is disabled in flat view** (drag handles grayed out, same treatment as when a display sort is active). To reorder items or move items between sections, switch to grouped view. Flat view is a "see everything at a glance" scanning mode, not an editing mode.
- Add items to a list: search-as-you-type dropdown against global catalog; context-aware placement (adds to bottom of active section or Uncategorized); creates new item if no match
- Remove items from a list
- Reorder items within a section (drag-and-drop)
- Move items between sections (drag-and-drop)
- Packed/unpacked checkbox per list item (lives on `list_items`, not global item)
- Sort items within sections: by name A–Z, name Z–A, weight high–low, weight low–high, packed status; sections stay fixed during sort; manual drag order preserved and restorable
- Weight display with unit conversion: user picks g or lb for list-level display; all items converted regardless of their stored unit
- API key management (up to 5 keys per user, same pattern as MediaShelf)
- MCP server: HTTP transport, tools for trips, lists, sections, and items
- Export: JSON and CSV (list-level, trip-level, and item catalog)
- Settings: dark/light mode, account deletion, API keys, items/trips per page, logout
- Landing page describing the app
- Responsive design, looks great on iPhone 14 / Firefox and desktop

### Out of Scope (v1 — deferred to v2/v3)

- Real-time collaborative editing (multiple users editing simultaneously)
- Collaborator accounts / invite flows (trip_members table built, UI deferred)
- Photo file uploads (URL linking only in v1)
- AI item suggestions based on weather or trip type
- Weight budget / optimization scoring
- Packing percentage stats per list or trip
- CSV import
- Public item catalog / community templates
- Mobile native app

---

## Critical Instructions for Claude Code

### Workflow Rules

1. **Read this entire spec before writing any code.** Do not start Phase 1 until you have read every section.
2. **One phase at a time.** Complete a phase fully — implementation + tests + Definition of Done checklist — before starting the next.
3. **Stop at every checkpoint.** Each phase ends with a `⏸️ CHECKPOINT`. Stop, summarize what was built, and wait for Kyle to review before proceeding.
4. **Tests are not optional.** Write tests alongside implementation. `npx vitest run` must pass before marking a phase done.
5. **TypeScript strict mode always.** `npx tsc --noEmit` must pass with zero errors before any checkpoint.
6. **Ask before adding dependencies.** Don't install packages not listed in this spec without checking first.
7. **Security check before every push.** Before `git push`, confirm no secrets, API keys, or credentials are in any committed file.
8. **Plan before complex features.** For drag-and-drop, weight conversion, weather integration, and copy-trip: write out the implementation plan in a comment block before coding. Kyle reviews the plan before you execute.
9. **Suggest a git commit message at every checkpoint.** After completing each phase and Kyle has reviewed, suggest a descriptive commit message following the pattern: `"Phase N: [short summary of what was built]"`. The message should be specific enough that future-Kyle can understand what changed from the git log alone — not just "Phase 5" but "Phase 5a: List item backend, add-item dropdown, packed checkbox".

### Common Mistakes to Avoid

**React / Frontend:**

1. **Never use array index as `key` in drag-and-drop lists.** Items and sections have stable database IDs — always use those as `key` props. Index-based keys cause React to re-render the wrong elements when order changes, breaking drag-and-drop animations.

2. **@dnd-kit requires stable IDs as strings.** `DndContext` and `SortableContext` require item IDs to be strings (or numbers, but strings are safer). Cast database integer IDs to strings: `id={String(item.id)}` on `useSortable`. Failing to do this causes silent drop failures.

3. **Cross-container drag (item → different section) requires `DragOverlay`.** When an item is dragged from one section to another, render a `DragOverlay` clone so the dragged item stays visible during the move. Without it the item disappears mid-drag.

4. **Derived values — don't store what you can compute.** Total list weight, packed item count, "used in N trips" — these are computed from existing data. Don't store them as separate database columns or state. Compute them with `useMemo` on the client or a JOIN query on the server. **Weight totals must account for quantity:** a list_item with `quantity: 3` and a 100 g item contributes 300 g to section subtotals and list totals. "Used in N trips" must use `COUNT(DISTINCT trips.id)` — the same item appearing multiple times in one trip still counts as 1 trip.

5. **Sort state is display-only — never mutate `sortOrder` on sort.** When the user sorts by weight or name, change the *display order* in component state, not the `sortOrder` values in the database. `sortOrder` is only written when the user manually drags and drops. Always preserve a way to return to manual order. **Drag handles must be disabled (grayed out, non-interactive) while any display sort is active.** User must click "Reset to manual order" to re-enable drag.

6. **Image `onError` fallback is required for all photo URLs.** Every `<img>` rendering a user-provided URL needs `onError={(e) => { e.currentTarget.src = '/placeholder-item.svg' }}`. External images break silently without this.

7. **`useParams()` returns strings — parse IDs explicitly.** `const { tripId } = useParams()` gives you a string. Pass it to API calls as-is (URLs are strings) but be consistent. Don't mix string/number ID comparisons.

8. **React Router v6 — use `createBrowserRouter`, not `<BrowserRouter>`.** Use `<Outlet />` in layout components, `useNavigate()` for programmatic navigation. Never use the v5 `<Switch>` API.

**Node / Backend:**

9. **`PRAGMA foreign_keys = ON` on every SQLite connection.** SQLite ignores foreign key constraints by default. PackLight's cascade deletes (trip → lists → list_items) depend on this. Add it to the connection initialization in `src/db/index.ts` before any query runs.

10. **Wrap all async route handlers in try/catch.** Express does not catch async errors automatically. Either use `express-async-errors` package or manually wrap every handler. Unhandled rejections silently crash routes.

11. **Weight unit conversion belongs in a shared utility, not inline.** Create `packages/shared/src/utils/weight.ts` exporting `convertWeight(value: number, from: WeightUnit, to: WeightUnit): number`. Both server (for CSV export) and client (for display) import from shared. Never duplicate conversion logic.

12. **Open-Meteo geocoding returns an array — handle zero results.** If a destination name doesn't geocode (e.g., typos, very small locations), the API returns an empty results array. Don't assume `results[0]` exists. Return a graceful `null` weather state and show "Weather unavailable for this destination" in the UI.

13. **Deep copy trip — items are NOT duplicated.** When copying a trip, create new rows in `trips`, `packing_lists`, `list_sections`, and `list_items` — but the `itemId` foreign keys on `list_items` point to the same existing rows in `items`. Never duplicate the global item catalog entries.

14. **CSV export — handle null/undefined weight gracefully.** Weight is optional on items. CSV cells for weight and unit must be empty strings (not "null" or "undefined") when weight is not set. Use `item.weight ?? ''` not `item.weight || ''` (the latter incorrectly treats 0 as falsy).

15. **`addToList` always creates a new row — never auto-increment quantity.** Since `list_items` is instance-based (no UNIQUE constraint on `listId + itemId`), calling `addToList` with an item that already exists in the list always creates a new `list_items` row. It never silently increments `quantity` on an existing row. Quantity is only changed by explicit user action (the quantity stepper in `ListItemRow`).

16. **CSV/JSON exports preserve every instance as a separate row.** Because the same catalog item can appear multiple times in a list (different sections, different notes), exports must emit each `list_items` row individually. Never collapse or deduplicate rows by `itemId` — each instance is a distinct pack entry.

17. **Use `100dvh`, not `100vh`, for mobile viewport height.** `100vh` does not account for the mobile browser chrome (URL bar, bottom toolbar) and causes content to be hidden behind it. `100dvh` (dynamic viewport height) adjusts correctly. This was a MediaShelf lesson.

18. **Test bottom-nav, dropdowns, and virtual keyboard on iPhone 14 Firefox.** The AddItemDropdown, section ⋮ menus, and bottom nav can collide with the iOS virtual keyboard or get clipped by the browser toolbar. Test these interactions specifically on iPhone 14 / Firefox during every checkpoint that touches list or item UI.

---

## File & Folder Structure

```
packlight/
├── package.json                    # Root workspace config
├── .gitignore
├── .env.example
├── docker-compose.yml              # Local dev with Docker (optional)
├── Dockerfile                      # Production build
├── fly.toml                        # Fly.io deployment config
│
├── packages/
│   ├── shared/                     # Shared TypeScript types + utilities
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── index.ts
│   │       ├── types/
│   │       │   ├── user.ts
│   │       │   ├── trip.ts
│   │       │   ├── list.ts
│   │       │   ├── section.ts
│   │       │   ├── item.ts
│   │       │   ├── listItem.ts
│   │       │   ├── weather.ts
│   │       │   └── api.ts          # Generic ApiResponse<T> wrapper type
│   │       └── utils/
│   │           ├── weight.ts       # convertWeight() shared utility
│   │           └── weather.ts      # formatWeatherSummary() shared utility
│   │
│   ├── server/                     # Express API
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── index.ts            # App entry point
│   │       ├── app.ts              # Express app setup, middleware
│   │       ├── db/
│   │       │   ├── index.ts        # SQLite connection, PRAGMA foreign_keys = ON
│   │       │   ├── schema.ts       # Drizzle schema definitions
│   │       │   └── migrations/     # Drizzle migration files
│   │       ├── middleware/
│   │       │   ├── auth.ts         # JWT cookie verification
│   │       │   ├── errorHandler.ts # Global error handler
│   │       │   └── shareAuth.ts    # Share token verification (read-only)
│   │       ├── routes/
│   │       │   ├── auth.ts
│   │       │   ├── trips.ts
│   │       │   ├── lists.ts
│   │       │   ├── sections.ts
│   │       │   ├── items.ts
│   │       │   ├── listItems.ts
│   │       │   ├── apiKeys.ts
│   │       │   ├── export.ts
│   │       │   └── share.ts        # Public share token routes
│   │       ├── services/
│   │       │   ├── auth.ts
│   │       │   ├── trips.ts        # Includes copyTrip()
│   │       │   ├── lists.ts
│   │       │   ├── sections.ts
│   │       │   ├── items.ts
│   │       │   ├── listItems.ts
│   │       │   ├── weather.ts      # Open-Meteo geocoding + forecast
│   │       │   └── export.ts       # JSON + CSV generation
│   │       └── __tests__/
│   │           ├── auth.test.ts
│   │           ├── trips.test.ts
│   │           ├── lists.test.ts
│   │           ├── sections.test.ts
│   │           ├── items.test.ts
│   │           ├── listItems.test.ts
│   │           ├── weather.test.ts
│   │           ├── export.test.ts
│   │           └── helpers/
│   │               └── testDb.ts   # In-memory SQLite test database
│   │
│   ├── client/                     # React frontend
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── vite.config.ts
│   │   ├── index.html
│   │   └── src/
│   │       ├── main.tsx
│   │       ├── router.tsx          # createBrowserRouter config
│   │       ├── api/                # Typed API client functions
│   │       │   ├── trips.ts
│   │       │   ├── lists.ts
│   │       │   ├── sections.ts
│   │       │   ├── items.ts
│   │       │   ├── listItems.ts
│   │       │   ├── auth.ts
│   │       │   └── export.ts
│   │       ├── components/
│   │       │   ├── layout/
│   │       │   │   ├── AppShell.tsx        # Nav + Outlet wrapper
│   │       │   │   ├── Navbar.tsx
│   │       │   │   └── PageContainer.tsx
│   │       │   ├── ui/                     # Reusable primitives
│   │       │   │   ├── Button.tsx
│   │       │   │   ├── Input.tsx
│   │       │   │   ├── Modal.tsx
│   │       │   │   ├── Spinner.tsx
│   │       │   │   ├── CoverImage.tsx      # URL image with fallback
│   │       │   │   ├── WeightBadge.tsx     # Displays weight with unit
│   │       │   │   └── EmptyState.tsx
│   │       │   ├── trips/
│   │       │   │   ├── TripCard.tsx
│   │       │   │   ├── TripForm.tsx
│   │       │   │   ├── TripWeather.tsx
│   │       │   │   ├── TripCopyButton.tsx
│   │       │   │   └── ShareTripButton.tsx
│   │       │   ├── lists/
│   │       │   │   ├── ListCard.tsx
│   │       │   │   ├── ListForm.tsx
│   │       │   │   ├── ListWeightSummary.tsx
│   │       │   │   ├── SortControls.tsx
│   │       │   │   └── SectionToggle.tsx   # Show/hide sections toggle
│   │       │   ├── sections/
│   │       │   │   ├── SectionHeader.tsx   # Drag handle + rename + add item
│   │       │   │   ├── SectionForm.tsx
│   │       │   │   └── SortableSection.tsx # dnd-kit wrapper
│   │       │   ├── listItems/
│   │       │   │   ├── ListItemRow.tsx     # Checkbox + name + weight + drag handle
│   │       │   │   ├── SortableListItem.tsx
│   │       │   │   ├── AddItemDropdown.tsx # Search-as-you-type
│   │       │   │   └── DragOverlayItem.tsx # Ghost during cross-section drag
│   │       │   └── items/
│   │       │       ├── ItemCard.tsx
│   │       │       ├── ItemForm.tsx
│   │       │       └── ItemTripHistory.tsx # "Used in N trips"
│   │       ├── pages/
│   │       │   ├── LandingPage.tsx
│   │       │   ├── LoginPage.tsx
│   │       │   ├── RegisterPage.tsx
│   │       │   ├── ForgotPasswordPage.tsx
│   │       │   ├── ResetPasswordPage.tsx
│   │       │   ├── TripsPage.tsx           # Trip collection
│   │       │   ├── TripDetailPage.tsx      # Individual trip + lists
│   │       │   ├── ListDetailPage.tsx      # Individual list + sections + items
│   │       │   ├── ItemsPage.tsx           # Global item catalog
│   │       │   ├── ItemDetailPage.tsx      # Individual item + trip history
│   │       │   ├── SettingsPage.tsx
│   │       │   ├── ShareTripPage.tsx       # Public read-only view
│   │       │   └── NotFoundPage.tsx
│   │       ├── hooks/
│   │       │   ├── useAuth.ts
│   │       │   ├── useTrips.ts
│   │       │   ├── useLists.ts
│   │       │   ├── useSections.ts
│   │       │   ├── useItems.ts
│   │       │   ├── useListItems.ts
│   │       │   └── useWeightDisplay.ts     # Unit conversion + formatting
│   │       └── __tests__/
│   │           ├── AddItemDropdown.test.tsx
│   │           ├── ListItemRow.test.tsx
│   │           ├── SortableSection.test.tsx
│   │           ├── WeightBadge.test.tsx
│   │           └── useWeightDisplay.test.ts
│   │
│   └── mcp-server/                 # MCP server package
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           ├── index.ts            # stdio entry point (Claude Desktop)
│           ├── tools/
│           │   ├── trips.ts        # list_trips, get_trip, create_trip, copy_trip
│           │   ├── lists.ts        # list_packing_lists, create_list
│           │   ├── sections.ts     # list_sections, create_section
│           │   ├── items.ts        # search_items, add_item, update_item
│           │   └── listItems.ts    # add_to_list, remove_from_list, toggle_packed
│           └── apiClient.ts        # HTTP client that calls the Express API
```

**.gitignore contents:**
```
node_modules/
dist/
.env
.env.local
.DS_Store
*.log
packlight.db
packlight-test.db
*.db-shm
*.db-wal
```

---

## Routing Plan

| Route | Component | Auth Required | Description |
|---|---|---|---|
| `/` | `LandingPage` | No | Marketing/info page |
| `/login` | `LoginPage` | No | |
| `/register` | `RegisterPage` | No | |
| `/forgot-password` | `ForgotPasswordPage` | No | |
| `/reset-password/:token` | `ResetPasswordPage` | No | |
| `/trips` | `TripsPage` | Yes | Trip collection |
| `/trips/:tripId` | `TripDetailPage` | Yes | Trip + list cards |
| `/trips/:tripId/lists/:listId` | `ListDetailPage` | Yes | List + sections + items |
| `/items` | `ItemsPage` | Yes | Global item catalog |
| `/items/:itemId` | `ItemDetailPage` | Yes | Item detail + trip history |
| `/settings` | `SettingsPage` | Yes | |
| `/share/:shareToken` | `ShareTripPage` | No | Public read-only trip view |
| `*` | `NotFoundPage` | No | |

---

## Database Schema

### Tables

```typescript
// users
{
  id: integer PRIMARY KEY AUTOINCREMENT,
  username: text UNIQUE NOT NULL,           // lowercased on write
  email: text UNIQUE NOT NULL,              // lowercased on write
  passwordHash: text NOT NULL,
  createdAt: integer NOT NULL,              // Unix timestamp
  updatedAt: integer NOT NULL
}

// trip_members (built for v2 collaboration, single-member in v1)
{
  id: integer PRIMARY KEY AUTOINCREMENT,
  tripId: integer NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  userId: integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role: text NOT NULL DEFAULT 'owner',      // 'owner' | 'collaborator'
  joinedAt: integer NOT NULL,
  UNIQUE(tripId, userId)
}

// trips
{
  id: integer PRIMARY KEY AUTOINCREMENT,
  name: text NOT NULL,
  destination: text,                        // Used for weather geocoding
  description: text,
  coverImageUrl: text,
  startDate: text,                          // ISO date string 'YYYY-MM-DD'
  endDate: text,
  notes: text,
  shareToken: text UNIQUE,                  // null = not shared; set = public read-only via crypto.randomUUID()
  weatherData: text,                        // Cached WeatherSummary as JSON string, or null
  weatherFetchedAt: integer,                // Unix timestamp of last weather fetch, or null
  createdByUserId: integer NOT NULL REFERENCES users(id),
  createdAt: integer NOT NULL,
  updatedAt: integer NOT NULL
}

// packing_lists
{
  id: integer PRIMARY KEY AUTOINCREMENT,
  tripId: integer NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  name: text NOT NULL,
  sortOrder: integer NOT NULL DEFAULT 0,
  showSections: integer NOT NULL DEFAULT 1, // 1 = grouped, 0 = flat
  displayWeightUnit: text NOT NULL DEFAULT 'lb', // 'g' | 'lb' — user's preferred display unit for this list
  createdAt: integer NOT NULL,
  updatedAt: integer NOT NULL
}

// list_sections  (named sections within a list; 'Uncategorized' is virtual, not stored)
{
  id: integer PRIMARY KEY AUTOINCREMENT,
  listId: integer NOT NULL REFERENCES packing_lists(id) ON DELETE CASCADE,
  name: text NOT NULL,
  sortOrder: integer NOT NULL DEFAULT 0,
  createdAt: integer NOT NULL,
  updatedAt: integer NOT NULL
}

// items  (global catalog per user)
{
  id: integer PRIMARY KEY AUTOINCREMENT,
  userId: integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name: text NOT NULL,
  description: text,
  weight: real,                             // stored in original unit; null if not set
  weightUnit: text,                         // 'g' | 'lb' | null
  photoUrl: text,
  notes: text,
  category: text,                           // free-text tag, user-defined
  createdAt: integer NOT NULL,
  updatedAt: integer NOT NULL
}

// list_items  (join table: items ↔ packing_lists — instance-based, not unique-per-item)
{
  id: integer PRIMARY KEY AUTOINCREMENT,
  listId: integer NOT NULL REFERENCES packing_lists(id) ON DELETE CASCADE,
  itemId: integer NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  sectionId: integer REFERENCES list_sections(id) ON DELETE SET NULL, // null = Uncategorized
  isPacked: integer NOT NULL DEFAULT 0,     // 0 = false, 1 = true (SQLite boolean)
  sortOrder: integer NOT NULL DEFAULT 0,    // position within section
  quantity: integer NOT NULL DEFAULT 1,
  notes: text,                              // list-specific item notes
  createdAt: integer NOT NULL,
  updatedAt: integer NOT NULL
  // No UNIQUE(listId, itemId) — the same catalog item can appear multiple times in a list
  // (e.g., "shirt" in both "Packed" and "Wearing" sections, or two instances with different notes).
  // Each row is a distinct pack instance. Use quantity for "3 of the same thing in the same slot."
}

// api_keys
{
  id: integer PRIMARY KEY AUTOINCREMENT,
  userId: integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name: text NOT NULL,
  keyHash: text NOT NULL,                   // bcrypt hashed
  keyPrefix: text NOT NULL,                 // first 8 chars for identification
  createdAt: integer NOT NULL,
  lastUsedAt: integer
}

// password_reset_tokens
{
  id: integer PRIMARY KEY AUTOINCREMENT,
  userId: integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tokenHash: text NOT NULL,
  expiresAt: integer NOT NULL,
  usedAt: integer
}
```

### Key Relationships

- A **user** has many **trips** (via `trip_members`) and many **items** (catalog)
- A **trip** has many **packing_lists**; lists are ordered by `sortOrder`
- A **packing_list** has many **list_sections** (ordered) and many **list_items**
- A **list_item** belongs to a **list** and an **item**, optionally to a **section**
- **items** are global per user — the same item row can appear in many lists via `list_items`
- "Used in N trips" = `SELECT COUNT(DISTINCT trips.id) FROM list_items JOIN packing_lists ON ... JOIN trips ON ... WHERE list_items.itemId = ?`

### Authorization Model (v1)

All trip access control goes through `trip_members`. Every service function that accesses a trip (or its child lists/sections/items) must verify the user has a `trip_members` row with `role = 'owner'` for that trip. `createdByUserId` on `trips` is retained as an audit/metadata field but is **never** used for authorization checks — `trip_members` is the single source of truth.

**Invariants:**
- Every trip must have exactly one `trip_members` row with `role = 'owner'` in v1
- `createTrip` always creates the trip AND inserts a `trip_members` owner row in the same transaction
- `copyTrip` creates a new `trip_members` owner row for the copying user
- Lists, sections, and list_items inherit authorization from their parent trip — if the user owns the trip via `trip_members`, they can CRUD all children. No per-list ownership needed in v1.

### Weather Caching

Weather is cached on the trip record via `weatherData` (JSON string) and `weatherFetchedAt` (Unix timestamp). On `getTrip`:
1. If `destination` is null or both `startDate` and `endDate` are null → skip weather, return `weather: null`
2. If `weatherData` is not null AND `weatherFetchedAt` is within 6 hours → return cached `weatherData` parsed as `WeatherSummary`
3. Otherwise → call Open-Meteo (geocode + forecast or climate), store result as JSON in `weatherData`, set `weatherFetchedAt` to now, return the fresh result

Cache invalidation: when `updateTrip` changes `destination`, `startDate`, or `endDate`, null out `weatherData` and `weatherFetchedAt` to force a fresh fetch on next load. No separate comparison logic needed — invalidation on write is sufficient.

**Climate API note:** The Open-Meteo historical climate API returns monthly averages (average high, average low, average precipitation), not daily conditions or WMO weather codes. When `isForecast` is false, derive `conditionLabel` from the climate data itself — e.g., "Avg. high 28°C, low 18°C, moderate rainfall" — rather than trying to map weather condition codes.

---

## Type Definitions

```typescript
// packages/shared/src/types/user.ts
export interface User {
  id: number;
  username: string;
  email: string;
  createdAt: number;
}

// packages/shared/src/types/trip.ts
export interface Trip {
  id: number;
  name: string;
  destination: string | null;
  description: string | null;
  coverImageUrl: string | null;
  startDate: string | null;        // 'YYYY-MM-DD'
  endDate: string | null;
  notes: string | null;
  shareToken: string | null;
  createdByUserId: number;
  createdAt: number;
  updatedAt: number;
  weather?: WeatherSummary | null; // Attached by server on trip fetch
}

export interface CreateTripInput {
  name: string;
  destination?: string;
  description?: string;
  coverImageUrl?: string;
  startDate?: string;
  endDate?: string;
  notes?: string;
}

// packages/shared/src/types/list.ts
export interface PackingList {
  id: number;
  tripId: number;
  name: string;
  sortOrder: number;
  showSections: boolean;
  displayWeightUnit: WeightUnit;   // Persisted user preference for this list
  createdAt: number;
  updatedAt: number;
  totalWeight?: number | null;     // Computed on fetch — sum of all item weights, converted to displayWeightUnit
  packedCount?: number;            // Computed on fetch
  totalCount?: number;             // Computed on fetch
}

// packages/shared/src/types/section.ts
export interface ListSection {
  id: number;
  listId: number;
  name: string;
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
}

// packages/shared/src/types/item.ts
export type WeightUnit = 'g' | 'lb';

export interface Item {
  id: number;
  userId: number;
  name: string;
  description: string | null;
  weight: number | null;
  weightUnit: WeightUnit | null;
  photoUrl: string | null;
  notes: string | null;
  category: string | null;
  createdAt: number;
  updatedAt: number;
  tripCount?: number;              // Derived: "used in N trips"
}

export interface CreateItemInput {
  name: string;
  description?: string;
  weight?: number;
  weightUnit?: WeightUnit;
  photoUrl?: string;
  notes?: string;
  category?: string;
}

// packages/shared/src/types/listItem.ts
export interface ListItem {
  id: number;
  listId: number;
  itemId: number;
  sectionId: number | null;        // null = Uncategorized
  isPacked: boolean;
  sortOrder: number;
  quantity: number;
  notes: string | null;
  createdAt: number;
  updatedAt: number;
  item: Item;                      // Always joined on fetch
}

// packages/shared/src/types/weather.ts
export interface WeatherSummary {
  destination: string;
  lat: number;
  lng: number;
  isForecast: boolean;             // true = actual forecast, false = historical averages
  tempMinC: number;
  tempMaxC: number;
  precipitationMm: number;
  conditionLabel: string;          // e.g. "Partly cloudy, some rain expected"
  fetchedAt: number;               // Unix timestamp for cache freshness
}

// packages/shared/src/types/api.ts
export interface ApiResponse<T> {
  data: T;
}
export interface ApiError {
  error: string;
  details?: unknown;
}

// packages/shared/src/utils/weight.ts
// WeightUnit is defined once in types/item.ts and re-exported here — do NOT redefine it
export { WeightUnit } from '../types/item';
export function convertWeight(value: number, from: WeightUnit, to: WeightUnit): number;
export function formatWeight(value: number, unit: WeightUnit): string; // e.g. "340 g" or "1.2 lb"
```

---

## API Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | No | Create account |
| POST | `/api/auth/login` | No | Login, set cookie |
| POST | `/api/auth/logout` | No | Clear cookie |
| GET | `/api/auth/me` | Yes | Current user |
| POST | `/api/auth/forgot-password` | No | Send reset email |
| POST | `/api/auth/reset-password` | No | Reset with token |
| GET | `/api/trips` | Yes | List user's trips |
| POST | `/api/trips` | Yes | Create trip |
| GET | `/api/trips/:id` | Yes | Get trip (+ weather) |
| PUT | `/api/trips/:id` | Yes | Update trip |
| DELETE | `/api/trips/:id` | Yes | Delete trip + cascade |
| POST | `/api/trips/:id/copy` | Yes | Deep copy trip |
| POST | `/api/trips/:id/share` | Yes | Generate share token |
| DELETE | `/api/trips/:id/share` | Yes | Revoke share token |
| GET | `/api/share/:token` | No | Public read-only trip view |
| GET | `/api/trips/:tripId/lists` | Yes | List packing lists |
| POST | `/api/trips/:tripId/lists` | Yes | Create list |
| GET | `/api/trips/:tripId/lists/:listId` | Yes | Get list + sections + items |
| PUT | `/api/trips/:tripId/lists/:listId` | Yes | Update list (name, showSections, displayWeightUnit) |
| DELETE | `/api/trips/:tripId/lists/:listId` | Yes | Delete list |
| PUT | `/api/trips/:tripId/lists/reorder` | Yes | Update sortOrder for all lists |
| GET | `/api/trips/:tripId/lists/:listId/sections` | Yes | List sections |
| POST | `/api/trips/:tripId/lists/:listId/sections` | Yes | Create section |
| PUT | `/api/trips/:tripId/lists/:listId/sections/:sectionId` | Yes | Rename section |
| DELETE | `/api/trips/:tripId/lists/:listId/sections/:sectionId` | Yes | Delete section |
| PUT | `/api/trips/:tripId/lists/:listId/sections/reorder` | Yes | Reorder sections |
| GET | `/api/trips/:tripId/lists/:listId/list-items` | Yes | Items in list (with section grouping) |
| POST | `/api/trips/:tripId/lists/:listId/list-items` | Yes | Add item to list |
| PUT | `/api/trips/:tripId/lists/:listId/list-items/:id` | Yes | Update (isPacked, sectionId, sortOrder, quantity, notes) |
| DELETE | `/api/trips/:tripId/lists/:listId/list-items/:id` | Yes | Remove from list |
| PUT | `/api/trips/:tripId/lists/:listId/list-items/reorder` | Yes | Reorder within/across sections |
| GET | `/api/items` | Yes | User's item catalog (search, filter, sort) |
| POST | `/api/items` | Yes | Create item |
| GET | `/api/items/:id` | Yes | Item detail + trip history |
| PUT | `/api/items/:id` | Yes | Update item |
| DELETE | `/api/items/:id` | Yes | Delete item (not from catalog, cascade list_items) |
| GET | `/api/items/search?q=` | Yes | Search catalog (for AddItemDropdown) |
| GET | `/api/keys` | Yes | List API keys |
| POST | `/api/keys` | Yes | Create API key |
| DELETE | `/api/keys/:id` | Yes | Delete API key |
| GET | `/api/export/trip/:tripId` | Yes | Export trip as JSON or CSV |
| GET | `/api/export/list/:listId` | Yes | Export list as JSON or CSV |
| GET | `/api/export/items` | Yes | Export item catalog as JSON or CSV |

---

## UI/UX Direction

**Design language:** Clean, functional, gear-oriented. Not overly playful. Dark mode first (Tailwind `dark:` prefix). Think of the aesthetic as "minimal travel app meets spreadsheet power user" — information dense but not cluttered.

**Primary target:** iPhone 14 / Firefox. Touch targets minimum 44px. No hover-only interactions for core features. Drag handles visible at all times on mobile (not hidden until hover).

**Layout:**
- App shell: top nav on desktop, bottom nav on mobile (Trips, Items, Settings)
- Trip detail: list cards in a 2-col grid on tablet+, stacked on mobile
- List detail: full-width column, sections stacked vertically
- List item row: `[drag handle] [checkbox] [photo thumbnail] [name] [qty −/+] [weight] [actions]`
- Section header: `[drag handle] [section name] [item count] [add item +] [⋮ menu]`

**Drag and drop:**
- Drag handles (`⋮⋮` icon) always visible, left-aligned
- During drag: 4px border highlight on valid drop targets, 60% opacity on dragged item
- Section drag moves the entire section + its items as a unit
- `DragOverlay` shows a ghost of the dragged item during cross-section moves
- Animate reorder with `@dnd-kit`'s built-in transition (200ms ease)

**DnD edge case rules:**
- Dropping into an empty section → item becomes first item in that section, `sortOrder = 0`
- Dropping below the last item in a section → item becomes last, `sortOrder = max + 1`
- Uncategorized is a valid drop target (rendered as a droppable section at the bottom of the list)
- **Drag is disabled while any display sort is active** (name, weight, packed). Drag handles are grayed out and non-interactive. User must click "Reset to manual order" before dragging. This prevents ambiguity about whether a drag overrides the sort.
- **Drag is disabled in flat view.** Flat view is a scanning/viewing mode. Drag handles are grayed out, same treatment as display sort. Switch to grouped view to reorder or move items between sections.
- Cross-section drag payload sends only the items in the source and destination sections (not the entire list) to keep the reorder request minimal

**Reorder API contract (`PUT .../list-items/reorder`):**
- Client sends `{ updates: { id: number, sectionId: number | null, sortOrder: number }[] }` containing the **complete ordered set of items for every affected section** — not just the moved row. For a within-section reorder, this is all items in that section. For a cross-section move, this is all items in both the source and destination sections.
- Server validates every `list_item.id` in the payload belongs to the target list — rejects the entire request with 400 if any don't
- Server validates that the payload includes **every** `list_item` in each affected section — rejects with 400 if any are missing (prevents partial updates that create ambiguous ordering)
- Server rewrites `sortOrder` to dense zero-based integers in the order provided by the payload, per section. This means the client's exact `sortOrder` values are treated as relative ordering, not absolute positions — the server normalizes to 0, 1, 2, ... to prevent gaps or duplicates

**AddItemDropdown:**
- Triggered by clicking "+ Add item" in a section header or the Uncategorized row
- Search input appears inline, results dropdown below
- Shows item name + category + weight in each result row
- "Create '[query]'" option appears at bottom when no exact match
- Keyboard navigable (arrow keys + enter)
- Closes on Esc or click outside

**Weight display:**
- List-level toggle: `g` / `lb` pill switcher, persisted to list record (`displayWeightUnit`)
- All items convert to selected unit for display
- **Weight totals use `item.weight × list_item.quantity`** — a list_item with quantity 3 and a 100 g item contributes 300 g
- **Null weight is always `—` regardless of quantity.** If `item.weight` is null, the row displays `—`, contributes 0 to section subtotals and list totals, and quantity does not change this.
- Section subtotals shown in section header when weights exist
- List total shown in list header
- Items with no weight show `—`

**Weather display on TripDetailPage:**
- Compact card below trip header
- Shows temp range, precipitation, condition label
- Labeled "Forecast" or "Historical avg." depending on `isForecast`
- Shows "Weather unavailable" gracefully if geocoding fails
- Does not show if no destination set

**Cover image:**
- Trip and landing page: full-width banner image via URL
- `onError` fallback: gradient placeholder with trip initial letter
- Item photos: small thumbnail in list item row and item detail

**Sharing:**
- Share button generates a token (`crypto.randomUUID()` — 128-bit, opaque, unguessable) and copies URL to clipboard
- Revoke sets `shareToken = null` on the trip; old link returns 404. Regenerate creates a new UUID (old link dies).
- Shared view shows: trip name, dates, destination, weather, all lists/sections/items (name, category, weight, quantity, packed status). **Shared view does NOT expose:** trip notes, item notes, list-specific notes, or internal database IDs. Use a stripped-down response shape for the share endpoint.
- "View only" banner at top of shared view
- No auth required to view
- No token expiration in v1, no access logging in v1

**Color palette (Tailwind):**
- Background: `gray-950` (dark) / `gray-50` (light)
- Surface: `gray-900` / `white`
- Border: `gray-800` / `gray-200`
- Primary action: `emerald-500` (echoes "pack light, go green")
- Packed items: `gray-500` + strikethrough text
- Danger: `red-500`

---

## MCP Server Tools

The MCP server runs as a separate package. In v1, it mounts as HTTP transport at `/mcp` on the Express server (same pattern as MediaShelf). Tools:

| Tool | Description |
|---|---|
| `list_trips` | List all trips for authenticated user |
| `get_trip` | Get trip detail including lists and weather |
| `create_trip` | Create a new trip |
| `copy_trip` | Deep copy an existing trip by ID |
| `list_packing_lists` | List all lists for a trip |
| `get_list` | Get list with sections and items |
| `create_list` | Create a new packing list |
| `search_items` | Search global item catalog |
| `add_item` | Create item in global catalog |
| `update_item` | Update an item |
| `add_to_list` | Add catalog item to a list (with optional sectionId) |
| `toggle_packed` | Mark item as packed/unpacked |

---

## Export Format

### CSV (list-level)
```
List Name,Section,Item Name,Category,Weight,Weight Unit,Quantity,Packed,Notes
My Pack,Clothing,Arc'teryx jacket,Clothing,340,g,1,false,
My Pack,Electronics,MacBook Air M1,,3.0,lb,1,false,
My Pack,Uncategorized,Toothbrush,,20,g,1,false,
```

### CSV (trip-level)
Same columns, prepended with `Trip Name` and `List Name`.

### JSON
Full nested structure: trip → lists → sections → list_items (with joined item data).

---

## Testing Strategy

**Philosophy:** Test business logic heavily, test UI behavior moderately, don't test implementation details.

**Test database:** In-memory SQLite (`':memory:'`) via `testDb.ts` helper. Each test file gets a fresh schema. Never touch the dev database.

**Coverage targets:**
- All service functions (trips, lists, sections, items, listItems, weather, export): full coverage
- All API endpoints: happy path + 400/401/404 error paths
- Weight conversion utility: all unit combinations including edge cases (0, very large, decimal precision)
- AddItemDropdown: search behavior, create-new flow, keyboard navigation
- Drag-and-drop: sortOrder update logic (unit test the service, not the DOM drag)

**Test framework setup (`vitest.config.ts`):**
```typescript
import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    environment: 'node',           // server package
    // environment: 'jsdom',       // client package
    globals: true,
    setupFiles: ['./src/__tests__/helpers/testDb.ts'],
  },
});
```

---

## Build Phases

---

### Phase 1: Foundation
**Goal:** Monorepo scaffold, shared types, database schema (all tables), auth system, landing page skeleton.

**Build:**
1. Initialize root `package.json` with npm workspaces: `["packages/*"]`
2. Create `packages/shared` — TypeScript package with all types from the Type Definitions section and `weight.ts` utility (`convertWeight`, `formatWeight`). Export everything from `src/index.ts`. Write unit tests for `convertWeight` covering all combinations: g→g, lb→lb, g→lb, lb→g, edge cases (0, 0.1, very large).
3. Create `packages/server` — Express app with:
   - `src/db/index.ts`: SQLite connection with `PRAGMA foreign_keys = ON` and `PRAGMA journal_mode = WAL`
   - `src/db/schema.ts`: Drizzle schema for ALL tables (users, trips, trip_members, packing_lists, list_sections, items, list_items, api_keys, password_reset_tokens)
   - Run `drizzle-kit generate` to create initial migration
   - `src/middleware/auth.ts`: JWT cookie verification middleware
   - `src/middleware/errorHandler.ts`: Global error handler (no stack traces in production)
   - **Security headers via `helmet`** — install and apply as top-level Express middleware
   - **Rate limiting on auth routes** — apply `express-rate-limit` to `/api/auth/login`, `/api/auth/register`, `/api/auth/forgot-password`, `/api/auth/reset-password` (e.g., 10 requests per 15 minutes per IP)
   - **Env schema validation** — validate required env vars (`JWT_SECRET`, `RESEND_API_KEY`, `DATABASE_URL`, etc.) on server startup using Zod. Fail fast with a clear error if any are missing.
   - Auth routes + service: register, login, logout, me, forgot-password, reset-password
   - Resend email integration for password reset
4. Create `packages/client` — Vite + React + Tailwind scaffold:
   - `src/router.tsx`: all routes from routing plan (page components can be stubs)
   - `src/components/layout/AppShell.tsx`: nav shell with Outlet
   - `LandingPage.tsx`: real landing page (not a stub) — hero, feature list, CTA
   - `LoginPage.tsx`, `RegisterPage.tsx`, `ForgotPasswordPage.tsx`, `ResetPasswordPage.tsx`: functional auth forms
   - `src/hooks/useAuth.ts`: current user state, login/logout helpers
   - Dark mode toggle wired to Tailwind `dark` class on `<html>`
5. Create `packages/mcp-server` — skeleton only (package.json, tsconfig, empty tools directory)
6. Root `Dockerfile` and `fly.toml` (same pattern as MediaShelf)

**Tests:**
```
packages/shared/src/__tests__/weight.test.ts
├── convertWeight(100, 'g', 'g') === 100
├── convertWeight(1, 'lb', 'lb') === 1
├── convertWeight(453.592, 'g', 'lb') ≈ 1 (within 0.001)
├── convertWeight(1, 'lb', 'g') ≈ 453.592 (within 0.001)
├── convertWeight(0, 'g', 'lb') === 0
└── formatWeight(340, 'g') === '340 g'

packages/server/src/__tests__/auth.test.ts
├── POST /api/auth/register — creates user, returns 201
├── POST /api/auth/register — duplicate email returns 409
├── POST /api/auth/register — duplicate username returns 409
├── POST /api/auth/login — valid credentials set cookie, return user
├── POST /api/auth/login — wrong password returns 401
├── GET /api/auth/me — valid cookie returns user
├── GET /api/auth/me — no cookie returns 401
└── POST /api/auth/logout — clears cookie
```

**Definition of Done:**
- [ ] `npx vitest run` — all tests pass
- [ ] `npx tsc --noEmit` — zero errors in all packages
- [ ] `npm run dev` starts both server (port 3001) and client (port 5173)
- [ ] Can register, login, see landing page, toggle dark mode
- [ ] `.env` not committed; `.env.example` committed with placeholder values
- [ ] `helmet` security headers applied to all responses
- [ ] Rate limiting active on auth routes (login, register, forgot-password, reset-password)
- [ ] Server fails fast on startup if required env vars are missing

**⏸️ CHECKPOINT:** Stop and show Kyle. Summary: auth working, all DB tables created, landing page live, dark mode toggling. Show `npx tsc --noEmit` output. Then suggest a specific git commit message for Kyle to approve before committing.

---

### Phase 2: Trips
**Goal:** Full trips CRUD, cover image, weather integration, copy trip, share token generation.

**Build:**
1. `packages/server/src/services/weather.ts`:
   - `geocodeDestination(destination: string): Promise<{ lat: number; lng: number } | null>` — calls Open-Meteo geocoding API `https://geocoding-api.open-meteo.com/v1/search?name={destination}&count=1`
   - `fetchWeather(lat, lng, startDate, endDate): Promise<WeatherSummary>` — if startDate is within 16 days from today, call forecast API; otherwise call historical climate API (`https://climate-api.open-meteo.com/v1/climate`). Map response to `WeatherSummary` shape. For historical data, derive `conditionLabel` from averages (e.g., "Avg. high 28°C, low 18°C, moderate rainfall") — do not attempt to map WMO weather codes.
   - Handle empty geocoding results gracefully (return null)
   - Weather caching: `getTrip` checks `weatherFetchedAt` on the trip record. If cached data exists and is <6 hours old, return cached. Otherwise fetch fresh, store JSON in `weatherData`, update `weatherFetchedAt`. Cache invalidation happens on write: when `updateTrip` changes destination or dates, null out `weatherData` and `weatherFetchedAt`.
2. `packages/server/src/services/trips.ts`:
   - `getTrips(userId)`, `createTrip(userId, input)`, `getTrip(userId, tripId)` (attaches weather), `updateTrip`, `deleteTrip`
   - `copyTrip(userId, tripId)`: deep copy — new trip row (name appended with " (copy)"), new packing_list rows, new list_section rows, new list_item rows. Item catalog rows are NOT duplicated — list_items reference same itemId values.
   - `generateShareToken(tripId)`: generate `crypto.randomUUID()` token, store on trip
   - `revokeShareToken(tripId)`: set shareToken to null (old links return 404; regenerate creates a new UUID)
3. Wire all trip routes in `packages/server/src/routes/trips.ts`
4. `packages/client/src/pages/TripsPage.tsx`: grid of TripCards, create trip button/modal
5. `packages/client/src/pages/TripDetailPage.tsx`: trip header (cover image, dates, destination), weather card, list of PackingList cards
6. `packages/client/src/components/trips/TripWeather.tsx`: weather summary card with forecast vs historical label
7. `packages/client/src/components/trips/TripCopyButton.tsx`: copies trip, navigates to new trip
8. `packages/client/src/components/trips/ShareTripButton.tsx`: generates token, copies URL to clipboard, shows revoke option
9. `packages/client/src/pages/ShareTripPage.tsx`: public read-only view (no auth), fetches via `/api/share/:token`

**Tests:**
```
packages/server/src/__tests__/weather.test.ts
├── geocodeDestination('Tokyo') returns lat/lng
├── geocodeDestination('xyzzy_invalid') returns null
├── fetchWeather within 16 days returns isForecast: true
├── fetchWeather beyond 16 days returns isForecast: false
└── fetchWeather handles API error gracefully

packages/server/src/__tests__/trips.test.ts
├── createTrip creates trip with trip_members row (owner)
├── getTrips returns only trips belonging to user (via trip_members)
├── getTrip attaches weather when destination + dates set
├── getTrip returns cached weather when weatherFetchedAt is within 6 hours
├── getTrip fetches fresh weather when cache is older than 6 hours
├── updateTrip nulls weatherData/weatherFetchedAt when destination changes
├── updateTrip nulls weatherData/weatherFetchedAt when dates change
├── getTrip returns null for other user's trip (no trip_members row)
├── updateTrip updates fields, bumps updatedAt
├── deleteTrip cascades to packing_lists and list_items
├── copyTrip creates new trip with same lists/sections/items
├── copyTrip creates trip_members owner row for copying user
├── copyTrip does NOT duplicate items catalog rows
├── copyTrip appends " (copy)" to trip name
├── copyTrip does NOT copy weatherData (fresh trip should fetch its own)
├── generateShareToken sets crypto.randomUUID() token on trip
├── generateShareToken bumps updatedAt
├── revokeShareToken sets shareToken to null
├── revokeShareToken bumps updatedAt
├── GET /api/share/:token returns trip without auth
├── GET /api/share/:token does NOT include notes or internal IDs
└── GET /api/share/:token returns 404 for revoked token
```

**Definition of Done:**
- [ ] Can create, edit, delete trips
- [ ] Cover image URL displays with gradient fallback
- [ ] Weather card shows on trip with destination + dates
- [ ] Weather labeled "Forecast" vs "Historical avg."
- [ ] "Weather unavailable" shown gracefully for bad destination
- [ ] Copy trip creates new trip with all lists intact
- [ ] Share link generates, opens in incognito without login
- [ ] Shared view does NOT show trip notes, item notes, or internal IDs
- [ ] Revoking share token makes old link return 404
- [ ] Weather is cached — reload trip detail without hitting Open-Meteo again (verify in server logs)

**⏸️ CHECKPOINT:** Stop and show Kyle. Demo weather for a real destination (try "Tokyo" and a date >16 days out vs. <16 days out). Then suggest a specific git commit message for Kyle to approve before committing.

---

### Phase 3: Item Catalog
**Goal:** Global item catalog — CRUD, search, weight display, photo URL, trip history.

**Build:**
1. `packages/server/src/services/items.ts`:
   - `getItems(userId, { search?, category?, sortBy? })`: search by name/category, sort by name or weight
   - `createItem(userId, input)`, `getItem(userId, itemId)` (with tripCount), `updateItem`, `deleteItem`
   - `searchItems(userId, query)`: fast search for AddItemDropdown (returns lightweight results: id, name, category, weight, weightUnit)
2. Wire item routes
3. `packages/client/src/pages/ItemsPage.tsx`: item catalog grid/list, search bar, category filter, sort controls, "Add item" button
4. `packages/client/src/pages/ItemDetailPage.tsx`: full item detail, photo, "Used in N trips" with trip list
5. `packages/client/src/components/items/ItemForm.tsx`: name (req), description, weight + unit selector (g/lb), photo URL, notes, category (autocomplete from user's existing categories)
6. `packages/client/src/components/ui/CoverImage.tsx` and `WeightBadge.tsx` reused here
7. `packages/client/src/components/items/ItemTripHistory.tsx`: "Used in 4 trips: Japan 2024, ..."

**Tests:**
```
packages/server/src/__tests__/items.test.ts
├── createItem creates item for user
├── getItems returns only user's items
├── getItems search filters by name substring
├── getItems search filters by category
├── getItem returns tripCount via JOIN
├── updateItem updates fields, bumps updatedAt
├── deleteItem removes item and cascades list_items
├── searchItems returns lightweight results matching query
└── searchItems does not return other users' items
```

**Definition of Done:**
- [ ] Can create, edit, delete items from catalog
- [ ] Photo URL shows image; broken URL shows placeholder
- [ ] Weight displays with correct unit
- [ ] Category autocomplete suggests from existing categories
- [ ] Item detail shows "Used in N trips" with trip names
- [ ] Search filters catalog in real time

**⏸️ CHECKPOINT:** Stop and show Kyle. Add 5–10 real items from your gear to test. Then suggest a specific git commit message for Kyle to approve before committing.

---

### Phase 4: Lists & Sections
**Goal:** Packing lists within trips, sections within lists, drag-and-drop reorder for both.

**Build:**
1. `packages/server/src/services/lists.ts`: CRUD for packing lists, `reorderLists(tripId, orderedIds)`
2. `packages/server/src/services/sections.ts`: CRUD for sections, `reorderSections(listId, orderedIds)`
3. Wire list and section routes
4. Install `@dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities`
5. `packages/client/src/components/lists/ListCard.tsx`: list name, item count, total weight, drag handle
6. `TripDetailPage.tsx`: sortable list of ListCards using `@dnd-kit`. On drag end, call reorder endpoint.
7. `packages/client/src/pages/ListDetailPage.tsx`: list header (name, weight total, sort controls, section toggle), sortable sections
8. `packages/client/src/components/sections/SortableSection.tsx`: dnd-kit sortable wrapper for a section
9. `packages/client/src/components/sections/SectionHeader.tsx`: drag handle, name (inline rename), item count, "+ Add item" button, ⋮ menu (rename, delete)
10. `SectionToggle.tsx`: g/lb unit picker (persists `displayWeightUnit`) + show/hide sections toggle (persists `showSections`), both via `PUT /api/.../lists/:id`
11. Uncategorized bucket: renders at bottom when `showSections = true`; when `showSections = false`, all items render in one flat list ordered by section sortOrder then item sortOrder (section membership preserved in data, just visually hidden). **Drag handles are disabled in flat view** — same grayed-out treatment as when a display sort is active.

**Tests:**
```
packages/server/src/__tests__/lists.test.ts
├── createList creates list under trip owned by user
├── createList blocked for trip user doesn't own
├── reorderLists updates sortOrder for all lists
├── updateList (name, showSections, displayWeightUnit) bumps updatedAt
├── deleteList cascades to sections and list_items

packages/server/src/__tests__/sections.test.ts
├── createSection creates under list user owns
├── reorderSections updates sortOrder
├── reorderSections bumps updatedAt on affected sections
├── deleteSection sets sectionId = null on its list_items (ON DELETE SET NULL)
```

**Definition of Done:**
- [ ] Can create, rename, delete lists within a trip
- [ ] Lists drag-and-drop reorder, order persists on refresh
- [ ] Can create, rename, delete sections within a list
- [ ] Sections drag-and-drop reorder (with items), persists on refresh
- [ ] Show/hide sections toggle switches between grouped and flat view, persists
- [ ] g/lb unit toggle shows, persists per list

**⏸️ CHECKPOINT:** Stop and show Kyle. Create a trip with 2 lists, add 3 sections to one list, reorder them, toggle sections off and on. Then suggest a specific git commit message for Kyle to approve before committing.

---

### Phase 5a: List Items — Backend, Add Item, Packed Checkbox
**Goal:** Server-side list item logic fully working, AddItemDropdown functional, packed checkbox working. No drag-and-drop yet — items can be added and checked but not reordered.

**Build:**
1. `packages/server/src/services/listItems.ts`:
   - `addToList(listId, itemId, sectionId | null)`: inserts a new `list_items` row every time (never auto-increments quantity on an existing row), sortOrder = max + 1 within section
   - `removeFromList(listItemId)`, `togglePacked(listItemId)`, `updateListItem(listItemId, patch)` — patch includes `quantity`, `notes`, `sectionId`
   - `reorderListItems(listId, updates: { id, sectionId, sortOrder }[])`: batch update for drag across sections (service ready, wired to endpoint, UI drag comes in 5b)
2. Wire all listItem routes
3. `packages/client/src/components/listItems/AddItemDropdown.tsx`:
   - Inline search input, calls `/api/items/search?q=`
   - Results show name + category + weight
   - "Create '[query]'" at bottom
   - Context-aware: knows current sectionId (or null for Uncategorized)
   - Keyboard nav: arrow keys + enter, Esc closes
4. `packages/client/src/components/listItems/ListItemRow.tsx`:
   - Packed checkbox (strikethrough when checked), item photo thumbnail, name, weight (converted to list unit, multiplied by quantity for display), quantity stepper (−/+ buttons, min 1), ⋮ menu (remove from list)
   - Quantity stepper calls `updateListItem` with new quantity value
   - Drag handle placeholder rendered but not yet wired (leave as visual element)
5. `ListDetailPage.tsx`: render sections with their items as flat (non-draggable) list. Each section header shows "+ Add item" button that opens AddItemDropdown. Uncategorized bucket at bottom.
6. `useWeightDisplay.ts`: hook for unit conversion + formatting. Per-item display weight = `item.weight × listItem.quantity`, converted to list's `displayWeightUnit`.
7. `ListWeightSummary.tsx`: total list weight in display unit (sum of `weight × quantity` for all items). Section subtotals in `SectionHeader.tsx` (same formula, scoped to section).

**Tests:**
```
packages/server/src/__tests__/listItems.test.ts
├── addToList adds item to correct section
├── addToList allows same item multiple times in same list (different sections or notes)
├── addToList sets sortOrder to max+1 within section
├── updateListItem updates quantity
├── updateListItem bumps updatedAt
├── removeFromList removes row
├── togglePacked flips isPacked
├── togglePacked bumps updatedAt
├── reorderListItems updates sectionId and sortOrder correctly
├── reorderListItems normalizes sortOrder to dense zero-based integers per section
├── reorderListItems bumps updatedAt on affected items
├── reorderListItems rejects update for list_item not in user's list
├── reorderListItems rejects request if any list_item.id does not belong to target list
├── reorderListItems rejects request if payload is missing items from an affected section
└── null weight + quantity > 1 contributes 0 to totals and displays '—'

packages/client/src/__tests__/AddItemDropdown.test.tsx
├── renders search input when opened
├── shows results matching query
├── shows "Create 'xyz'" when no exact match
├── clicking result calls addToList with correct sectionId
├── creating new item calls createItem then addToList
├── Esc key closes dropdown
└── arrow keys navigate results

packages/client/src/__tests__/useWeightDisplay.test.ts
├── converts g to lb correctly for display
├── converts lb to g correctly for display
├── returns '—' for items with no weight
├── multiplies weight by quantity (100g × 3 = 300g)
├── section subtotal sums weight × quantity for all items in section
├── list total sums weight × quantity for all items in list
├── null weight + quantity > 1 returns '—' (not '0 g' or NaN)
└── formats output string correctly ('340 g', '1.2 lb')
```

**Definition of Done:**
- [ ] Click "+ Add item" in a section → dropdown opens, search works, item added to that section
- [ ] Click "+ Add item" in Uncategorized → item lands in Uncategorized
- [ ] Adding same catalog item again creates a new list_items row (not auto-increment quantity)
- [ ] Create new item from dropdown → item appears in catalog AND in list
- [ ] Packed checkbox checks item, strikethrough applied
- [ ] Quantity stepper works (−/+ buttons, min 1, persists on refresh)
- [ ] Remove item from list via ⋮ menu works
- [ ] List total weight and section subtotals use `weight × quantity` and show correctly in display unit
- [ ] Items with no weight show `—`

**⏸️ CHECKPOINT:** Stop and show Kyle. Add 10+ items across 3 sections, check a few as packed, verify weight totals. Then suggest a specific git commit message for Kyle to approve before committing.

---

### Phase 5b: List Items — Drag-and-Drop and Sorting
**Goal:** Drag-and-drop reorder within and across sections, sort controls, reset to manual order.

**Build:**
1. `packages/client/src/components/listItems/SortableListItem.tsx`: wrap `ListItemRow` with `@dnd-kit/sortable`'s `useSortable`. Wire drag handle. Item ID cast to string for dnd-kit.
2. `DragOverlayItem.tsx`: ghost clone rendered in `DragOverlay` during cross-section drag so item stays visible mid-drag.
3. Wire `DndContext` in `ListDetailPage.tsx`:
   - `onDragStart`: set `activeId` state to show `DragOverlay`
   - `onDragOver`: track which section the dragged item is hovering over (for cross-section highlight)
   - `onDragEnd`: determine source section + destination section, call `reorderListItems` endpoint with updated `sectionId` and `sortOrder` values for affected items. Clear `activeId`.
   - `DragOverlay` renders `DragOverlayItem` when `activeId` is set.
4. Each `SortableSection` wraps its items in its own `SortableContext` with its item IDs. Sections themselves remain in their own `SortableContext` at the list level (already working from Phase 4).
5. `SortControls.tsx`: sort by name A–Z, name Z–A, weight ↑, weight ↓, packed status. Sort applies to display order within each section independently — does NOT write `sortOrder` to DB. "Reset to manual order" restores the DB `sortOrder` sequence. Sort state is local component state, not persisted. **While any sort is active, drag handles are disabled** (grayed out, `pointer-events: none`, grab cursor removed). "Reset to manual order" re-enables drag handles.

**Tests:**
```
packages/client/src/__tests__/SortableListItem.test.tsx
├── renders ListItemRow with drag handle
├── drag handle has correct aria attributes for accessibility

packages/server/src/__tests__/listItems.test.ts (additional)
├── reorderListItems moves item to different section correctly
├── reorderListItems preserves other items' sortOrder in destination section
```

**Definition of Done:**
- [ ] Drag item within section — reorders, persists on refresh
- [ ] Drag item to different section — moves sections, subtotals update, persists on refresh
- [ ] Drag into empty section works (item becomes first)
- [ ] Drag to bottom of section works (item becomes last)
- [ ] Uncategorized is a valid drop target
- [ ] `DragOverlay` ghost visible during cross-section drag (item doesn't disappear)
- [ ] Sort by weight — items sort within sections, sections don't move
- [ ] Sort by name A–Z / Z–A works within sections
- [ ] Sort by packed status works
- [ ] **Drag handles are disabled (grayed out) while a display sort is active**
- [ ] **Drag handles are disabled (grayed out) in flat view**
- [ ] "Reset to manual order" restores original drag-and-drop sequence and re-enables drag handles
- [ ] Drag works on iPhone 14 touch (test in Firefox mobile)

**⏸️ CHECKPOINT:** Stop and show Kyle. Build a real packing list — drag items within and across sections, sort by weight, reset order. Test on iPhone. Then suggest a specific git commit message for Kyle to approve before committing.

---

### Phase 6: API Keys + MCP Server
**Goal:** API key management UI, full MCP server with all tools.

**Build:**
1. `packages/server/src/routes/apiKeys.ts` + service — same pattern as MediaShelf (list, create, delete; keys hashed with bcrypt; raw key shown once)
2. Add API key auth middleware (`src/middleware/apiKeyAuth.ts`) — accepts `?key=plk_xxx` on MCP routes
3. `packages/client/src/pages/SettingsPage.tsx`: API key management section (list keys, create, delete, copy-once UI)
4. `packages/mcp-server`: implement all tools from the MCP tools table:
   - Each tool calls the Express API via `apiClient.ts` using the user's API key
   - Tools use Zod schemas for input validation (same shapes as API inputs)
   - HTTP transport mounted at `/mcp` on Express server (same pattern as MediaShelf)
5. Test MCP connection in Claude Desktop and Claude.ai custom connector

**Tests:**
```
packages/server/src/__tests__/apiKeys.test.ts
├── createApiKey returns raw key once, stores hash
├── createApiKey enforces max 5 keys per user
├── deleteApiKey removes key
├── API key auth middleware accepts valid key
├── API key auth middleware rejects invalid key
└── API key auth middleware rejects deleted key
```

**Definition of Done:**
- [ ] Can create/delete API keys from Settings
- [ ] Raw key shown once with copy button, "won't be shown again" warning
- [ ] MCP server connects to Claude Desktop via stdio
- [ ] MCP server connects to Claude.ai via HTTP transport + query param key
- [ ] Can ask Claude "list my trips" and get real data back

**⏸️ CHECKPOINT:** Stop and show Kyle. Demonstrate asking Claude to add an item to a list via MCP. Then suggest a specific git commit message for Kyle to approve before committing.

---

### Phase 7: Export, Polish & Settings
**Goal:** CSV + JSON export, full settings page, responsive polish, landing page final pass.

**Build:**
1. `packages/server/src/services/export.ts`:
   - `exportListAsCsv(listId, userId)`: generates CSV string with columns: List Name, Section, Item Name, Category, Weight, Weight Unit, Quantity, Packed, Notes. Weight as stored (not converted). Empty string for null weight/unit.
   - `exportTripAsCsv(tripId, userId)`: same + Trip Name column prepended
   - `exportItemsAsCsv(userId)`: exports full item catalog with columns: Name, Description, Category, Weight, Weight Unit, Photo URL, Notes, Times Used. `Times Used` is the derived trip count from the JOIN query.
   - `exportListAsJson(listId, userId)`: full nested JSON
   - `exportTripAsJson(tripId, userId)`: full nested JSON
   - `exportItemsAsJson(userId)`: full item catalog as JSON array with `tripCount` field
2. Wire export routes (`/api/export/trip/:tripId?format=csv|json`, `/api/export/list/:listId?format=csv|json`, `/api/export/items?format=csv|json`). **CSV responses must set `Content-Disposition: attachment; filename="..."` header** with a descriptive filename (e.g., `packlight-trip-japan-2025.csv`) so browsers trigger a download rather than rendering inline.
3. Export buttons in TripDetailPage, ListDetailPage, and ItemsPage UI (download triggers)
4. `SettingsPage.tsx` complete: dark/light mode, items per page, trips per page, API keys section, "Export all data" section (items export + per-trip export), account deletion (with confirmation modal)
5. Responsive audit: test all pages on iPhone 14 viewport (390×844). Fix any layout issues.
6. Landing page final pass: real copy, feature highlights, screenshots or mockups
7. Fly.io deployment — production deploy, test everything end-to-end on real URL

**Tests:**
```
packages/server/src/__tests__/export.test.ts
├── exportListAsCsv returns correct CSV headers
├── exportListAsCsv handles item with no weight (empty string, not "null")
├── exportListAsCsv includes all sections and uncategorized items
├── exportListAsCsv preserves duplicate item instances as separate rows (same itemId, different sections)
├── exportListAsCsv includes quantity column with correct values
├── exportTripAsCsv includes all lists
├── exportItemsAsCsv returns all user's items with correct headers
├── exportItemsAsCsv includes Times Used count per item (COUNT DISTINCT trips)
├── exportItemsAsCsv handles item with no weight (empty string)
├── exportItemsAsJson includes tripCount field
├── exportListAsJson returns nested structure
└── export endpoints return 403 for wrong user
```

**Definition of Done:**
- [ ] Export list as CSV — opens spreadsheet correctly in Excel/Numbers
- [ ] Export trip as CSV — all lists in one file
- [ ] Export items catalog as CSV — all items with Times Used column
- [ ] Export as JSON — valid parseable JSON for list, trip, and items
- [ ] Export buttons visible on ItemsPage, TripDetailPage, ListDetailPage
- [ ] Settings page fully functional
- [ ] Account deletion removes all user data (cascade confirmed)
- [ ] App looks great on iPhone 14 viewport
- [ ] Deployed to Fly.io, production URL working
- [ ] `npx vitest run` — all tests passing
- [ ] `npx tsc --noEmit` — zero errors

**⏸️ CHECKPOINT:** Stop and show Kyle. Export a real packing list to CSV and open it. Export your item catalog to CSV. Walk through the full app on iPhone. Final production URL working. Then suggest a specific git commit message for Kyle to approve before committing.

---

## Session Stats Target

| Metric | Estimate |
|---|---|
| Source files | ~130–145 |
| Test files | ~20–25 |
| Total tests | ~200–250 |
| Lines of code | ~11,000–13,000 |
| Packages | 4 (shared, server, client, mcp-server) |
| API endpoints | ~35 |
| MCP tools | 12 |
| Build phases | 8 (Phase 5 split into 5a + 5b) |
| New skills vs. MediaShelf | Drag-and-drop, live API (weather), many-to-many data model, deep copy pattern, cross-container DnD, unit conversion |

---

## What's Next After v1

- **v2:** Collaborator invite flow (email invite → join trip → own packing lists within shared trip)
- **v2:** Photo file uploads via Cloudflare R2
- **v2:** Packing percentage stats per list and trip
- **v3:** AI item suggestions based on weather forecast and trip type
- **v3:** Weight budget per trip with optimization suggestions
- **v3:** CSV import (bulk add items to catalog)
