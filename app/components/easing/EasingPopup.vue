<template>
  <Teleport to="body">
    <transition name="fade">
      <div v-if="open" class="easing-backdrop" @click="emit('close')" />
    </transition>
    <transition name="pop-center">
      <div
        v-if="open"
        class="easing-pop centered"
        role="dialog"
        aria-modal="true"
        aria-label="Choose easing"
        @click.stop
      >
        <header class="easing-pop-header">
          <span class="easing-pop-title">Easing</span>
          <button class="easing-pop-close" @click="emit('close')" aria-label="Close">×</button>
        </header>
        <div class="easing-grid">
          <EasingCard
            v-for="name in EASING_NAMES"
            :key="name"
            :name="name"
            :d-path="EASING_CURVES[name]"
            :active="modelValue === name"
            @select="onSelect"
          />
        </div>
      </div>
    </transition>
  </Teleport>
</template>

<script setup>
import { EASING_NAMES }  from '@/utils/easing.js'
import { EASING_CURVES } from '@/utils/easingCurve.js'
import EasingCard        from './EasingCard.vue'

const props = defineProps({
  open:        { type: Boolean, required: true },
  modelValue:  { type: String,  required: true },
})
const emit = defineEmits(['close', 'update:modelValue'])

function onSelect(name) {
  emit('update:modelValue', name)
  emit('close')
}
</script>

<style scoped>
.easing-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.55);
  backdrop-filter: blur(4px);
  z-index: 999;
}
.easing-pop {
  background: #161616;
  border: 1px solid #2a2a2a;
  border-radius: 10px;
  padding: 18px;
  width: 540px;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.easing-pop.centered {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 1000;
}
.easing-pop-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.easing-pop-title {
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #888;
}
.easing-pop-close {
  background: transparent;
  border: none;
  color: #666;
  font-size: 22px;
  width: 24px;
  height: 24px;
  border-radius: 4px;
  cursor: pointer;
  line-height: 1;
  transition: background 0.15s, color 0.15s;
}
.easing-pop-close:hover { background: #1f1f1f; color: #ccc; }

.easing-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
}

.fade-enter-active, .fade-leave-active { transition: opacity 0.18s ease; }
.fade-enter-from, .fade-leave-to       { opacity: 0; }

.pop-center-enter-active, .pop-center-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}
.pop-center-enter-from, .pop-center-leave-to {
  opacity: 0;
  transform: translate(-50%, -50%) scale(0.96);
}
.pop-center-enter-to, .pop-center-leave-from {
  opacity: 1;
  transform: translate(-50%, -50%) scale(1);
}
</style>
