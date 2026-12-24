import type { RouteObject } from 'react-router-dom'
import { lazyWithReload as lazy } from '@/lib/appUpdate'
import { RequireAuth } from '@/routes/guards/RequireAuth'
import { RequireRole } from '@/routes/guards/RequireRole'
import { AppShell } from '@/components/layout/AppShell'
import { PatientOnboardingGate } from '@/components/paciente/PatientOnboardingGate'
import { ActivePatientProvider } from '@/contexts/ActivePatientContext'

function pacienteAuth(element: React.ReactNode) {
  return (
    <RequireAuth>
      <RequireRole allowed={['paciente']}>{element}</RequireRole>
    </RequireAuth>
  )
}

function pacienteRoute(element: React.ReactNode) {
  return pacienteAuth(element)
}

function lazyPaciente(exportName: keyof typeof import('@/pages/paciente/modulePages')) {
  return lazy(() => import('@/pages/paciente/modulePages').then((m) => ({ default: m[exportName] })))
}

const PacienteChatPage = lazy(() =>
  import('@/pages/paciente/PacienteChatPage').then((m) => ({ default: m.PacienteChatPage })),
)
const PacienteAgendamentoPage = lazy(() =>
  import('@/pages/paciente/PacienteAgendamentoPage').then((m) => ({ default: m.PacienteAgendamentoPage })),
)
const PacienteHomePage = lazyPaciente('PacienteHomePage')
const PacienteTratamentoPage = lazyPaciente('PacienteTratamentoPage')
const PacienteOnboardingPage = lazy(() =>
  import('@/pages/paciente/PacienteOnboardingPage').then((m) => ({ default: m.PacienteOnboardingPage })),
)
const PacienteSolicitarPage = lazy(() =>
  import('@/pages/paciente/PacienteSolicitarPage').then((m) => ({ default: m.PacienteSolicitarPage })),
)
const PacienteCicloDetailPage = lazyPaciente('PacienteCicloDetailPage')
const PacientePagamentosPage = lazyPaciente('PacientePagamentosPage')
const PacientePagamentoDetailPage = lazyPaciente('PacientePagamentoDetailPage')
const PacientePropostaPage = lazyPaciente('PacientePropostaPage')
const PacienteDocumentosPage = lazyPaciente('PacienteDocumentosPage')
const PacienteAceitePage = lazyPaciente('PacienteAceitePage')
const PacienteNpsPage = lazyPaciente('PacienteNpsPage')
const PacienteContaPage = lazyPaciente('PacienteContaPage')
const PacienteAparenciaPage = lazyPaciente('PacienteAparenciaPage')
const PacientePerfilPage = lazyPaciente('PacientePerfilPage')
const PacienteNotificacoesPage = lazyPaciente('PacienteNotificacoesPage')
const PacienteTermosPage = lazyPaciente('PacienteTermosPage')
const PacienteTermoDetailPage = lazyPaciente('PacienteTermoDetailPage')
const PacienteAjudaPage = lazyPaciente('PacienteAjudaPage')
const LarsanaPillHubPage = lazy(() => import('@/pages/paciente/larsanapill/LarsanaPillHubPage').then((m) => ({ default: m.LarsanaPillHubPage })))

export const pacienteRoutes: RouteObject[] = [
  {
    path: '/paciente',
    element: pacienteAuth(
      <PatientOnboardingGate>
        <ActivePatientProvider>
          <AppShell variant="paciente" />
        </ActivePatientProvider>
      </PatientOnboardingGate>,
    ),
    children: [
      { index: true, element: pacienteRoute(<PacienteHomePage />) },
      { path: 'onboarding', element: pacienteRoute(<PacienteOnboardingPage />) },
      { path: 'solicitar', element: pacienteRoute(<PacienteSolicitarPage />) },
      { path: 'tratamento', element: pacienteRoute(<PacienteTratamentoPage />) },
      { path: 'tratamento/ciclo/:id', element: pacienteRoute(<PacienteCicloDetailPage />) },
      { path: 'pagamentos', element: pacienteRoute(<PacientePagamentosPage />) },
      { path: 'pagamentos/:id', element: pacienteRoute(<PacientePagamentoDetailPage />) },
      { path: 'proposta', element: pacienteRoute(<PacientePropostaPage />) },
      { path: 'agendamento', element: pacienteRoute(<PacienteAgendamentoPage />) },
      { path: 'chat', element: pacienteRoute(<PacienteChatPage />) },
      { path: 'documentos', element: pacienteRoute(<PacienteDocumentosPage />) },
      { path: 'aceite-inicial', element: pacienteRoute(<PacienteAceitePage />) },
      { path: 'nps/:cicloId', element: pacienteRoute(<PacienteNpsPage />) },
      { path: 'conta', element: pacienteRoute(<PacienteContaPage />) },
      { path: 'conta/aparencia', element: pacienteRoute(<PacienteAparenciaPage />) },
      { path: 'conta/perfil', element: pacienteRoute(<PacientePerfilPage />) },
      { path: 'termos', element: pacienteRoute(<PacienteTermosPage />) },
      { path: 'termos/:id', element: pacienteRoute(<PacienteTermoDetailPage />) },
      { path: 'ajuda', element: pacienteRoute(<PacienteAjudaPage />) },
      { path: 'larsanapill', element: pacienteRoute(<LarsanaPillHubPage />) },
      { path: 'larsanapill/*', element: pacienteRoute(<LarsanaPillHubPage />) },
      { path: 'notificacoes', element: pacienteRoute(<PacienteNotificacoesPage />) },
    ],
  },
]
