import React from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClientProvider, QueryClient } from '@tanstack/react-query'

// Components
import { PrivateRoute } from '@/components/PrivateRoute'
import { Layout } from '@/components/Layout'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { usePageTitle } from '@/hooks/usePageTitle'

// Pages
import { LoginPage } from '@/pages/LoginPage'
import { DashboardPage } from '@/pages/DashboardPage'
import { MetricsPage } from '@/pages/MetricsPage'
import { PortalSettingsPage } from '@/pages/PortalSettingsPage'
import { ChangePasswordPage } from '@/pages/ChangePasswordPage'
import { ProfilePage } from '@/pages/ProfilePage'
import { CareerResourcePage } from '@/pages/CareerResourcePage'
import { FilesPage } from '@/pages/FilesPage'
import { ErrorReportsPage, ErrorReportDetailPage } from '@/pages/ErrorReportsPage'
import { TasksPage } from '@/pages/TasksPage'
import { AgentKeysPage } from '@/pages/AgentKeysPage'
import { AgentPdfTemplatesPage } from '@/pages/AgentPdfTemplatesPage'
import { AgentPdfTemplateStylesPage } from '@/pages/AgentPdfTemplateStylesPage'
import { MyWeekPage } from '@/pages/search/MyWeekPage'
import { VacanciesPage } from '@/pages/search/VacanciesPage'
import { NetworkingPage } from '@/pages/search/NetworkingPage'
import { HistoryPage } from '@/pages/search/HistoryPage'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      gcTime: 1000 * 60 * 10,
    },
  },
})

/** Lives inside <Router> (needs routing context) but outside <Routes>, so it
 * tracks every navigation - including /login and the catch-all redirect -
 * without duplicating a hook call into Layout and LoginPage separately. */
const PageTitleManager: React.FC = () => {
  usePageTitle()
  return null
}

export const App: React.FC = () => {
  return (
    <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <Router>
        <PageTitleManager />
        <Routes>
          {/* Login - No layout */}
          <Route path="/login" element={<LoginPage />} />

          {/* Protected routes - With layout */}
          <Route
            path="/dashboard"
            element={
              <PrivateRoute>
                <Layout>
                  <DashboardPage />
                </Layout>
              </PrivateRoute>
            }
          />

          <Route
            path="/metrics"
            element={
              <PrivateRoute>
                <Layout>
                  <MetricsPage />
                </Layout>
              </PrivateRoute>
            }
          />

          <Route
            path="/metrics/settings"
            element={
              <PrivateRoute>
                <Layout>
                  <PortalSettingsPage />
                </Layout>
              </PrivateRoute>
            }
          />

          {/* Métricas de Búsqueda se unió al Dashboard (sección «Más detalle») */}
          <Route path="/search-metrics" element={<Navigate to="/dashboard" replace />} />

          {/* Pantallas del plan de búsqueda */}
          {[
            { path: '/search/week', page: <MyWeekPage /> },
            { path: '/search/vacancies', page: <VacanciesPage /> },
            { path: '/search/networking/:contactId?', page: <NetworkingPage /> },
            { path: '/search/history', page: <HistoryPage /> },
          ].map(({ path, page }) => (
            <Route
              key={path}
              path={path}
              element={
                <PrivateRoute>
                  <Layout>{page}</Layout>
                </PrivateRoute>
              }
            />
          ))}

          <Route
            path="/files"
            element={
              <PrivateRoute>
                <Layout>
                  <FilesPage />
                </Layout>
              </PrivateRoute>
            }
          />

          <Route
            path="/tasks"
            element={
              <PrivateRoute>
                <Layout>
                  <TasksPage />
                </Layout>
              </PrivateRoute>
            }
          />

          <Route
            path="/profile"
            element={
              <PrivateRoute>
                <Layout>
                  <ProfilePage />
                </Layout>
              </PrivateRoute>
            }
          />

          <Route
            path="/change-password"
            element={
              <PrivateRoute>
                <Layout>
                  <ChangePasswordPage />
                </Layout>
              </PrivateRoute>
            }
          />

          {/* Career domain (v2) - generic route shared by all 30 resources,
              see src/config/careerResources.ts for the registry. */}
          <Route
            path="/career/:resourceKey/:recordSlug?"
            element={
              <PrivateRoute>
                <Layout>
                  <CareerResourcePage />
                </Layout>
              </PrivateRoute>
            }
          />

          {/* PDF templates and styles */}
          <Route
            path="/agent/pdf-templates/:recordSlug?"
            element={
              <PrivateRoute>
                <Layout>
                  <AgentPdfTemplatesPage />
                </Layout>
              </PrivateRoute>
            }
          />
          <Route
            path="/agent/pdf-template-styles/:recordSlug?"
            element={
              <PrivateRoute>
                <Layout>
                  <AgentPdfTemplateStylesPage />
                </Layout>
              </PrivateRoute>
            }
          />
          <Route
            path="/settings/agent-keys"
            element={
              <PrivateRoute>
                <Layout>
                  <AgentKeysPage />
                </Layout>
              </PrivateRoute>
            }
          />
          <Route
            path="/settings/error-reports"
            element={
              <PrivateRoute>
                <Layout>
                  <ErrorReportsPage />
                </Layout>
              </PrivateRoute>
            }
          />
          <Route
            path="/settings/error-reports/:reportId"
            element={
              <PrivateRoute>
                <Layout>
                  <ErrorReportDetailPage />
                </Layout>
              </PrivateRoute>
            }
          />
          <Route path="/agent/tasks" element={<Navigate to="/tasks" replace />} />

          {/* Fallback - redirect to dashboard */}
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </Router>
    </QueryClientProvider>
    </ErrorBoundary>
  )
}

export default App
