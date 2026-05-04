// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  modules: ['@pinia/nuxt'],
  // Flat component naming — `app/components/easing/EasingCard.vue` → <EasingCard>
  // (without `pathPrefix: false`, Nuxt would name it <EasingEasingCard>)
  components: [{ path: '~/components', pathPrefix: false }],
})
