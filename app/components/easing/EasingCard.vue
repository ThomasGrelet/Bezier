<template>
  <button
    class="easing-card"
    :class="{ active }"
    @click="$emit('select', name)"
  >
    <svg class="easing-card-svg" viewBox="-4 -24 108 148" preserveAspectRatio="none">
      <g class="easing-card-grid">
        <line x1="0"   y1="0"   x2="100" y2="0"   />
        <line x1="0"   y1="50"  x2="100" y2="50"  />
        <line x1="0"   y1="100" x2="100" y2="100" />
        <line x1="0"   y1="0"   x2="0"   y2="100" />
        <line x1="50"  y1="0"   x2="50"  y2="100" />
        <line x1="100" y1="0"   x2="100" y2="100" />
      </g>
      <path
        :d="dPath" fill="none" stroke="currentColor"
        stroke-width="3" stroke-linecap="round" stroke-linejoin="round"
        vector-effect="non-scaling-stroke"
      />
      <circle class="easing-card-dot" r="4" fill="#6C5CE7">
        <animateMotion :path="dPath" dur="1.4s" repeatCount="indefinite" rotate="auto" />
      </circle>
    </svg>
    <span class="easing-card-name">{{ name }}</span>
  </button>
</template>

<script setup>
defineProps({
  name:   { type: String,  required: true },
  dPath:  { type: String,  required: true },
  active: { type: Boolean, default: false },
})
defineEmits(['select'])
</script>

<style scoped>
.easing-card {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 6px;
  padding: 8px;
  background: #1a1a1a;
  border: 1px solid #2a2a2a;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s, transform 0.1s;
  color: #888;
  font-family: inherit;
}
.easing-card:hover  { background: #232323; border-color: #444; color: #ccc; }
.easing-card:active { transform: scale(0.98); }
.easing-card.active {
  background: #2a1f5a;
  border-color: #6C5CE7;
  color: #c4b5fd;
}
.easing-card.active .easing-card-svg { color: #c4b5fd; }

.easing-card-svg {
  width: 100%;
  aspect-ratio: 1;
  display: block;
  color: #6C5CE7;
  overflow: visible;
}
.easing-card-grid line {
  stroke: #2a2a2a;
  stroke-width: 1;
  vector-effect: non-scaling-stroke;
}
.easing-card-dot {
  opacity: 0;
  transition: opacity 0.15s;
}
.easing-card:hover .easing-card-dot { opacity: 1; }

.easing-card-name {
  font-family: 'Courier New', monospace;
  font-size: 10px;
  letter-spacing: 0.02em;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
