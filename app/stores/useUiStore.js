import { defineStore } from 'pinia'
import { ref } from 'vue'

// UI-shell state: toasts, popups, ephemeral overlays.
// Anything purely "UI display" lives here; domain state lives elsewhere.
export const useUiStore = defineStore('ui', () => {
  const toasts = ref([])
  let nextId = 1

  function showToast(msg, type = 'info') {
    const id = nextId++
    toasts.value.push({ id, msg, type })
    setTimeout(() => {
      toasts.value = toasts.value.filter(t => t.id !== id)
    }, 2200)
  }

  return { toasts, showToast }
})
