import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';

type PlayerSlotId = 'p1' | 'p2' | 'p3' | 'p4';
const SLOT_ORDER: PlayerSlotId[] = ['p1', 'p2', 'p3', 'p4'];

const BEAST_BASE_HP: Record<string, number> = {
  qinglong: 520,
  baihu: 500,
  zhuque: 490,
  xuanwu: 580,
};

const DIFF_HP_MULT: Record<string, number> = {
  easy: 0.78,
  normal: 1.0,
  hard: 1.32,
  very_hard: 1.65,
};

interface PlayerSlot {
  ws: WebSocket | null;
  clientId: string;
  slot: PlayerSlotId;
  name: string;
  element: string;
  hp: number;
  maxHp: number;
  damageDealt: number;
  connected: boolean;
  disconnectedAt: number;
  graceTimer: ReturnType<typeof setTimeout> | null;
}

interface LanRoom {
  code: string;
  theme: string;
  phase: 'lobby' | 'playing' | 'ended';
  roomMode: 'pvp' | 'boss';
  bossId: string;
  pveDifficulty: string;
  hostSlot: PlayerSlotId;
  isPublic: boolean;
  createdAt: number;
  players: Partial<Record<PlayerSlotId, PlayerSlot>>;
  bossHp: number;
  bossMaxHp: number;
  bossRevivedOnce: boolean;
  bossDamageDealt: number;
}

function sanitizePlayerName(raw: unknown, fallback: string): string {
  const cleaned = String(raw ?? '')
    .replace(/[\r\n\t<>]/g, ' ')
    .trim()
    .slice(0, 16);
  return cleaned || fallback;
}

const PORT = Number(process.env.PORT) || 3000;
const MAX_HP = 300;
const LOBBY_GRACE_MS = 90_000;
const MATCH_GRACE_MS = 25_000;
const MAX_MISSED_PINGS = 3;
const rooms = new Map<string, LanRoom>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  do {
    code = '';
    for (let i = 0; i < 4; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
  } while (rooms.has(code));
  return code;
}

function getLanAddresses(): string[] {
  const interfaces = os.networkInterfaces();
  const addrs: string[] = [];
  for (const name of Object.keys(interfaces)) {
    const list = interfaces[name];
    if (!list) continue;
    for (const iface of list) {
      if (iface.family === 'IPv4' && !iface.internal) {
        addrs.push(iface.address);
      }
    }
  }
  return addrs;
}

function sendJson(ws: WebSocket | null | undefined, payload: Record<string, unknown>) {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  ws.send(JSON.stringify(payload));
}

function occupiedPlayers(room: LanRoom): PlayerSlot[] {
  const list: PlayerSlot[] = [];
  for (const s of SLOT_ORDER) {
    const p = room.players[s];
    if (p) list.push(p);
  }
  return list;
}

function connectedPlayers(room: LanRoom): PlayerSlot[] {
  return occupiedPlayers(room).filter(
    (p) => p.connected && p.ws && p.ws.readyState === WebSocket.OPEN
  );
}

function broadcastRoom(room: LanRoom, payload: Record<string, unknown>, excludeWs?: WebSocket) {
  for (const p of connectedPlayers(room)) {
    if (p.ws && p.ws !== excludeWs) {
      sendJson(p.ws, payload);
    }
  }
}

function buildPlayersSummary(room: LanRoom) {
  return occupiedPlayers(room).map((p) => ({
    slot: p.slot,
    name: p.name,
    element: p.element,
    hp: p.hp,
    maxHp: p.maxHp,
    damageDealt: p.damageDealt,
  }));
}

function broadcastRoomInfo(room: LanRoom) {
  broadcastRoom(room, {
    type: 'room:info',
    code: room.code,
    theme: room.theme,
    phase: room.phase,
    roomMode: room.roomMode,
    bossId: room.bossId,
    pveDifficulty: room.pveDifficulty,
    hostSlot: room.hostSlot,
    isPublic: room.isPublic,
    players: SLOT_ORDER.map((slot) => {
      const p = room.players[slot];
      return {
        slot,
        name: p?.name ?? '',
        element: p?.element ?? 'water',
        connected: Boolean(p),
        reconnecting: Boolean(p && !p.connected),
      };
    }),
  });
}

