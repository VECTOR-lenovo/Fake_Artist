import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin, ViteDevServer } from 'vite';
import { WebSocketServer, WebSocket } from 'ws';
import { AuthoritativeGameEngine } from '../src/engine/authoritativeEngine';
import type { LiveStrokeBroadcast } from '../src/types/game';

interface ClientSocketMeta {
  ws: WebSocket;
  roomId: string | null;
  playerId: string | null;
}

function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 512_000) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw) as Record<string, unknown>);
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

export function devMultiplayerPlugin(): Plugin {
  const isFastTest = process.env.NODE_ENV === 'test' || process.argv.includes('test');
  const engine = new AuthoritativeGameEngine({
    roleRevealDurationSec: isFastTest ? 4 : 8,
    fakeGuessDurationSec: 25,
  });

  const sockets = new Set<ClientSocketMeta>();
  const disconnectTimers = new Map<string, ReturnType<typeof setTimeout>>();

  const broadcastSnapshot = (roomId: string) => {
    let snapshot;
    try {
      snapshot = engine.getPublicSnapshot(roomId);
    } catch {
      return;
    }
    const msg = JSON.stringify({ type: 'snapshot', snapshot });
    for (const client of sockets) {
      if (client.roomId === roomId && client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(msg);
      }
    }
  };

  const broadcastLiveStroke = (
    roomId: string,
    sender: WebSocket,
    stroke: LiveStrokeBroadcast
  ) => {
    const msg = JSON.stringify({ type: 'live_stroke', stroke });
    for (const client of sockets) {
      if (
        client.roomId === roomId &&
        client.ws !== sender &&
        client.ws.readyState === WebSocket.OPEN
      ) {
        client.ws.send(msg);
      }
    }
  };

  const attachToServer = (server: ViteDevServer['httpServer']) => {
    if (!server) return;

    const wss = new WebSocketServer({ noServer: true });

    const interval = setInterval(() => {
      const changed = engine.tickAllTimers();
      for (const roomId of changed) {
        broadcastSnapshot(roomId);
      }
    }, 300);

    server.on('close', () => clearInterval(interval));

    server.on('upgrade', (request, socket, head) => {
      const url = request.url || '';
      if (!url.startsWith('/__fa_ws')) return;

      wss.handleUpgrade(request, socket, head, (ws) => {
        const meta: ClientSocketMeta = { ws, roomId: null, playerId: null };
        sockets.add(meta);

        ws.on('message', (raw) => {
          try {
            const data = JSON.parse(String(raw)) as {
              type?: string;
              roomId?: string;
              playerId?: string;
              playerToken?: string;
              stroke?: LiveStrokeBroadcast;
            };

            if (data.type === 'subscribe' && data.roomId && data.playerId && data.playerToken) {
              engine.reconnectPlayer(data.roomId, data.playerId, data.playerToken);
              meta.roomId = data.roomId;
              meta.playerId = data.playerId;

              const timerKey = `${data.roomId}:${data.playerId}`;
              const pending = disconnectTimers.get(timerKey);
              if (pending) {
                clearTimeout(pending);
                disconnectTimers.delete(timerKey);
              }

              broadcastSnapshot(data.roomId);
            } else if (data.type === 'live_stroke' && meta.roomId && data.stroke) {
              broadcastLiveStroke(meta.roomId, ws, data.stroke);
            }
          } catch {
            // Ignore malformed socket frames
          }
        });

        ws.on('close', () => {
          sockets.delete(meta);
          if (meta.roomId && meta.playerId) {
            const rId = meta.roomId;
            const pId = meta.playerId;
            const stillConnected = Array.from(sockets).some(
              (c) => c.roomId === rId && c.playerId === pId && c.ws.readyState === WebSocket.OPEN
            );
            if (!stillConnected) {
              const timerKey = `${rId}:${pId}`;
              const graceMs = 1200;
              const t = setTimeout(() => {
                disconnectTimers.delete(timerKey);
                const reconnected = Array.from(sockets).some(
                  (c) =>
                    c.roomId === rId && c.playerId === pId && c.ws.readyState === WebSocket.OPEN
                );
                if (!reconnected) {
                  engine.markPlayerDisconnected(rId, pId);
                  broadcastSnapshot(rId);
                }
              }, graceMs);
              disconnectTimers.set(timerKey, t);
            }
          }
        });
      });
    });
  };

  const handleApiMiddleware = async (
    req: IncomingMessage,
    res: ServerResponse,
    next: () => void
  ) => {
    const url = req.url || '';
    if (!url.startsWith('/__fa_api/')) {
      next();
      return;
    }

    try {
      if (req.method === 'GET' && url.startsWith('/__fa_api/snapshot/')) {
        const roomId = decodeURIComponent(url.replace('/__fa_api/snapshot/', '').split('?')[0]);
        const snapshot = engine.getPublicSnapshot(roomId);
        sendJson(res, 200, snapshot);
        return;
      }

      if (req.method === 'POST' && url.startsWith('/__fa_api/rpc/')) {
        const fn = url.replace('/__fa_api/rpc/', '').split('?')[0];
        const body = await readJsonBody(req);

        switch (fn) {
          case 'create_room': {
            const out = engine.createRoom({
              nickname: String(body.nickname ?? ''),
              avatarId: String(body.avatarId ?? 'beret'),
              settings: (body.settings as Record<string, unknown>) ?? {},
            });
            sendJson(res, 200, out);
            return;
          }
          case 'join_room': {
            const out = engine.joinRoom({
              roomCode: String(body.roomCode ?? ''),
              nickname: String(body.nickname ?? ''),
              avatarId: String(body.avatarId ?? 'mask'),
            });
            broadcastSnapshot(out.roomId);
            sendJson(res, 200, out);
            return;
          }
          case 'reconnect_player': {
            const roomId = String(body.roomId ?? '');
            const out = engine.reconnectPlayer(
              roomId,
              String(body.playerId ?? ''),
              String(body.playerToken ?? '')
            );
            broadcastSnapshot(roomId);
            sendJson(res, 200, out);
            return;
          }
          case 'update_settings': {
            const roomId = String(body.roomId ?? '');
            engine.updateSettings(
              roomId,
              String(body.playerId ?? ''),
              String(body.playerToken ?? ''),
              body.settings as never
            );
            broadcastSnapshot(roomId);
            sendJson(res, 200, { ok: true });
            return;
          }
          case 'toggle_ready': {
            const roomId = String(body.roomId ?? '');
            engine.toggleReady(
              roomId,
              String(body.playerId ?? ''),
              String(body.playerToken ?? '')
            );
            broadcastSnapshot(roomId);
            sendJson(res, 200, { ok: true });
            return;
          }
          case 'remove_player': {
            const roomId = String(body.roomId ?? '');
            engine.removePlayer(
              roomId,
              String(body.actorId ?? ''),
              String(body.actorToken ?? ''),
              String(body.targetId ?? '')
            );
            broadcastSnapshot(roomId);
            sendJson(res, 200, { ok: true });
            return;
          }
          case 'start_game': {
            const roomId = String(body.roomId ?? '');
            engine.startGame(
              roomId,
              String(body.playerId ?? ''),
              String(body.playerToken ?? '')
            );
            broadcastSnapshot(roomId);
            sendJson(res, 200, { ok: true });
            return;
          }
          case 'get_my_role': {
            const out = engine.getMyRole(
              String(body.roomId ?? ''),
              String(body.playerId ?? ''),
              String(body.playerToken ?? '')
            );
            sendJson(res, 200, out);
            return;
          }
          case 'ack_role_reveal': {
            const roomId = String(body.roomId ?? '');
            engine.ackRoleReveal(
              roomId,
              String(body.playerId ?? ''),
              String(body.playerToken ?? '')
            );
            broadcastSnapshot(roomId);
            sendJson(res, 200, { ok: true });
            return;
          }
          case 'submit_stroke': {
            const roomId = String(body.roomId ?? '');
            const stroke = engine.submitStroke({
              roomId,
              playerId: String(body.playerId ?? ''),
              playerToken: String(body.playerToken ?? ''),
              tool: body.tool === 'eraser' ? 'eraser' : 'pencil',
              color: String(body.color ?? '#F8FAFC'),
              size: Number(body.size ?? 7),
              points: Array.isArray(body.points) ? body.points : [],
            });
            broadcastSnapshot(roomId);
            sendJson(res, 200, { strokeId: stroke.id });
            return;
          }
          case 'undo_stroke': {
            const roomId = String(body.roomId ?? '');
            const deletedId = engine.undoStroke(
              roomId,
              String(body.playerId ?? ''),
              String(body.playerToken ?? '')
            );
            broadcastSnapshot(roomId);
            sendJson(res, 200, { deletedId });
            return;
          }
          case 'clear_turn_strokes': {
            const roomId = String(body.roomId ?? '');
            engine.clearTurnStrokes(
              roomId,
              String(body.playerId ?? ''),
              String(body.playerToken ?? '')
            );
            broadcastSnapshot(roomId);
            sendJson(res, 200, { ok: true });
            return;
          }
          case 'finish_turn': {
            const roomId = String(body.roomId ?? '');
            engine.finishTurn(
              roomId,
              String(body.playerId ?? ''),
              String(body.playerToken ?? '')
            );
            broadcastSnapshot(roomId);
            sendJson(res, 200, { ok: true });
            return;
          }
          case 'send_chat': {
            const roomId = String(body.roomId ?? '');
            engine.sendChat(
              roomId,
              String(body.playerId ?? ''),
              String(body.playerToken ?? ''),
              String(body.text ?? '')
            );
            broadcastSnapshot(roomId);
            sendJson(res, 200, { ok: true });
            return;
          }
          case 'cast_vote': {
            const roomId = String(body.roomId ?? '');
            engine.castVote(
              roomId,
              String(body.playerId ?? ''),
              String(body.playerToken ?? ''),
              String(body.accusedId ?? '')
            );
            broadcastSnapshot(roomId);
            sendJson(res, 200, { ok: true });
            return;
          }
          case 'submit_fake_guess': {
            const roomId = String(body.roomId ?? '');
            const out = engine.submitFakeGuess(
              roomId,
              String(body.playerId ?? ''),
              String(body.playerToken ?? ''),
              String(body.guess ?? '')
            );
            broadcastSnapshot(roomId);
            sendJson(res, 200, out);
            return;
          }
          case 'sync_timer': {
            const roomId = String(body.roomId ?? '');
            const out = engine.syncTimer(
              roomId,
              String(body.playerId ?? ''),
              String(body.playerToken ?? '')
            );
            if (out.advanced) broadcastSnapshot(roomId);
            sendJson(res, 200, out);
            return;
          }
          case 'next_round': {
            const roomId = String(body.roomId ?? '');
            engine.nextRound(
              roomId,
              String(body.playerId ?? ''),
              String(body.playerToken ?? '')
            );
            broadcastSnapshot(roomId);
            sendJson(res, 200, { ok: true });
            return;
          }
          case 'return_to_lobby': {
            const roomId = String(body.roomId ?? '');
            engine.returnToLobby(
              roomId,
              String(body.playerId ?? ''),
              String(body.playerToken ?? ''),
              Boolean(body.playAgain)
            );
            broadcastSnapshot(roomId);
            sendJson(res, 200, { ok: true });
            return;
          }
          default:
            sendJson(res, 404, { error: `Unknown RPC endpoint: ${fn}` });
            return;
        }
      }

      sendJson(res, 404, { error: 'Not found' });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Server error';
      sendJson(res, 400, { error: message });
    }
  };

  return {
    name: 'fake-artist-dev-multiplayer',
    configureServer(server) {
      server.middlewares.use(handleApiMiddleware);
      attachToServer(server.httpServer);
    },
    configurePreviewServer(server) {
      server.middlewares.use(handleApiMiddleware);
      attachToServer(server.httpServer);
    },
  };
}
