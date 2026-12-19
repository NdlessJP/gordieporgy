/**
 * WebSocket Multiplayer Client
 *
 * Connects using a relative URL derived from window.location (`ws:` or `wss:`),
 * so it works seamlessly behind Vite's dev proxy, HTTPS preview proxies, and
 * direct production hosting with zero hardcoded localhost addresses.
 */

import { MSG, WS_PATH } from '../shared/constants.js';

export function buildWsUrl() {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}${WS_PATH}`;
}

export function createNetworkClient(handlers) {
  let ws = null;
  let desiredJoin = null; // { name, appearance }
  let hasJoinedOnce = false;
  let joinRejected = false;
  let intentionalClose = false;

  let reconnectTimer = null;
  let reconnectDelayMs = 1000;
  let pingTimer = null;

  let pingMs = null;
  let serverClockOffset = 0; // Estimated (serverTime - localDateNow)
  let clockSynced = false;

  function clearTimers() {
    if (pingTimer) {
      clearInterval(pingTimer);
      pingTimer = null;
    }
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
  }

  function send(payload) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }

  function sendPing() {
    send({ type: MSG.PING, t: Date.now() });
  }

  function updateClockOffset(sampleOffset) {
    if (!clockSynced) {
      serverClockOffset = sampleOffset;
      clockSynced = true;
    } else {
      // Gentle smoothing avoids sudden remote-player interpolation jumps
      serverClockOffset = serverClockOffset * 0.85 + sampleOffset * 0.15;
    }
  }

  function openSocket() {
    clearTimers();
    intentionalClose = false;

    const url = buildWsUrl();
    ws = new WebSocket(url);

    ws.addEventListener('open', () => {
      reconnectDelayMs = 1000;
      joinRejected = false;
      if (desiredJoin) {
        send({
          type: MSG.JOIN,
          name: desiredJoin.name,
          classId: desiredJoin.classId,
          appearance: desiredJoin.appearance,
          ...(desiredJoin.talents ? { talents: desiredJoin.talents } : {}),
        });
      }
      sendPing();
      pingTimer = setInterval(sendPing, 2000);
    });

    ws.addEventListener('message', (event) => {
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      switch (msg.type) {
        case MSG.PONG: {
          const now = Date.now();
          const rtt = Math.max(0, now - msg.t);
          pingMs = pingMs === null ? rtt : Math.round(pingMs * 0.65 + rtt * 0.35);
          if (Number.isFinite(msg.serverTime)) {
            updateClockOffset(msg.serverTime - (msg.t + rtt * 0.5));
          }
          handlers.onPing?.(pingMs);
          break;
        }
        case MSG.WELCOME: {
          hasJoinedOnce = true;
          if (Number.isFinite(msg.serverTime)) {
            serverClockOffset = msg.serverTime - Date.now();
            clockSynced = true;
          }
          handlers.onWelcome?.(msg);
          break;
        }
        case MSG.SNAPSHOT: {
          handlers.onSnapshot?.(msg);
          break;
        }
        case MSG.PLAYER_JOIN: {
          handlers.onPlayerJoin?.(msg.player);
          break;
        }
        case MSG.PLAYER_LEAVE: {
          handlers.onPlayerLeave?.(msg.id);
          break;
        }
        case MSG.COMBAT_EVENT: {
          handlers.onCombatEvent?.(msg);
          break;
        }
        case MSG.ABILITY_ERROR: {
          handlers.onAbilityError?.(msg);
          break;
        }
        case MSG.QUEST_STATE: {
          handlers.onQuestState?.(msg);
          break;
        }
        case MSG.QUEST_EVENT: {
          handlers.onQuestEvent?.(msg);
          break;
        }
        case MSG.TALENT_STATE: {
          handlers.onTalentState?.(msg);
          break;
        }
        case MSG.INVENTORY_STATE: {
          handlers.onInventoryState?.(msg);
          break;
        }
        case MSG.FISHING_STATE: {
          handlers.onFishingState?.(msg);
          break;
        }
        case MSG.FISHING_BITE: {
          handlers.onFishingBite?.(msg);
          break;
        }
        case MSG.GATHERING_STATE: {
          handlers.onGatheringState?.(msg);
          break;
        }
        case MSG.GATHERING_RESULT: {
          handlers.onGatheringResult?.(msg);
          break;
        }
        case MSG.PROFESSION_STATE: {
          handlers.onProfessionState?.(msg);
          break;
        }
        case MSG.LOOT_STATE: {
          handlers.onLootState?.(msg);
          break;
        }
        case MSG.CRAFT_RESULT: {
          handlers.onCraftResult?.(msg);
          break;
        }
        case MSG.ERROR: {
          if (!hasJoinedOnce) joinRejected = true;
          handlers.onError?.(msg.message || 'Server error', msg.field || null);
          // Also surface as toast when in world
          handlers.onFishingState?.({ state:'error', message: msg.message });
          break;
        }
        default:
          break;
      }
    });

    ws.addEventListener('close', () => {
      clearTimers();
      ws = null;
      if (intentionalClose) return;

      if (hasJoinedOnce) {
        handlers.onDisconnect?.();
        reconnectTimer = setTimeout(() => {
          reconnectDelayMs = Math.min(8000, reconnectDelayMs * 1.6);
          openSocket();
        }, reconnectDelayMs);
      } else if (!joinRejected) {
        handlers.onConnectFailed?.('Could not reach the game server. Make sure it is running.');
      }
    });

    ws.addEventListener('error', () => {
      // `close` fires immediately afterwards and handles reconnect/error callback
    });
  }

  return {
    connect(name, classId, appearance, talents = null) {
      desiredJoin = {
        name,
        classId,
        appearance: { ...appearance },
        talents: talents || null,
      };
      joinRejected = false;
      // Reuse an already-open pre-join socket when retrying after a validation error
      if (ws && ws.readyState === WebSocket.OPEN && !hasJoinedOnce) {
        send({
          type: MSG.JOIN,
          name: desiredJoin.name,
          classId: desiredJoin.classId,
          appearance: desiredJoin.appearance,
          ...(desiredJoin.talents ? { talents: desiredJoin.talents } : {}),
        });
        return;
      }
      if (ws) {
        intentionalClose = true;
        ws.close();
        ws = null;
      }
      openSocket();
    },

    sendTalentUpdate(talentState) {
      if (desiredJoin) {
        desiredJoin.talents = talentState || null;
      }
      return send({
        type: MSG.TALENT_UPDATE,
        specId: talentState?.specId,
        classRanks: talentState?.classRanks || {},
        classChoices: talentState?.classChoices || {},
        specRanks: talentState?.specRanks || {},
        specChoices: talentState?.specChoices || {},
      });
    },

    sendInventoryEquip(slotIndex) {
      return send({
        type: MSG.INVENTORY_EQUIP,
        slotIndex,
      });
    },

    sendInventoryUnequip(slot) {
      return send({
        type: MSG.INVENTORY_UNEQUIP,
        slot,
      });
    },

    sendInventoryUse(slotIndex) {
      return send({
        type: MSG.INVENTORY_USE,
        slotIndex,
      });
    },

    sendInventoryDrop(slotIndex) {
      return send({
        type: MSG.INVENTORY_DROP,
        slotIndex,
      });
    },

    send(payload) {
      return send(payload);
    },

    sendUseAbility(abilityId, targetId = null) {
      return send({
        type: MSG.USE_ABILITY,
        abilityId,
        targetId: targetId || null,
      });
    },

    sendQuestAccept(questId) {
      return send({ type: MSG.QUEST_ACCEPT, questId });
    },

    sendQuestComplete(questId) {
      return send({ type: MSG.QUEST_COMPLETE, questId });
    },

    sendQuestAbandon(questId) {
      return send({ type: MSG.QUEST_ABANDON, questId });
    },

    sendInput(input) {
      const payload = {
        type: MSG.INPUT,
        seq: input.seq,
        forward: input.forward,
        right: input.right,
        turn: input.turn || 0,
        cameraYaw: Math.round(input.cameraYaw * 10000) / 10000,
        cameraPitch: Math.round((input.cameraPitch || 0) * 1000) / 1000,
        steer: Boolean(input.steer),
        jump: Boolean(input.jump),
        descend: Boolean(input.descend),
      };
      if (input.flightMode !== undefined) {
        payload.flightMode = input.flightMode;
      }
      return send(payload);
    },

    getEstimatedServerTime() {
      return Date.now() + serverClockOffset;
    },

    getPingMs() {
      return pingMs;
    },

    isOpen() {
      return Boolean(ws && ws.readyState === WebSocket.OPEN);
    },

    disconnect() {
      intentionalClose = true;
      clearTimers();
      if (ws) {
        ws.close(1000, 'Client disconnect');
        ws = null;
      }
    },
  };
}