function getPublicRoomsSummary() {
  const list: Record<string, unknown>[] = [];
  for (const room of rooms.values()) {
    if (!room.isPublic || room.phase !== 'lobby') continue;
    const occupied = occupiedPlayers(room);
    const active = connectedPlayers(room);
    if (active.length === 0 || occupied.length >= 4) continue;
    const host = room.players[room.hostSlot] ?? active[0];
    list.push({
      code: room.code,
      roomMode: room.roomMode,
      bossId: room.bossId,
      pveDifficulty: room.pveDifficulty,
      theme: room.theme,
      hostName: host?.name ?? 'Chủ phòng',
      playerCount: occupied.length,
      maxPlayers: 4,
      players: occupied.map((p) => ({
        slot: p.slot,
        name: p.name,
        element: p.element,
      })),
    });
  }
  list.sort((a, b) => Number(b.playerCount) - Number(a.playerCount));
  return list;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  const server = http.createServer(app);

  // Expose LAN IP hint endpoint for convenience on local Wi-Fi/LAN
  app.get('/api/lan-info', (_req, res) => {
    res.json({
      port: PORT,
      addresses: getLanAddresses(),
    });
  });

  // Expose open public online rooms
  app.get('/api/rooms', (_req, res) => {
    res.json({
      rooms: getPublicRoomsSummary(),
    });
  });

  // WebSocket Server on /ws
  const wss = new WebSocketServer({ server, path: '/ws' });
  const clientMeta = new WeakMap<WebSocket, { roomCode: string; slot: PlayerSlotId }>();
  const missedPings = new WeakMap<WebSocket, number>();

  function broadcastPublicRooms() {
    const payload = {
      type: 'rooms:updated',
      rooms: getPublicRoomsSummary(),
    };
    for (const client of wss.clients) {
      if (client.readyState !== WebSocket.OPEN) continue;
      const meta = clientMeta.get(client);
      if (meta) {
        const room = rooms.get(meta.roomCode);
        if (room?.phase === 'playing') continue;
      }
      sendJson(client, payload);
    }
  }

  // Keepalive ping every 20s; tolerate up to 3 consecutive missed pings (60s)
  // before terminating so mobile background switches do not prematurely drop sockets.
  setInterval(() => {
    for (const client of wss.clients) {
      const missed = missedPings.get(client) ?? 0;
      if (missed >= MAX_MISSED_PINGS) {
        client.terminate();
        continue;
      }
      missedPings.set(client, missed + 1);
      if (client.readyState === WebSocket.OPEN) {
        client.ping();
      }
    }
  }, 20000);

  // Server-authoritative +1 HP/s passive regeneration during active LAN matches
  setInterval(() => {
    for (const room of rooms.values()) {
      if (room.phase !== 'playing') continue;
      const updates: { slot: PlayerSlotId; hp: number }[] = [];
      for (const p of connectedPlayers(room)) {
        if (p.hp > 0 && p.hp < p.maxHp) {
          p.hp = Math.min(p.maxHp, p.hp + 1);
          updates.push({ slot: p.slot, hp: p.hp });
        }
      }
      if (updates.length > 0) {
        broadcastRoom(room, { type: 'combat:regen', updates });
      }
    }
  }, 1000);

  function sanitizeClientId(raw: unknown): string {
    const cleaned = String(raw ?? '')
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 64);
    return cleaned || `anon_${Math.random().toString(36).slice(2, 12)}`;
  }

  function clearGraceTimer(player: PlayerSlot | undefined) {
    if (player?.graceTimer) {
      clearTimeout(player.graceTimer);
      player.graceTimer = null;
    }
  }

  function removePlayerFromRoom(room: LanRoom, slot: PlayerSlotId, expectedClientId?: string) {
    const target = room.players[slot];
    if (!target) return;
    if (expectedClientId && target.clientId !== expectedClientId) return;

    clearGraceTimer(target);
    if (target.ws) {
      const meta = clientMeta.get(target.ws);
      if (meta && meta.roomCode === room.code && meta.slot === slot) {
        clientMeta.delete(target.ws);
      }
    }
    delete room.players[slot];

    const remainingOccupied = occupiedPlayers(room);
    if (remainingOccupied.length === 0) {
      rooms.delete(room.code);
      broadcastPublicRooms();
      return;
    }

    if (slot === room.hostSlot) {
      const nextConnected = remainingOccupied.find((p) => p.connected);
      room.hostSlot = (nextConnected ?? remainingOccupied[0]).slot;
    }

    broadcastRoom(room, {
      type: 'room:peer_left',
      slot,
    });

    if (room.phase === 'playing') {
      const remainingActive = connectedPlayers(room);
      const alive = remainingActive.filter((p) => p.hp > 0);
      if (room.roomMode === 'pvp' && alive.length <= 1) {
        room.phase = 'ended';
        broadcastRoom(room, {
          type: 'match:ended',
          winnerSlot: alive[0]?.slot ?? remainingActive[0]?.slot ?? remainingOccupied[0].slot,
          players: buildPlayersSummary(room),
        });
      } else if (room.roomMode === 'boss' && alive.length === 0 && remainingOccupied.every((p) => p.hp <= 0 || !p.connected)) {
        room.phase = 'ended';
        broadcastRoom(room, {
          type: 'match:ended',
          winnerSlot: 'boss',
          players: buildPlayersSummary(room),
          bossDamageDealt: room.bossDamageDealt,
        });
      }
    }

    broadcastRoomInfo(room);
    broadcastPublicRooms();
  }

  function handleSocketDisconnect(ws: WebSocket) {
    const meta = clientMeta.get(ws);
    if (!meta) return;
    clientMeta.delete(ws);

    const room = rooms.get(meta.roomCode);
    if (!room) return;
    const player = room.players[meta.slot];
    if (!player || player.ws !== ws) return;

    player.ws = null;
    player.connected = false;
    player.disconnectedAt = Date.now();
    clearGraceTimer(player);

    const graceMs = room.phase === 'playing' ? MATCH_GRACE_MS : LOBBY_GRACE_MS;
    const savedCode = room.code;
    const savedSlot = player.slot;
    const savedClientId = player.clientId;
    player.graceTimer = setTimeout(() => {
      const currentRoom = rooms.get(savedCode);
      if (!currentRoom) return;
      const currentPlayer = currentRoom.players[savedSlot];
      if (!currentPlayer || currentPlayer.clientId !== savedClientId || currentPlayer.connected) return;
      removePlayerFromRoom(currentRoom, savedSlot, savedClientId);
    }, graceMs);

    broadcastRoomInfo(room);
    broadcastPublicRooms();
  }

  function leaveCurrentRoom(ws: WebSocket) {
    const meta = clientMeta.get(ws);
    if (!meta) return;
    clientMeta.delete(ws);

    const room = rooms.get(meta.roomCode);
    if (!room) return;
    if (room.players[meta.slot]?.ws !== ws) return;
    removePlayerFromRoom(room, meta.slot);
  }

  function createAndJoinRoom(ws: WebSocket, msg: Record<string, unknown>) {
    leaveCurrentRoom(ws);
    const code = generateRoomCode();
    const element = String(msg.element ?? 'water');
    const theme = String(msg.theme ?? 'colosseum');
    const roomMode = msg.roomMode === 'boss' ? 'boss' : 'pvp';
    const bossId = String(msg.bossId ?? 'qinglong');
    const pveDifficulty = String(msg.pveDifficulty ?? 'normal');
    const isPublic = msg.isPublic !== false;
    const name = sanitizePlayerName(msg.name, 'Đấu Sĩ P1');
    const clientId = sanitizeClientId(msg.clientId);

    const room: LanRoom = {
      code,
      theme,
      phase: 'lobby',
      roomMode,
      bossId,
      pveDifficulty,
      hostSlot: 'p1',
      isPublic,
      createdAt: Date.now(),
      players: {
        p1: {
          ws,
          clientId,
          slot: 'p1',
          name,
          element,
          hp: MAX_HP,
          maxHp: MAX_HP,
          damageDealt: 0,
          connected: true,
          disconnectedAt: 0,
          graceTimer: null,
        },
      },
      bossHp: 0,
      bossMaxHp: 0,
      bossRevivedOnce: false,
      bossDamageDealt: 0,
    };
    rooms.set(code, room);
    clientMeta.set(ws, { roomCode: code, slot: 'p1' });
    sendJson(ws, { type: 'room:joined', code, slot: 'p1' });
    broadcastRoomInfo(room);
    broadcastPublicRooms();
  }

  function bindRejoinedPlayer(
    ws: WebSocket,
    room: LanRoom,
    player: PlayerSlot,
    msg: Record<string, unknown>
  ) {
    clearGraceTimer(player);
    if (player.ws && player.ws !== ws) {
      const oldMeta = clientMeta.get(player.ws);
      if (oldMeta && oldMeta.roomCode === room.code && oldMeta.slot === player.slot) {
        clientMeta.delete(player.ws);
      }
      try {
        player.ws.close();
      } catch {
        // Ignore close error
      }
    }
    player.ws = ws;
    player.connected = true;
    player.disconnectedAt = 0;
    if (room.phase === 'lobby') {
      if (typeof msg.element === 'string' && msg.element) {
        player.element = msg.element;
      }
      if (typeof msg.name === 'string' && msg.name.trim()) {
        player.name = sanitizePlayerName(msg.name, player.name);
      }
    }
    clientMeta.set(ws, { roomCode: room.code, slot: player.slot });
    sendJson(ws, { type: 'room:joined', code: room.code, slot: player.slot, rejoined: true });
    broadcastRoomInfo(room);
    broadcastPublicRooms();

    if (room.phase === 'playing') {
      sendJson(ws, {
        type: 'match:started',
        theme: room.theme,
        roomMode: room.roomMode,
        bossId: room.bossId,
        pveDifficulty: room.pveDifficulty,
        hostSlot: room.hostSlot,
        bossMaxHp: room.bossMaxHp,
        players: occupiedPlayers(room).map((p) => ({
          slot: p.slot,
          name: p.name,
          element: p.element,
          hp: p.hp,
          maxHp: p.maxHp,
        })),
      });
    }
  }

  wss.on('connection', (ws: WebSocket) => {
    missedPings.set(ws, 0);
    ws.on('pong', () => {
      missedPings.set(ws, 0);
    });

    sendJson(ws, {
      type: 'rooms:updated',
      rooms: getPublicRoomsSummary(),
    });

    ws.on('message', (raw) => {
      missedPings.set(ws, 0);
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw)) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = String(msg.type ?? '');

      if (type === 'net:ping') {
        sendJson(ws, { type: 'net:pong' });
        return;
      }

      if (type === 'rooms:list') {
        sendJson(ws, {
          type: 'rooms:updated',
          rooms: getPublicRoomsSummary(),
        });
        return;
      }

      if (type === 'room:create') {
        createAndJoinRoom(ws, msg);
        return;
      }

      if (type === 'room:rejoin') {
        const code = String(msg.code ?? '').trim().toUpperCase();
        const clientId = typeof msg.clientId === 'string' ? msg.clientId.trim() : '';
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, {
            type: 'room:expired',
            code,
            message: `Phòng ${code || 'này'} không còn tồn tại hoặc đã hết hạn.`,
          });
          return;
        }
        const existing = clientId
          ? occupiedPlayers(room).find((p) => p.clientId === clientId)
          : undefined;
        if (existing) {
          leaveCurrentRoom(ws);
          bindRejoinedPlayer(ws, room, existing, msg);
          return;
        }
        if (room.phase === 'lobby') {
          const freeSlot = SLOT_ORDER.find((s) => !room.players[s]);
          if (freeSlot) {
            leaveCurrentRoom(ws);
            const element = String(msg.element ?? 'fire');
            const name = sanitizePlayerName(msg.name, `Đấu Sĩ ${freeSlot.toUpperCase()}`);
            room.players[freeSlot] = {
              ws,
              clientId: sanitizeClientId(clientId),
              slot: freeSlot,
              name,
              element,
              hp: MAX_HP,
              maxHp: MAX_HP,
              damageDealt: 0,
              connected: true,
              disconnectedAt: 0,
              graceTimer: null,
            };
            clientMeta.set(ws, { roomCode: code, slot: freeSlot });
            sendJson(ws, { type: 'room:joined', code, slot: freeSlot });
            broadcastRoomInfo(room);
            broadcastPublicRooms();
            return;
          }
        }
        sendJson(ws, {
          type: 'room:expired',
          code,
          message: `Phiên trong phòng ${code} đã hết hạn. Vui lòng vào lại phòng.`,
        });
        return;
      }

      if (type === 'room:quick_join') {
        leaveCurrentRoom(ws);
        const wantMode = msg.roomMode === 'boss' ? 'boss' : 'pvp';
        const element = String(msg.element ?? 'fire');
        const clientId = sanitizeClientId(msg.clientId);

        let candidate: LanRoom | null = null;
        for (const r of rooms.values()) {
          if (!r.isPublic || r.phase !== 'lobby' || r.roomMode !== wantMode) continue;
          const activeCnt = connectedPlayers(r).length;
          const occCnt = occupiedPlayers(r).length;
          if (activeCnt > 0 && occCnt < 4) {
            if (!candidate || occCnt > occupiedPlayers(candidate).length) {
              candidate = r;
            }
          }
        }

        if (candidate) {
          const freeSlot = SLOT_ORDER.find((s) => !candidate!.players[s]);
          if (freeSlot) {
            const name = sanitizePlayerName(msg.name, `Đấu Sĩ ${freeSlot.toUpperCase()}`);
            candidate.players[freeSlot] = {
              ws,
              clientId,
              slot: freeSlot,
              name,
              element,
              hp: MAX_HP,
              maxHp: MAX_HP,
              damageDealt: 0,
              connected: true,
              disconnectedAt: 0,
              graceTimer: null,
            };
            clientMeta.set(ws, { roomCode: candidate.code, slot: freeSlot });
            sendJson(ws, { type: 'room:joined', code: candidate.code, slot: freeSlot });
            broadcastRoomInfo(candidate);
            broadcastPublicRooms();
            return;
          }
        }

        createAndJoinRoom(ws, { ...msg, isPublic: true });
        return;
      }

      if (type === 'room:join') {
        const code = String(msg.code ?? '').trim().toUpperCase();
        const element = String(msg.element ?? 'fire');
        const clientId = sanitizeClientId(msg.clientId);
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, { type: 'room:error', message: `Không tìm thấy phòng ${code || 'này'}.` });
          return;
        }

        // If this exact browser tab already holds a slot in the room (e.g. quick rejoin), restore it!
        const existingSlot = occupiedPlayers(room).find((p) => p.clientId === clientId);
        if (existingSlot) {
          leaveCurrentRoom(ws);
          bindRejoinedPlayer(ws, room, existingSlot, msg);
          return;
        }

        if (room.phase === 'playing') {
          sendJson(ws, { type: 'room:error', message: `Phòng ${code} đang trong trận đấu.` });
          return;
        }

        leaveCurrentRoom(ws);

        let freeSlot = SLOT_ORDER.find((s) => !room.players[s]);
        if (!freeSlot) {
          // Evict oldest stale disconnected non-host player (>15s disconnected) if room appears full
          const now = Date.now();
          const stale = occupiedPlayers(room)
            .filter((p) => !p.connected && p.slot !== room.hostSlot && now - p.disconnectedAt > 15_000)
            .sort((a, b) => a.disconnectedAt - b.disconnectedAt)[0];
          if (stale) {
            removePlayerFromRoom(room, stale.slot, stale.clientId);
            freeSlot = SLOT_ORDER.find((s) => !room.players[s]);
          }
        }

        if (!freeSlot) {
          sendJson(ws, { type: 'room:error', message: `Phòng ${code} đã đủ tối đa 4 người chơi.` });
          return;
        }

        const name = sanitizePlayerName(msg.name, `Đấu Sĩ ${freeSlot.toUpperCase()}`);
        room.players[freeSlot] = {
          ws,
          clientId,
          slot: freeSlot,
          name,
          element,
          hp: MAX_HP,
          maxHp: MAX_HP,
          damageDealt: 0,
          connected: true,
          disconnectedAt: 0,
          graceTimer: null,
        };
        clientMeta.set(ws, { roomCode: code, slot: freeSlot });
        sendJson(ws, { type: 'room:joined', code, slot: freeSlot });
        broadcastRoomInfo(room);
        broadcastPublicRooms();
        return;
      }

      if (type === 'room:leave') {
        leaveCurrentRoom(ws);
        broadcastPublicRooms();
        return;
      }

      const meta = clientMeta.get(ws);
      if (!meta) return;
      const room = rooms.get(meta.roomCode);
      if (!room) return;

      if (type === 'room:name') {
        const player = room.players[meta.slot];
        if (player) {
          player.name = sanitizePlayerName(msg.name, `Đấu Sĩ ${meta.slot.toUpperCase()}`);
          broadcastRoomInfo(room);
          broadcastPublicRooms();
        }
        return;
      }

      if (type === 'room:element') {
        const element = String(msg.element ?? 'water');
        const player = room.players[meta.slot];
        if (player) player.element = element;
        broadcastRoomInfo(room);
        broadcastPublicRooms();
        return;
      }

      if (type === 'room:theme') {
        if (meta.slot === room.hostSlot || room.phase === 'lobby') {
          room.theme = String(msg.theme ?? 'colosseum');
          broadcastRoomInfo(room);
          broadcastPublicRooms();
        }
        return;
      }

      if (type === 'room:config') {
        if (meta.slot !== room.hostSlot || room.phase === 'playing') return;
        if (msg.roomMode === 'pvp' || msg.roomMode === 'boss') {
          room.roomMode = msg.roomMode;
        }
        if (typeof msg.bossId === 'string' && BEAST_BASE_HP[msg.bossId]) {
          room.bossId = msg.bossId;
        }
        if (typeof msg.pveDifficulty === 'string' && DIFF_HP_MULT[msg.pveDifficulty]) {
          room.pveDifficulty = msg.pveDifficulty;
        }
        if (typeof msg.theme === 'string') {
          room.theme = msg.theme;
        }
        if (typeof msg.isPublic === 'boolean') {
          room.isPublic = msg.isPublic;
        }
        broadcastRoomInfo(room);
        broadcastPublicRooms();
        return;
      }

      if (type === 'match:start') {
        if (meta.slot !== room.hostSlot) {
          sendJson(ws, { type: 'room:error', message: 'Chỉ chủ phòng mới có thể bắt đầu trận đấu!' });
          return;
        }
        // Prune any disconnected leftover players before starting a fresh match
        for (const p of occupiedPlayers(room)) {
          if (!p.connected) {
            removePlayerFromRoom(room, p.slot, p.clientId);
          }
        }
        const activePlayers = connectedPlayers(room);
        if (room.roomMode === 'pvp' && activePlayers.length < 2) {
          sendJson(ws, { type: 'room:error', message: 'Cần ít nhất 2 người chơi đang kết nối trong phòng PvP để bắt đầu!' });
          return;
        }
        if (activePlayers.length < 1) return;

        room.phase = 'playing';
        for (const p of activePlayers) {
          p.hp = MAX_HP;
          p.maxHp = MAX_HP;
          p.damageDealt = 0;
        }

        if (room.roomMode === 'boss') {
          const base = BEAST_BASE_HP[room.bossId] ?? 520;
          const mult = DIFF_HP_MULT[room.pveDifficulty] ?? 1.0;
          room.bossMaxHp = Math.round(base * mult);
          room.bossHp = room.bossMaxHp;
          room.bossRevivedOnce = false;
          room.bossDamageDealt = 0;
        } else {
          room.bossMaxHp = 0;
          room.bossHp = 0;
          room.bossRevivedOnce = false;
          room.bossDamageDealt = 0;
        }

        broadcastRoom(room, {
          type: 'match:started',
          theme: room.theme,
          roomMode: room.roomMode,
          bossId: room.bossId,
          pveDifficulty: room.pveDifficulty,
          hostSlot: room.hostSlot,
          bossMaxHp: room.bossMaxHp,
          players: activePlayers.map((p) => ({
            slot: p.slot,
            name: p.name,
            element: p.element,
            hp: p.hp,
            maxHp: p.maxHp,
          })),
        });
        broadcastPublicRooms();
        return;
      }

      if (type === 'match:return_lobby') {
        room.phase = 'lobby';
        for (const p of connectedPlayers(room)) {
          p.hp = MAX_HP;
          p.maxHp = MAX_HP;
          p.damageDealt = 0;
        }
        room.bossHp = 0;
        room.bossMaxHp = 0;
        room.bossRevivedOnce = false;
        room.bossDamageDealt = 0;
        broadcastRoom(room, { type: 'match:lobby' });
        broadcastRoomInfo(room);
        broadcastPublicRooms();
        return;
      }

      if (type === 'player:state' || type === 'player:skill') {
        broadcastRoom(room, { ...msg, slot: meta.slot }, ws);
        return;
      }

      if (type === 'boss:state' || type === 'boss:skill') {
        if (room.roomMode !== 'boss' || meta.slot !== room.hostSlot) return;
        broadcastRoom(room, { ...msg }, ws);
        return;
      }

      if (type === 'boss:heal') {
        if (room.roomMode !== 'boss' || meta.slot !== room.hostSlot || room.phase !== 'playing') return;
        if (room.bossHp <= 0) return;
        const amount = Math.max(0, Math.min(200, Number(msg.amount ?? 0)));
        if (amount <= 0) return;
        room.bossHp = Math.min(room.bossMaxHp, room.bossHp + amount);
        broadcastRoom(room, {
          type: 'boss:healed',
          bossHp: room.bossHp,
          bossMaxHp: room.bossMaxHp,
          amount,
        });
        return;
      }

      if (type === 'combat:heal') {
        if (room.phase !== 'playing') return;
        const player = room.players[meta.slot];
        if (!player || player.hp <= 0) return;
        const amount = Math.max(0, Math.min(50, Number(msg.amount ?? 0)));
        if (amount <= 0) return;
        player.hp = Math.min(player.maxHp, Math.round((player.hp + amount) * 10) / 10);
        broadcastRoom(room, {
          type: 'combat:regen',
          updates: [{ slot: meta.slot, hp: player.hp }],
        });
        return;
      }

      if (type === 'combat:damage') {
        if (room.phase !== 'playing') return;
        const rawTarget = String(msg.targetSlot ?? '');
        const amount = Math.max(0, Math.min(180, Number(msg.amount ?? 0)));
        const sourceSlot: PlayerSlotId | 'boss' =
          msg.sourceSlot === 'boss' && meta.slot === room.hostSlot ? 'boss' : meta.slot;

        if (rawTarget === 'boss') {
          if (room.roomMode !== 'boss' || room.bossHp <= 0) return;
          if (sourceSlot !== 'boss') {
            const srcPlayer = room.players[sourceSlot];
            if (srcPlayer) srcPlayer.damageDealt = Math.round((srcPlayer.damageDealt + amount) * 10) / 10;
          }
          room.bossHp = Math.max(0, Math.round((room.bossHp - amount) * 10) / 10);

          broadcastRoom(room, {
            type: 'combat:applied',
            targetSlot: 'boss',
            hp: room.bossHp,
            maxHp: room.bossMaxHp,
            amount,
            sourceSlot,
            element: msg.element,
            isHeavy: Boolean(msg.isHeavy),
            hitDir: msg.hitDir,
            freezeDuration: Number(msg.freezeDuration ?? 0),
            burnDps: Number(msg.burnDps ?? 0),
            burnDuration: Number(msg.burnDuration ?? 0),
            knockback: Number(msg.knockback ?? 0),
            stunDuration: Number(msg.stunDuration ?? 0),
            trappedDuration: Number(msg.trappedDuration ?? 0),
            slowFactor: Number(msg.slowFactor ?? 0),
            slowDuration: Number(msg.slowDuration ?? 0),
            popupText: msg.popupText,
          });

          if (room.bossHp <= 0 && room.bossId === 'zhuque' && !room.bossRevivedOnce) {
            room.bossRevivedOnce = true;
            room.bossHp = Math.round(room.bossMaxHp * 0.4);
            broadcastRoom(room, {
              type: 'boss:revived',
              bossHp: room.bossHp,
              bossMaxHp: room.bossMaxHp,
            });
          } else if (room.bossHp <= 0) {
            room.phase = 'ended';
            broadcastRoom(room, {
              type: 'match:ended',
              winnerSlot: 'players',
              players: buildPlayersSummary(room),
              bossDamageDealt: room.bossDamageDealt,
            });
          }
          return;
        }

        if (!SLOT_ORDER.includes(rawTarget as PlayerSlotId)) return;
        const targetSlot = rawTarget as PlayerSlotId;
        const targetPlayer = room.players[targetSlot];
        if (!targetPlayer || targetPlayer.hp <= 0) return;

        // Disallow friendly fire between human players in Boss Co-op rooms
        if (room.roomMode === 'boss' && sourceSlot !== 'boss') return;

        if (sourceSlot === 'boss') {
          room.bossDamageDealt = Math.round((room.bossDamageDealt + amount) * 10) / 10;
        } else {
          const sourcePlayer = room.players[sourceSlot];
          if (sourcePlayer && sourcePlayer.slot !== targetSlot) {
            sourcePlayer.damageDealt = Math.round((sourcePlayer.damageDealt + amount) * 10) / 10;
          }
        }

        targetPlayer.hp = Math.max(0, Math.round((targetPlayer.hp - amount) * 10) / 10);
        broadcastRoom(room, {
          type: 'combat:applied',
          targetSlot,
          hp: targetPlayer.hp,
          maxHp: targetPlayer.maxHp,
          amount,
          sourceSlot,
          element: msg.element,
          isHeavy: Boolean(msg.isHeavy),
          hitDir: msg.hitDir,
          freezeDuration: Number(msg.freezeDuration ?? 0),
          burnDps: Number(msg.burnDps ?? 0),
          burnDuration: Number(msg.burnDuration ?? 0),
          knockback: Number(msg.knockback ?? 0),
          stunDuration: Number(msg.stunDuration ?? 0),
          trappedDuration: Number(msg.trappedDuration ?? 0),
          slowFactor: Number(msg.slowFactor ?? 0),
          slowDuration: Number(msg.slowDuration ?? 0),
          popupText: msg.popupText,
        });

        const alivePlayers = connectedPlayers(room).filter((p) => p.hp > 0);
        if (room.roomMode === 'pvp' && alivePlayers.length <= 1) {
          room.phase = 'ended';
          const fallbackWinner = sourceSlot === 'boss' ? connectedPlayers(room)[0]?.slot ?? 'p1' : sourceSlot;
          const winnerSlot = alivePlayers[0]?.slot ?? fallbackWinner;
          broadcastRoom(room, {
            type: 'match:ended',
            winnerSlot,
            players: buildPlayersSummary(room),
          });
        } else if (room.roomMode === 'boss' && alivePlayers.length === 0) {
          room.phase = 'ended';
          broadcastRoom(room, {
            type: 'match:ended',
            winnerSlot: 'boss',
            players: buildPlayersSummary(room),
            bossDamageDealt: room.bossDamageDealt,
          });
        }
      }
    });

    ws.on('close', () => {
      handleSocketDisconnect(ws);
    });
  });

  const distDir = path.resolve(process.cwd(), 'dist');
  const hasDist = fs.existsSync(path.join(distDir, 'index.html'));
  const isDev = process.argv.includes('--dev') || !hasDist;

  if (isDev) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, allowedHosts: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir, { maxAge: '1h' }));
    app.get('/{*splat}', (req, res) => {
      if (req.path.startsWith('/assets/') || req.path.startsWith('/api/')) {
        res.status(404).end();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    const addrs = getLanAddresses();
    console.log(`Arena Server listening on http://0.0.0.0:${PORT}`);
    if (addrs.length > 0) {
      console.log(`LAN URL: http://${addrs[0]}:${PORT}`);
    }
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
