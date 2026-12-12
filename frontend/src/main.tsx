import { StrictMode, lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import './i18n';
import './index.css';
import { queryClient } from './lib/query-client';
import { router } from './routes/router';
import { ToastContainer } from './components/ui/Toast';

// Hardening (informe de vulnerabilidades F-09): las devtools NO viajan en el
// bundle productivo — importación diferida solo cuando DEV está activo.
const QueryDevtools = import.meta.env.DEV
  ? lazy(() =>
      import('@tanstack/react-query-devtools').then((m) => ({
        default: m.ReactQueryDevtools,
      })),
    )
  : null;

async function bootstrap() {
  // Activar MSW en dev por defecto (opt-out con VITE_ENABLE_MSW=false)
  if (import.meta.env.DEV && import.meta.env.VITE_ENABLE_MSW !== 'false') {
    const { startMockWorker } = await import('./mocks/browser');
    await startMockWorker();
  }

  function App() {
    return (
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
        <ToastContainer />
        {QueryDevtools && (
          <Suspense fallback={null}>
            <QueryDevtools initialIsOpen={false} />
          </Suspense>
        )}
      </QueryClientProvider>
    );
  }

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void bootstrap();
