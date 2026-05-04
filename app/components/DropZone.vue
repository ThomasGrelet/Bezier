<template>
  <div
    class="drop-zone"
    :class="{ over: isDragging }"
    @dragenter.prevent="isDragging = true"
    @dragover.prevent="isDragging = true"
    @dragleave.prevent="isDragging = false"
    @drop.prevent="onDrop"
  >
    <input
      ref="fileInput"
      type="file"
      accept=".svg"
      class="sr-only"
      @change="onFileChange"
    />
    <div class="drop-inner">
      <svg class="drop-icon" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="32" cy="32" r="30" stroke="currentColor" stroke-width="1.5"/>
        <path d="M32 42V24M24 32l8-8 8 8" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M20 46h24" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
      </svg>
      <p class="drop-title">Drop your SVG file here</p>
      <p class="drop-sub">or</p>
      <button class="drop-btn" @click="fileInput.click()">Browse file</button>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'

const emit       = defineEmits(['file'])
const fileInput  = ref(null)
const isDragging = ref(false)

function onDrop(e) {
  isDragging.value = false
  const file = e.dataTransfer?.files[0]
  if (file) emit('file', file)
}

function onFileChange(e) {
  const file = e.target.files[0]
  if (file) emit('file', file)
}
</script>

<style scoped>
.drop-zone {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 40px;
  border: 1.5px dashed #ccc;
  border-radius: 16px;
  cursor: pointer;
  transition: border-color 0.18s, background 0.18s;
  background: white;
}
.drop-zone.over {
  border-color: #6C5CE7;
  background: #f3f1ff;
}
.drop-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  color: #999;
  user-select: none;
}
.drop-icon {
  width: 56px;
  height: 56px;
  color: #bbb;
  margin-bottom: 4px;
}
.drop-zone.over .drop-icon { color: #6C5CE7; }
.drop-title {
  font-size: 17px;
  font-weight: 500;
  color: #333;
}
.drop-sub { font-size: 13px; color: #bbb; }
.drop-btn {
  margin-top: 4px;
  padding: 8px 28px;
  background: #6C5CE7;
  color: white;
  border: none;
  border-radius: 7px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.15s;
}
.drop-btn:hover { background: #5a4de0; }

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}
</style>
