<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { usePeer } from './composables/usePeer'

const {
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
} = usePeer()

const playerName = ref('')
const targetRoomId = ref('')
const error = ref('')
const loading = ref(false)
const joinAsSpectator = ref(false)

const votingCards = ['0.5', '1', '2', '3', '4', '5', '6', '7', '8']

onMounted(() => {
  const hash = window.location.hash
  if (hash.startsWith('#room=')) {
    targetRoomId.value = hash.replace('#room=', '')
  }
})

const handleCreateRoom = async () => {
  if (!playerName.value.trim()) {
    error.value = 'Please enter your name'
    return
  }

  loading.value = true
  error.value = ''

  try {
    const id = await createRoom(playerName.value.trim())
    window.location.hash = `room=${id}`
  } catch (err) {
    error.value = 'Failed to create room'
    console.error(err)
  } finally {
    loading.value = false
  }
}

const handleJoinRoom = async () => {
  if (!playerName.value.trim()) {
    error.value = 'Please enter your name'
    return
  }

  if (!targetRoomId.value.trim()) {
    error.value = 'Please enter a room ID'
    return
  }

  loading.value = true
  error.value = ''

  try {
    await joinRoom(playerName.value.trim(), targetRoomId.value.trim(), joinAsSpectator.value)
    window.location.hash = `room=${targetRoomId.value.trim()}`
  } catch (err) {
    error.value = 'Failed to join room'
    console.error(err)
  } finally {
    loading.value = false
  }
}

const shareableLink = computed(() => {
  if (!roomId.value) return ''
  return `${window.location.origin}${window.location.pathname}#room=${roomId.value}`
})

const currentPlayerId = computed(() => getCurrentPlayerId())

const currentPlayerVote = computed(() => {
  const player = gameState.players.find(p => p.id === currentPlayerId.value)
  return player?.vote || null
})

const averageVote = computed(() => {
  if (!gameState.votesRevealed) return null

  const numericVotes = gameState.players
    .map(p => p.vote)
    .filter(v => v && !['?', '☕'].includes(v))
    .map(v => parseFloat(v as string))
    .filter(v => !isNaN(v))

  if (numericVotes.length === 0) return null

  const sum = numericVotes.reduce((acc, v) => acc + v, 0)
  return (sum / numericVotes.length).toFixed(1)
})

const handleVote = (value: string) => {
  vote(value)
}

const copyLink = () => {
  navigator.clipboard.writeText(shareableLink.value)
}

const reloadPage = () => {
  window.location.reload()
}
</script>

