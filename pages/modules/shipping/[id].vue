<script setup lang="ts">
definePageMeta({ permission: 'module:shipping' });
const route = useRoute();
</script>

<template>
  <DocDetail base="shipping" :id="String(route.params.id)" qty-word="Набрано" contractor-label="Получатель" />
</template>
