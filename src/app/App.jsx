import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { AuthProvider } from '../auth/AuthContext.jsx';
import { ToastProvider } from './Toast.jsx';
import { DialogProvider } from './Dialog.jsx';
import ProtectedRoute from '../auth/ProtectedRoute.jsx';
import { PERMISSIONS } from '../auth/permissions.js';
import LoginPage from '../features/auth/LoginPage.jsx';
import DashboardPage from '../features/dashboard/DashboardPage.jsx';
import InvitationPhotoSettingsPage from '../features/dashboard/InvitationPhotoSettingsPage.jsx';
import EventSettingsPage from '../features/dashboard/EventSettingsPage.jsx';
import StaffLayout from './StaffLayout.jsx';
import NotFoundPage from '../features/not-found/NotFoundPage.jsx';
import StaffManagementPage from '../features/staff/StaffManagementPage.jsx';
import InvitationManagementPage from '../features/invitations/InvitationManagementPage.jsx';
import InvitationDetailPage from '../features/invitations/InvitationDetailPage.jsx';
import ParticipantManagementPage from '../features/participants/ParticipantManagementPage.jsx';
import ParticipantDetailPage from '../features/participants/ParticipantDetailPage.jsx';
import PublicRsvpPage from '../features/public/PublicRsvpPage.jsx';
import ParticipantTicketPage from '../features/public/ParticipantTicketPage.jsx';
import ParticipantProfilePage from '../features/public/ParticipantProfilePage.jsx';
import PlayHubPage from '../features/play/PlayHubPage.jsx';
import { ScanToPlayPoster } from '../features/play/ScanToPlay.jsx';
import CheckinPage from '../features/checkin/CheckinPage.jsx';
import CheckinDashboardPage from '../features/checkin/CheckinDashboardPage.jsx';
import DeskCheckinPage from '../features/checkin/DeskCheckinPage.jsx';
import SeafoodHunterPage from '../features/games/seafood-hunter/SeafoodHunterPage.jsx';
import SeafoodHunterOperatorPage from '../features/games/seafood-hunter/SeafoodHunterOperatorPage.jsx';
const QuizAdminPage = lazy(() => import('../features/quiz/QuizAdminPage.jsx'));
const QuizOperatorPage = lazy(() => import('../features/quiz/QuizOperatorPage.jsx'));
const QuizStagePage = lazy(() => import('../features/quiz/QuizStagePage.jsx'));
const ParticipantQuizPage = lazy(() => import('../features/quiz/ParticipantQuizPage.jsx'));
const LeaderboardStagePage = lazy(() => import('../features/leaderboard/LeaderboardStagePage.jsx'));
const AdminLeaderboardPage = lazy(() => import('../features/leaderboard/AdminLeaderboardPage.jsx'));
const ParticipantLeaderboardPage = lazy(() => import('../features/leaderboard/ParticipantLeaderboardPage.jsx'));
const AdminDrawPage = lazy(() => import('../features/draws/AdminDrawPage.jsx'));
const DrawOperatorPage = lazy(() => import('../features/draws/DrawOperatorPage.jsx'));
const DrawStagePage = lazy(() => import('../features/draws/DrawStagePage.jsx'));
const StageExperiencePage = lazy(() => import('../features/stage/StageExperiencePage.jsx'));

