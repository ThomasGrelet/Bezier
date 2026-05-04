// Global v-click-outside directive.
// Usage: <div v-click-outside="() => doSomething()">
// Fires on `mousedown` outside the element (matches the existing UX —
// a quick mousedown should commit "outside"-style closes immediately).
export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.directive('click-outside', {
    mounted(el, binding) {
      el._clickOutsideHandler = (ev) => {
        if (!el.contains(ev.target)) binding.value(ev)
      }
      document.addEventListener('mousedown', el._clickOutsideHandler)
    },
    unmounted(el) {
      document.removeEventListener('mousedown', el._clickOutsideHandler)
    },
  })
})
