<template>
  <transition name="fade">
    <div v-if="visible" class="rec-overlay">
      <div class="rec-box">
        <div class="rec-dot" />
        <span class="rec-label">Rendering video… {{ progress }}%</span>
        <div class="rec-bar"><div class="rec-fill" :style="{ width: progress + '%' }" /></div>
      </div>
    </div>
  </transition>
</template>

<script setup>
defineProps({
  visible:  { type: Boolean, required: true },
  progress: { type: Number,  default: 0 },
})
</script>

<style scoped>
.rec-overlay {
  position: absolute;
  inset: 0;
  background: rgba(0,0,0,0.65);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10;
}
.rec-box {
  background: #111;
  border: 1px solid #333;
  border-radius: 12px;
  padding: 28px 40px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  min-width: 280px;
}
.rec-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #ef4444;
  animation: pulse 1s ease-in-out infinite;
}
@keyframes pulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50%       { opacity: 0.4; transform: scale(0.7); }
}
.rec-label {
  font-size: 14px;
  color: #ccc;
  letter-spacing: 0.04em;
}
.rec-bar {
  width: 100%;
  height: 4px;
  background: #2a2a2a;
  border-radius: 2px;
  overflow: hidden;
}
.rec-fill {
  height: 100%;
  background: #6C5CE7;
  border-radius: 2px;
  transition: width 0.1s linear;
}

.fade-enter-active, .fade-leave-active { transition: opacity 0.2s; }
.fade-enter-from, .fade-leave-to       { opacity: 0; }
</style>
