import { io } from 'socket.io-client';

export function createSocketClient(options = {}) {
  const socketUrl = import.meta.env.VITE_SOCKET_URL || window.location.origin;

  return io(socketUrl, {
    path: '/socket.io',
    withCredentials: true,
    ...options,
  });
}
