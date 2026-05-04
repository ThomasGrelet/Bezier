<template>
  <button
    class="easing-trigger"
    :class="{ open }"
    @click="$emit('toggle')"
    :title="`Current: ${modelValue}`"
  >
    <svg class="easing-trigger-curve" viewBox="-2 -22 104 144" preserveAspectRatio="none">
      <path
        :d="EASING_CURVES[modelValue]"
        fill="none" stroke="currentColor"
        stroke-width="3" stroke-linecap="round" stroke-linejoin="round"
        vector-effect="non-scaling-stroke"
      />
    </svg>
    <span class="easing-trigger-name">{{ modelValue }}</span>
    <span class="easing-trigger-caret">▾</span>
  </button>
</template>

<script setup>
import { EASING_CURVES } from '@/utils/easingCurve.js'

defineProps({
  modelValue: { type: String,  required: true },
  open:       { type: Boolean, default: false },
})
defineEmits(['toggle'])
</script>

<style scoped>
.easing-trigger {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #1e1e1e;
  border: 1px solid #333;
  color: #ccc;
  padding: 4px 8px 4px 6px;
  border-radius: 5px;
  font-size: 12px;
  font-family: 'Courier New', monospace;
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s, color 0.15s;
}
.easing-trigger:hover { background: #2a2a2a; border-color: #555; color: #fff; }
.easing-trigger.open  { background: #2a1f5a; border-color: #6C5CE7; color: #c4b5fd; }
.easing-trigger-curve {
  width: 28px;
  height: 18px;
  flex-shrink: 0;
  color: #6C5CE7;
}
.easing-trigger-name { letter-spacing: 0.02em; }
.easing-trigger-caret { font-size: 9px; opacity: 0.6; }
</style>
