<template>
  <div class="toast-stack">
    <transition-group name="toast">
      <div
        v-for="t in ui.toasts"
        :key="t.id"
        class="toast"
        :class="`toast-${t.type}`"
      >
        {{ t.msg }}
      </div>
    </transition-group>
  </div>
</template>

<script setup>
import { useUiStore } from '@/stores/useUiStore.js'

const ui = useUiStore()
</script>

<style scoped>
.toast-stack {
  position: absolute;
  bottom: 24px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column-reverse;
  gap: 8px;
  z-index: 100;
  pointer-events: none;
}
.toast {
  background: #1a1a1a;
  border: 1px solid #333;
  color: #ccc;
  padding: 8px 16px;
  border-radius: 6px;
  font-size: 13px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
  pointer-events: auto;
  white-space: nowrap;
}
.toast-success { border-color: #6C5CE7; color: #c4b5fd; }
.toast-error   { border-color: #ef4444; color: #fca5a5; }

.toast-enter-active, .toast-leave-active { transition: opacity 0.2s, transform 0.2s; }
.toast-enter-from { opacity: 0; transform: translateY(8px); }
.toast-leave-to   { opacity: 0; transform: translateY(-4px); }
</style>