<template>
  <div class="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center p-4">
    <div v-if="hostDisconnected" class="text-center">
      <div class="bg-white rounded-lg shadow-lg p-8 max-w-md">
        <h1 class="text-2xl font-bold text-red-600 mb-4">Session Ended</h1>
        <p class="text-gray-700">Host disconnected — session ended</p>
        <button
          @click="reloadPage"
          class="mt-6 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
        >
          Return to Home
        </button>
      </div>
    </div>

    <div v-else-if="!connected" class="w-full max-w-md">
      <div class="bg-white rounded-lg shadow-lg p-8">
        <h1 class="text-3xl font-bold text-center mb-8 text-gray-800">Planning Poker</h1>

        <div class="space-y-4">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-2">Your Name</label>
            <input
              v-model="playerName"
              type="text"
              placeholder="Enter your name"
              class="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              @keyup.enter="targetRoomId ? handleJoinRoom() : handleCreateRoom()"
            />
          </div>

          <div>
            <label class="block text-sm font-medium text-gray-700 mb-2">Room ID (optional)</label>
            <input
              v-model="targetRoomId"
              type="text"
              placeholder="Enter room ID to join"
              class="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              @keyup.enter="handleJoinRoom()"
            />
          </div>

          <div v-if="targetRoomId" class="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              @click="joinAsSpectator = false"
              :class="[
                'px-3 py-2 rounded-lg text-sm font-medium border-2 transition-all',
                !joinAsSpectator
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
              ]"
            >
              Player
            </button>
            <button
              type="button"
              @click="joinAsSpectator = true"
              :class="[
                'px-3 py-2 rounded-lg text-sm font-medium border-2 transition-all',
                joinAsSpectator
                  ? 'border-slate-600 bg-slate-600 text-white'
                  : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
              ]"
            >
              Spectator
            </button>
          </div>

          <div v-if="error" class="text-red-600 text-sm text-center">
            {{ error }}
          </div>

          <div class="space-y-3 pt-4">
            <button
              @click="handleCreateRoom"
              :disabled="loading || targetRoomId.trim() !== ''"
              class="w-full px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition disabled:opacity-50 disabled:cursor-not-allowed font-medium text-lg"
            >
              {{ loading ? 'Creating...' : 'Create Room' }}
            </button>

            <button
              @click="handleJoinRoom"
              :disabled="loading"
              class="w-full px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition disabled:opacity-50 disabled:cursor-not-allowed font-medium text-lg"
            >
              {{ loading ? 'Joining...' : joinAsSpectator && targetRoomId ? 'Join as Spectator' : 'Join Room' }}
            </button>
          </div>
        </div>
      </div>
    </div>

    <div v-else class="w-full max-w-4xl">
      <div class="bg-white rounded-lg shadow-lg p-6 mb-6">
        <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 class="text-2xl font-bold text-gray-800">Planning Poker</h1>
            <p class="text-sm text-gray-600 mt-1">Room: {{ roomId }}</p>
          </div>

          <div class="flex flex-wrap gap-2">
            <button
              v-if="isHost"
              @click="revealVotes"
              :disabled="gameState.votesRevealed"
              class="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Reveal Votes
            </button>

            <button
              v-if="isHost"
              @click="resetVotes"
              class="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition"
            >
              Reset
            </button>

            <button
              @click="copyLink"
              class="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition"
            >
              Copy Link
            </button>
          </div>
        </div>

        <div v-if="gameState.votesRevealed && averageVote" class="mt-4 text-center">
          <p class="text-lg font-semibold text-gray-700">
            Average: <span class="text-blue-600 text-2xl">{{ averageVote }}</span>
          </p>
        </div>
      </div>

      <div class="bg-white rounded-lg shadow-lg p-6 mb-6">
        <h2 class="text-lg font-semibold text-gray-800 mb-4">Players ({{ gameState.players.length }})</h2>
        <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          <div
            v-for="player in gameState.players"
            :key="player.id"
            :class="[
              'rounded-lg p-3 flex items-center justify-between',
              player.isSpectator ? 'bg-gray-200' : 'bg-gray-50'
            ]"
          >
            <div class="flex-1 min-w-0">
              <div class="flex items-center gap-2">
                <p class="font-medium text-gray-800 truncate">{{ player.name }}</p>
                <span v-if="player.isSpectator" class="text-xs bg-gray-400 text-white px-2 py-0.5 rounded">👁</span>
              </div>
              <p v-if="gameState.votesRevealed && player.vote" class="text-2xl font-bold text-blue-600 mt-1">
                {{ player.vote }}
              </p>
            </div>
            <div v-if="!gameState.votesRevealed && player.vote && !player.isSpectator" class="text-green-600 text-xl">
              ✓
            </div>
          </div>
        </div>
      </div>

      <div v-if="!isSpectator" class="bg-white rounded-lg shadow-lg p-6">
        <h2 class="text-lg font-semibold text-gray-800 mb-4">Your Vote</h2>
        <div class="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-9 gap-3">
          <button
            v-for="card in votingCards"
            :key="card"
            @click="handleVote(card)"
            :disabled="gameState.votesRevealed"
            :class="[
              'aspect-[3/4] rounded-lg text-2xl font-bold transition-all',
              'hover:scale-105 active:scale-95',
              'disabled:cursor-not-allowed disabled:opacity-50',
              currentPlayerVote === card
                ? 'bg-blue-600 text-white shadow-lg ring-2 ring-blue-400'
                : 'bg-gradient-to-br from-white to-gray-50 text-gray-800 shadow-md hover:shadow-lg border border-gray-200'
            ]"
          >
            {{ card }}
          </button>
        </div>
      </div>

      <div v-else class="bg-yellow-50 border border-yellow-200 rounded-lg shadow-lg p-6">
        <h2 class="text-lg font-semibold text-yellow-800 mb-2">👁 Spectator Mode</h2>
        <p class="text-gray-700">You are watching this game but cannot vote.</p>
      </div>
    </div>
  </div>
</template>
