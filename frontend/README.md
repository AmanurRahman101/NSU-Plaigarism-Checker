# NSU Plagiarism Checker — Frontend

React + TypeScript + Vite frontend for the NSU Plagiarism Checker.

Use the root README for full project setup on a new laptop, including backend installation, Ollama model setup, service startup order, and troubleshooting.

## Stack

- **React 19** with TypeScript 5.9
- **Vite 7** (dev server + build)
- **Tailwind CSS 4** via `@tailwindcss/vite`
- **react-pdf 10** + `pdfjs-dist` 5.4.296 for PDF rendering
- **pdf-lib** for downloadable annotated PDFs
- **Framer Motion 12** for animations
- **Axios** for API calls with JWT interceptor
- **react-router-dom 7** for routing

## Scripts

```bash
npm ci          # Install (reproducible, from lockfile)
npm run dev     # Start dev server on :5173
npm run build   # Type-check + production build
npm run lint    # ESLint
npm run preview # Preview production build
```

## Proxy

The Vite dev server proxies `/api` requests to the backend at `http://127.0.0.1:8000`.  
Override with the `VITE_API_PROXY_TARGET` env var if needed.

## Key directories

| Path | Purpose |
|---|---|
| `src/pages/` | Route-level page components (Check, History, Dashboard, etc.) |
| `src/components/report/` | PDF viewer, source pane, summary banner |
| `src/components/upload/` | File upload zone, dataset toggles |
| `src/components/ui/` | Shared UI primitives (modals, skeletons, error boundary) |
| `src/api/client.ts` | Axios instance with auth interceptor |
| `src/context/` | React context providers (Auth, Theme) |
| `src/types/index.ts` | Shared TypeScript interfaces |
| `src/utils/` | Helpers (PDF annotation, report normalization) |
| `src/lib/` | Shared animation variants |
