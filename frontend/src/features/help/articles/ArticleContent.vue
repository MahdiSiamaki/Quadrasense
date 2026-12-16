<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useArticles } from './words'
import { links, type ArticleId } from './index'
import Button from '@/design-system/Button.vue'
import Icon from '@/design-system/Icon.vue'

const props = defineProps<{ id: ArticleId; panel?: boolean }>()
defineEmits<{ related: [id: ArticleId] }>()
const { t } = useI18n()
const messages = useArticles()
const article = computed(() => messages.value[props.id])
</script>

<template>
  <article>
    <h2 v-if="!panel" class="mb-4 text-xl font-semibold">{{ article.title }}</h2>
    <p class="text-base text-pretty">{{ article.short }}</p>
    <section v-for="(text, key) in article.parts" :key="key" class="mt-5">
      <h3 class="text-base font-semibold">{{ t('helpPanel.' + key) }}</h3>
      <p class="mt-1.5 text-base leading-relaxed text-pretty text-[var(--c-text-secondary)]">{{ text }}</p>
    </section>
    <footer v-if="links[id].related.length" class="mt-6 border-t pt-4">
      <h3 class="text-xs font-medium text-[var(--c-text-muted)]">{{ t('helpPanel.related') }}</h3>
      <template v-for="other in links[id].related" :key="other">
        <Button v-if="panel" variant="link" @click="$emit('related', other)">{{ messages[other].title }}<Icon name="next" /></Button>
        <RouterLink v-else :to="'/help/' + other">{{ messages[other].title }}</RouterLink>
      </template>
    </footer>
  </article>
</template>
