import Peer, { DataConnection } from 'peerjs'
import { ref, reactive } from 'vue'

export interface Player {
  id: string
  name: string
  vote: string | null
  isSpectator?: boolean
}

export interface GameState {
  players: Player[]
  votesRevealed: boolean
}

export function usePeer() {
  const peer = ref<Peer | null>(null)
  const isHost = ref(false)
  const roomId = ref<string | null>(null)
  const connected = ref(false)
  const hostDisconnected = ref(false)

  const connections = ref<Map<string, DataConnection>>(new Map())
  const hostConnection = ref<DataConnection | null>(null)

  const gameState = reactive<GameState>({
    players: [],
    votesRevealed: false
  })

  const createRoom = (playerName: string): Promise<string> => {
    return new Promise((resolve, reject) => {
      const generatedId = generateRoomId()

      peer.value = new Peer(generatedId, {
        debug: 0
      })

      peer.value.on('open', (id) => {
        isHost.value = true
        roomId.value = id
        connected.value = true

        gameState.players.push({
          id: peer.value!.id,
          name: playerName,
          vote: null
        })

        setupHostListeners()
        resolve(id)
      })

      peer.value.on('error', (err) => {
        console.error('Peer error:', err)
        reject(err)
      })
    })
  }

  const setupHostListeners = () => {
    if (!peer.value) return

    peer.value.on('connection', (conn) => {
      connections.value.set(conn.peer, conn)

      conn.on('open', () => {
        conn.send({
          type: 'state',
          state: gameState
        })
      })

      conn.on('data', (data: any) => {
        if (data.type === 'join') {
          gameState.players.push({
            id: conn.peer,
            name: data.name,
            vote: null,
            isSpectator: data.isSpectator || false
          })
          broadcastState()
        }

        if (data.type === 'vote') {
          const player = gameState.players.find(p => p.id === conn.peer)
          if (player) {
            player.vote = data.vote
            broadcastState()
          }
        }
      })

      conn.on('close', () => {
        gameState.players = gameState.players.filter(p => p.id !== conn.peer)
        connections.value.delete(conn.peer)
        broadcastState()
      })
    })
  }

  const broadcastState = () => {
    connections.value.forEach((conn) => {
      if (conn.open) {
        conn.send({
          type: 'state',
          state: gameState
        })
      }
    })
  }

  const isSpectator = ref(false)

  const joinRoom = (playerName: string, targetRoomId: string, spectator: boolean = false): Promise<void> => {
    return new Promise((resolve, reject) => {
      peer.value = new Peer({
        debug: 0
      })

      peer.value.on('open', () => {
        roomId.value = targetRoomId

        const conn = peer.value!.connect(targetRoomId)
        hostConnection.value = conn

        conn.on('open', () => {
          connected.value = true
          isSpectator.value = spectator
          conn.send({
            type: 'join',
            name: playerName,
            isSpectator: spectator
          })
          resolve()
        })

        conn.on('data', (data: any) => {
          if (data.type === 'state') {
            gameState.players = data.state.players
            gameState.votesRevealed = data.state.votesRevealed
          }
        })

        conn.on('close', () => {
          hostDisconnected.value = true
          connected.value = false
        })

        conn.on('error', (err) => {
          console.error('Connection error:', err)
          reject(err)
        })
      })

      peer.value.on('error', (err) => {
        console.error('Peer error:', err)
        reject(err)
      })
    })
  }

  const vote = (value: string) => {
    if (isHost.value) {
      const player = gameState.players.find(p => p.id === peer.value?.id)
      if (player) {
        player.vote = value
        broadcastState()
      }
    } else {
      if (hostConnection.value?.open) {
        hostConnection.value.send({
          type: 'vote',
          vote: value
        })
      }
    }
  }

  const revealVotes = () => {
    if (!isHost.value) return
    gameState.votesRevealed = true
    broadcastState()
  }

  const resetVotes = () => {
    if (!isHost.value) return
    gameState.players.forEach(p => p.vote = null)
    gameState.votesRevealed = false
    broadcastState()
  }

  const generateRoomId = (): string => {
    return Math.random().toString(36).substring(2, 8).toUpperCase()
  }

  const getCurrentPlayerId = () => {
    return peer.value?.id || null
  }

  return {
    isHost,
    isSpectator,
    roomId,
    connected,
    hostDisconnected,
    gameState,
    createRoom,
    joinRoom,
    vote,
    revealVotes,
    resetVotes,
    getCurrentPlayerId
  }
}
