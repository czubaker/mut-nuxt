<script setup lang="ts">
definePageMeta({ permission: 'module:receiving' });
const route = useRoute();
</script>

<template>
  <DocDetail base="receiving" :id="String(route.params.id)" qty-word="Принято" contractor-label="Поставщик" />
</template>
