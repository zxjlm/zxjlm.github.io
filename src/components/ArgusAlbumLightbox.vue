<script setup lang="ts">
import type { ArgusAlbumPhoto } from '../types/albums'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { albumDate } from '../lib/album-dates'

const props = defineProps<{
  photos: ArgusAlbumPhoto[]
  activeIndex: number
}>()

const emit = defineEmits<{
  close: []
  update: [index: number]
}>()

const isOpen = computed(() => props.activeIndex >= 0 && props.activeIndex < props.photos.length)
const photo = computed(() => isOpen.value ? props.photos[props.activeIndex] : null)
const dialog = ref<HTMLElement | null>(null)
const mounted = ref(false)
const videoLoadFailed = ref(false)
const imageAttempt = ref(0)
const imageRequest = ref(0)
const imageState = ref<'loading' | 'ready' | 'timeout' | 'error'>('loading')
const thumbnailReady = ref(false)
const imageSource = computed(() => imageAttempt.value === 0 ? photo.value?.previewPath : photo.value?.thumbnailPath)
const failedImage = computed(() => imageAttempt.value > 1)
const imageKey = computed(() => `${photo.value?.id}:${imageAttempt.value}:${imageRequest.value}`)
const isImageMode = computed(() => photo.value && (!photo.value.livePhoto || videoLoadFailed.value))
const imageMessage = computed(() => {
  if (imageState.value === 'timeout') return '照片加载时间较长，可以重试或切换下一张。'
  if (imageState.value === 'error') return '照片暂时无法加载，请重试或切换下一张。'
  if (imageState.value === 'ready') return '当前显示缩略图，可重试加载高清照片。'
  return imageAttempt.value ? '正在尝试加载缩略图…' : '正在加载照片…'
})
let imageTimer: ReturnType<typeof setTimeout> | undefined
let shell: HTMLElement | null = null
let previousFocusedElement: HTMLElement | null = null

const imageStyle = computed(() => {
  const current = photo.value
  if (!current?.width || !current.height)
    return {}

  return {
    aspectRatio: `${current.width} / ${current.height}`,
  }
})

const metadata = computed(() => {
  const current = photo.value
  if (!current)
    return []

  return [
    ['拍摄日期', albumDate(current.capturedAt)],
    ['Place', current.city],
    ['Camera', current.camera],
    ['Lens', current.lens],
    ['Focal length', current.focalLength],
    ['Aperture', current.aperture],
    ['Shutter', current.shutterSpeed],
    ['ISO', current.iso],
    ['Live Photo', current.livePhoto?.durationMs ? `${(current.livePhoto.durationMs / 1000).toFixed(1)}s` : current.livePhoto ? 'Available' : ''],
    ['Tags', current.tags.join(', ')],
  ].filter((item): item is [string, string] => Boolean(item[1]))
})

function previous() {
  if (!props.photos.length)
    return
  emit('update', (props.activeIndex - 1 + props.photos.length) % props.photos.length)
}

function next() {
  if (!props.photos.length)
    return
  emit('update', (props.activeIndex + 1) % props.photos.length)
}

function onMediaError(event: Event, kind: 'video' | 'image') {
  if (kind === 'image' && !isCurrentImage(event)) return
  const hadFocus = document.activeElement === event.currentTarget
  if (kind === 'video') {
    videoLoadFailed.value = true
  } else if (imageAttempt.value === 0 && photo.value?.previewPath !== photo.value?.thumbnailPath) {
    imageAttempt.value = 1
  } else {
    imageAttempt.value = 2
  }
  if (hadFocus) nextTick(() => dialog.value?.querySelector<HTMLElement>('.argus-lightbox__close')?.focus())
}

function clearImageTimer() {
  if (imageTimer !== undefined) clearTimeout(imageTimer)
  imageTimer = undefined
}

function isCurrentImage(event: Event) {
  return (event.currentTarget as HTMLImageElement).dataset.request === imageKey.value
}

function onImageLoad(event: Event) {
  if (!isCurrentImage(event)) return
  clearImageTimer()
  imageState.value = 'ready'
}

function retryImage() {
  // The retry control disappears during loading; keep keyboard focus in the dialog.
  dialog.value?.querySelector<HTMLElement>('.argus-lightbox__close')?.focus()
  imageAttempt.value = 0
  imageRequest.value++
}

function onKeydown(event: KeyboardEvent) {
  if (!isOpen.value)
    return

  switch (event.key) {
    case 'Escape':
      event.preventDefault()
      emit('close')
      break
    case 'ArrowLeft':
      if (event.target instanceof HTMLVideoElement) break
      event.preventDefault()
      previous()
      break
    case 'ArrowRight':
      if (event.target instanceof HTMLVideoElement) break
      event.preventDefault()
      next()
      break
    case 'Tab':
      trapFocus(event)
      break
  }
}

function syncBodyClass(open: boolean) {
  if (typeof document === 'undefined')
    return

  document.body.classList.toggle('argus-lightbox-open', open)
}

