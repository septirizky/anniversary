import { PERMISSIONS } from '../auth/permissions.js';

// Sidebar navigation, grouped by area. Items are filtered per role in StaffLayout.
// `external: true` opens in a new tab (stage displays are projected full-screen).
export const NAVIGATION_GROUPS = [
  {
    group: null,
    items: [
      { label: 'Dashboard', icon: '◧', to: '/dashboard' },
    ],
  },
  {
    group: 'Undangan & peserta',
    items: [
      { permission: PERMISSIONS.INVITATIONS_MANAGE, label: 'Undangan digital', icon: '✉', to: '/invitations' },
      { permission: PERMISSIONS.PARTICIPANTS_VIEW, label: 'Manajemen peserta', icon: '♙', to: '/participants' },
      { permission: PERMISSIONS.CHECKIN_PROCESS, label: 'Check-in undangan', icon: '⌗', to: '/checkin', exact: true },
      { permission: PERMISSIONS.CHECKIN_REPORTS_VIEW, label: 'Dashboard check-in', icon: '▤', to: '/checkin/admin' },
    ],
  },
  {
    group: 'Permainan',
    items: [
      { permission: PERMISSIONS.GAMES_OPERATE, label: 'Seafood Hunter', icon: '〰', to: '/games/seafood-hunter/operator' },
      { permission: PERMISSIONS.GAMES_OPERATE, label: 'Operasional quiz', icon: '◈', to: '/quiz/operator' },
      { permission: PERMISSIONS.QUIZ_CONTENT_MANAGE, label: 'Konten quiz', icon: '☷', to: '/admin/quizzes' },
      { permission: PERMISSIONS.STAFF_MANAGE, label: 'Leaderboard', icon: '↗', to: '/admin/leaderboard' },
    ],
  },
  {
    group: 'Lucky draw',
    items: [
      { permission: PERMISSIONS.DRAW_OPERATE, label: 'Operasional undian', icon: '✳', to: '/draws/operator' },
      { permission: PERMISSIONS.STAFF_MANAGE, label: 'Hadiah lucky draw', icon: '❖', to: '/admin/lucky-draw' },
    ],
  },
  {
    group: 'Layar panggung',
    items: [
      { permission: PERMISSIONS.STAGE_OPERATE, label: 'Pusat tampilan', icon: '◉', to: '/stage', external: true },
      { permission: PERMISSIONS.STAGE_OPERATE, label: 'Quiz stage', icon: '▣', to: '/stage/quiz', external: true },
      { permission: PERMISSIONS.STAGE_OPERATE, label: 'Leaderboard stage', icon: '★', to: '/stage/leaderboard', external: true },
      { permission: PERMISSIONS.STAGE_OPERATE, label: 'Lucky draw stage', icon: '✦', to: '/stage/lucky-draw', external: true },
    ],
  },
  {
    group: 'Pengaturan',
    items: [
      { permission: PERMISSIONS.STAFF_MANAGE, label: 'Detail acara', icon: '◷', to: '/settings/event' },
      { permission: PERMISSIONS.STAFF_MANAGE, label: 'Foto kenangan', icon: '▧', to: '/settings/invitation-photos' },
      { permission: PERMISSIONS.STAFF_MANAGE, label: 'Akun staf', icon: '⚇', to: '/staff' },
    ],
  },
];
