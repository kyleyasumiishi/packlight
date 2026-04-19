# PackLight

A full-stack packing list manager built for one-bag travelers. Track gear weights, organize items with drag-and-drop sections, get weather forecasts for destinations, and share trip lists with anyone.

https://packlight.fly.dev/

## Features

- **Trip management** -- create, edit, copy, and delete trips with cover images, dates, and destinations
- **Packing lists** -- organize items into named sections with drag-and-drop reordering
- **Weight tracking** -- track every gram with automatic unit conversion (g/lb) and weight targets with progress bars
- **Weather context** -- automatic forecasts or historical climate averages for trip destinations via Open-Meteo
- **Global item catalog** -- build a personal gear catalog, reuse items across trips, track usage history
- **Trip sharing** -- generate public read-only links for any trip (no account required to view)
- **Favorite trips** -- star frequently accessed trips for quick access
- **Collapsible sections** -- collapse/expand sections with state persisted in localStorage
- **Compact view** -- toggle between card and compact list views for trips and items
- **Temperature units** -- switch between Fahrenheit and Celsius for weather display
- **Destination autocomplete** -- search suggestions powered by Open-Meteo geocoding
- **Data export** -- export trips, lists, and item catalog as CSV or JSON
- **API key management** -- create keys to connect with Claude Desktop, Claude.ai, or other MCP clients
- **MCP server** -- 12 AI-callable tools for managing trips, lists, and items via Model Context Protocol
- **Dark mode** -- dark-first design with light mode toggle
- **Mobile-first** -- responsive design optimized for iPhone 14 / Firefox with bottom navigation

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, React Router 6, dnd-kit |
| Backend | Node.js, Express 4, TypeScript |
| Database | SQLite via better-sqlite3, Drizzle ORM |
| Auth | JWT (httpOnly cookies), bcrypt |
| Email | Resend |
| Weather | Open-Meteo API (free, no key required) |
| MCP | @modelcontextprotocol/sdk |
| Deployment | Docker, Fly.io |

## Project Structure

```
packlight/
  packages/
    shared/       # Shared TypeScript types and utilities
    server/       # Express API server
    client/       # React frontend (Vite)
    mcp-server/   # MCP server for AI assistant integration
```

## Getting Started

### Prerequisites

- Node.js 20+
- npm 9+

### Setup

```bash
# Clone the repo
git clone https://github.com/kyleyasumiishi/packlight.git
cd packlight

# Install dependencies
npm install

# Create environment file
cp .env.example .env
# Edit .env and set JWT_SECRET (required):
#   JWT_SECRET=$(openssl rand -hex 32)

# Run database migrations
npm run dev:server
# The server auto-migrates on startup
```

### Development

```bash
# Start both server and client
npm run dev

# Or start individually
npm run dev:server   # Express API on http://localhost:3001
npm run dev:client   # Vite dev server on http://localhost:5173
```

### Testing

```bash
# Run all tests
DATABASE_URL=':memory:' JWT_SECRET='test-secret' npx vitest run

# Run server tests only
DATABASE_URL=':memory:' JWT_SECRET='test-secret' npx vitest run packages/server

# Run client tests only
DATABASE_URL=':memory:' JWT_SECRET='test-secret' npx vitest run packages/client
```

### Type Checking

```bash
npm run typecheck
```

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `JWT_SECRET` | Yes | -- | Secret key for signing JWT tokens |
| `DATABASE_URL` | No | `./packlight.db` | Path to SQLite database file |
| `PORT` | No | `3001` | Server port |
| `NODE_ENV` | No | `development` | Environment (`development`, `production`, `test`) |
| `CLIENT_URL` | No | `http://localhost:5173` | Frontend URL (for CORS and email links) |
| `RESEND_API_KEY` | No | -- | Resend API key for sending emails |
| `RESEND_FROM_EMAIL` | No | `onboarding@resend.dev` | From address for emails |
| `API_URL` | No | `http://localhost:3001` | API URL for MCP server |
| `MCP_API_KEY` | No | -- | API key for MCP server authentication |

## API Overview

The server exposes a REST API at `/api` with endpoints for:

- **Auth** -- register, login, logout, password reset, account deletion
- **Trips** -- CRUD, copy, share, favorites
- **Packing Lists** -- CRUD, reorder
- **Sections** -- CRUD, reorder within lists
- **List Items** -- add/remove items, toggle packed, reorder within/across sections
- **Items** -- global catalog CRUD, search
- **API Keys** -- create, list, delete (max 5 per user)
- **Export** -- CSV and JSON for trips, lists, and item catalog
- **Share** -- public read-only trip view via token

## MCP Server

PackLight includes an MCP server that exposes 12 tools for AI assistants:

| Tool | Description |
|------|-------------|
| `list_trips` | List all trips |
| `get_trip` | Get trip detail with weather |
| `create_trip` | Create a new trip |
| `copy_trip` | Deep copy a trip |
| `list_packing_lists` | List all lists for a trip |
| `get_list` | Get list with sections and items |
| `create_list` | Create a packing list |
| `search_items` | Search the item catalog |
| `add_item` | Add item to catalog |
| `update_item` | Update an item |
| `add_to_list` | Add item to a list |
| `toggle_packed` | Toggle packed status |

Connect via Claude Desktop (stdio) or Claude.ai (HTTP transport at `/mcp`).

## Deployment

### Fly.io

```bash
# Install Fly CLI
brew install flyctl

# Login and launch
fly auth login
fly launch

# Create persistent volume for SQLite
fly volumes create packlight_data --size 1 --region YOUR_REGION

# Set production secrets
fly secrets set JWT_SECRET=$(openssl rand -hex 32)
fly secrets set RESEND_API_KEY=your-key
fly secrets set NODE_ENV=production
fly secrets set CLIENT_URL=https://your-app.fly.dev

# Deploy
fly deploy
```

## License

MIT