function getFocusableElements() {
  return Array.from(
    dialog.value?.querySelectorAll<HTMLElement>(
      'button, [href], video[controls], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    ) ?? [],
  ).filter(element => !element.hasAttribute('disabled') && element.tabIndex >= 0)
}

function restoreFocus() {
  if (typeof document === 'undefined')
    return

  previousFocusedElement?.focus()
  previousFocusedElement = null
}

function syncFocus(open: boolean) {
  if (typeof document === 'undefined')
    return

  if (open) {
    previousFocusedElement = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null
    shell = document.querySelector<HTMLElement>('.field-shell')
    if (shell) shell.inert = true

    nextTick(() => {
      if (!isOpen.value)
        return

      const focusTarget = getFocusableElements()[0] ?? dialog.value
      focusTarget?.focus()
    })

    return
  }

  if (shell) shell.inert = false
  shell = null
  restoreFocus()
}

function trapFocus(event: KeyboardEvent) {
  if (typeof document === 'undefined')
    return

  const focusableElements = getFocusableElements()
  const firstElement = focusableElements[0]
  const lastElement = focusableElements[focusableElements.length - 1]
  const activeElement = document.activeElement

  if (!firstElement || !lastElement) {
    event.preventDefault()
    dialog.value?.focus()
    return
  }

  if (!dialog.value?.contains(activeElement)) {
    event.preventDefault()
    if (event.shiftKey)
      lastElement.focus()
    else
      firstElement.focus()
    return
  }

  if (event.shiftKey && activeElement === firstElement) {
    event.preventDefault()
    lastElement.focus()
    return
  }

  if (!event.shiftKey && activeElement === lastElement) {
    event.preventDefault()
    firstElement.focus()
  }
}

watch(isOpen, syncBodyClass)
watch(isOpen, syncFocus)
watch(photo, () => {
  videoLoadFailed.value = false
  imageAttempt.value = 0
  thumbnailReady.value = false
}, { flush: 'sync' })
watch([photo, imageAttempt, imageRequest, videoLoadFailed], (_value, _previous, onCleanup) => {
  clearImageTimer()
  imageState.value = failedImage.value ? 'error' : 'loading'
  if (isImageMode.value && !failedImage.value) {
    imageTimer = setTimeout(() => { imageState.value = 'timeout' }, 12000)
  }
  onCleanup(clearImageTimer)
})

onMounted(() => {
  mounted.value = true
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  clearImageTimer()
  if (isOpen.value)
    syncFocus(false)
  if (typeof document !== 'undefined')
    document.body.classList.remove('argus-lightbox-open')
  if (typeof window !== 'undefined')
    window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <Teleport v-if="mounted" to="body">
    <div
      v-if="photo"
      ref="dialog"
      class="argus-lightbox"
      role="dialog"
      aria-modal="true"
      aria-label="照片预览"
      tabindex="-1"
    >
      <button class="argus-lightbox__backdrop" type="button" tabindex="-1" aria-label="关闭照片预览" @click="emit('close')" />

      <figure class="argus-lightbox__figure">
        <button class="argus-lightbox__close" type="button" aria-label="关闭照片预览" @click="emit('close')">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m6 6 12 12M18 6 6 18" />
          </svg>
        </button>

        <div class="argus-lightbox__image">
          <div class="argus-lightbox__image-frame" :style="imageStyle" :aria-busy="Boolean(isImageMode && imageState === 'loading')">
            <img
              v-if="isImageMode && photo.thumbnailPath"
              :key="photo.id"
              class="argus-lightbox__thumbnail"
              :class="{ 'argus-lightbox__thumbnail--ready': thumbnailReady }"
              :src="photo.thumbnailPath"
              alt=""
              aria-hidden="true"
              @load="thumbnailReady = true"
              @error="thumbnailReady = false"
            >
            <video
              v-if="photo.livePhoto && !videoLoadFailed"
              :key="photo.id"
              class="argus-lightbox__video"
              :src="photo.livePhoto.videoPath"
              :poster="photo.previewPath"
              :width="photo.width"
              :height="photo.height"
              controls
              playsinline
              preload="metadata"
              :aria-label="`${photo.originalFilename || 'Album photo'} 的实况照片`"
              @error="onMediaError($event, 'video')"
            />
            <img
              v-else-if="!failedImage"
              :key="imageKey"
              :data-request="imageKey"
              class="argus-lightbox__photo"
              :class="{ 'argus-lightbox__photo--ready': imageState === 'ready' }"
              :src="imageSource"
              :alt="photo.originalFilename || '照片'"
              @load="onImageLoad"
              @error="onMediaError($event, 'image')"
              :width="photo.width"
              :height="photo.height"
            >
          </div>
          <div v-if="isImageMode && (imageState !== 'ready' || imageAttempt > 0)" class="argus-lightbox__feedback">
            <p role="status">{{ imageMessage }}</p>
            <button v-if="imageState === 'timeout' || imageState === 'error' || (imageState === 'ready' && imageAttempt > 0)" class="argus-lightbox__retry" type="button" @click="retryImage">重试加载照片</button>
          </div>
        </div>

        <figcaption class="argus-lightbox__caption">
          <p class="argus-lightbox__eyebrow">
            Field note
          </p>

          <p v-if="photo.journalExcerpt" class="argus-lightbox__excerpt">
            {{ photo.journalExcerpt }}
          </p>

          <dl v-if="metadata.length" class="argus-lightbox__meta">
            <template v-for="[label, value] in metadata" :key="label">
              <dt>{{ label }}</dt>
              <dd>{{ value }}</dd>
            </template>
          </dl>
        </figcaption>

        <button v-if="photos.length > 1" class="argus-lightbox__nav argus-lightbox__nav--prev" type="button" aria-label="上一张照片" @click="previous">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 18 9 12l6-6" />
          </svg>
        </button>
        <button v-if="photos.length > 1" class="argus-lightbox__nav argus-lightbox__nav--next" type="button" aria-label="下一张照片" @click="next">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m9 18 6-6-6-6" />
          </svg>
        </button>
      </figure>
    </div>
  </Teleport>
</template>