function RouteLoading() { return <div className="grid min-h-screen place-items-center bg-[#171615] text-sm text-[#b7ad98]">Memuat modul…</div>; }

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
      <DialogProvider>
      <Routes>
        <Route element={<Navigate replace to="/dashboard" />} path="/" />
        <Route element={<PublicRsvpPage />} path="/invite/:token" />
        <Route element={<PublicRsvpPage />} path="/i/:token" />
        <Route element={<ParticipantTicketPage />} path="/ticket/:token" />
        <Route element={<ParticipantProfilePage />} path="/participant/:token" />
        <Route element={<Suspense fallback={<RouteLoading/>}><ParticipantLeaderboardPage /></Suspense>} path="/participant/:token/leaderboard" />
        <Route element={<PlayHubPage />} path="/play" />
        <Route element={<DeskCheckinPage />} path="/desk/:token" />
        <Route element={<ScanToPlayPoster />} path="/play/poster" />
        <Route element={<SeafoodHunterPage />} path="/games/seafood-hunter" />
        <Route element={<Suspense fallback={<RouteLoading/>}><ParticipantQuizPage /></Suspense>} path="/quiz/battle" />
        <Route element={<ProtectedRoute permission={PERMISSIONS.STAGE_OPERATE} />}><Route element={<Suspense fallback={<RouteLoading/>}><QuizStagePage /></Suspense>} path="/stage/quiz" /></Route>
        <Route element={<ProtectedRoute permission={PERMISSIONS.STAGE_OPERATE} />}><Route element={<Suspense fallback={<RouteLoading/>}><StageExperiencePage /></Suspense>} path="/stage" /></Route>
        <Route element={<ProtectedRoute permission={PERMISSIONS.STAGE_OPERATE} />}><Route element={<Suspense fallback={<RouteLoading/>}><LeaderboardStagePage /></Suspense>} path="/stage/leaderboard" /></Route>
        <Route element={<ProtectedRoute permission={PERMISSIONS.STAGE_OPERATE} />}><Route element={<Suspense fallback={<RouteLoading/>}><DrawStagePage /></Suspense>} path="/stage/lucky-draw" /></Route>
        <Route element={<LoginPage />} path="/login" />
        <Route element={<ProtectedRoute />}>
         <Route element={<StaffLayout />}>
          <Route element={<DashboardPage />} path="/dashboard" />
          <Route element={<ProtectedRoute permission={PERMISSIONS.GAMES_OPERATE} />}>
            <Route element={<SeafoodHunterOperatorPage />} path="/games/seafood-hunter/operator" />
            <Route element={<Suspense fallback={<RouteLoading/>}><QuizOperatorPage /></Suspense>} path="/quiz/operator" />
          </Route>
          <Route element={<ProtectedRoute permission={PERMISSIONS.QUIZ_CONTENT_MANAGE} />}><Route element={<Suspense fallback={<RouteLoading/>}><QuizAdminPage /></Suspense>} path="/admin/quizzes" /></Route>
          <Route element={<ProtectedRoute permission={PERMISSIONS.STAFF_MANAGE} />}><Route element={<Suspense fallback={<RouteLoading/>}><AdminLeaderboardPage /></Suspense>} path="/admin/leaderboard" /></Route>
          <Route element={<ProtectedRoute permission={PERMISSIONS.STAFF_MANAGE} />}><Route element={<Suspense fallback={<RouteLoading/>}><AdminDrawPage /></Suspense>} path="/admin/lucky-draw" /></Route>
          <Route element={<ProtectedRoute permission={PERMISSIONS.DRAW_OPERATE} />}><Route element={<Suspense fallback={<RouteLoading/>}><DrawOperatorPage /></Suspense>} path="/draws/operator" /></Route>
          <Route element={<ProtectedRoute permission={PERMISSIONS.STAFF_MANAGE} />}>
            <Route element={<StaffManagementPage />} path="/staff" />
            <Route element={<InvitationPhotoSettingsPage />} path="/settings/invitation-photos" />
            <Route element={<EventSettingsPage />} path="/settings/event" />
          </Route>
          <Route element={<ProtectedRoute permission={PERMISSIONS.INVITATIONS_MANAGE} />}>
            <Route element={<InvitationManagementPage />} path="/invitations" />
            <Route element={<InvitationDetailPage />} path="/invitations/:id" />
          </Route>
          <Route element={<ProtectedRoute permission={PERMISSIONS.PARTICIPANTS_VIEW} />}>
            <Route element={<ParticipantManagementPage />} path="/participants" />
            <Route element={<ParticipantDetailPage />} path="/participants/:id" />
          </Route>
          <Route element={<ProtectedRoute permission={PERMISSIONS.CHECKIN_PROCESS} />}>
            <Route element={<CheckinPage />} path="/checkin" />
          </Route>
          <Route element={<ProtectedRoute permission={PERMISSIONS.CHECKIN_REPORTS_VIEW} />}>
            <Route element={<CheckinDashboardPage />} path="/checkin/admin" />
          </Route>
         </Route>
        </Route>
        <Route element={<NotFoundPage />} path="*" />
      </Routes>
      </DialogProvider>
      </ToastProvider>
    </AuthProvider>
  );
}
