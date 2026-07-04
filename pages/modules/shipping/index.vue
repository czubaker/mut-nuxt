<script setup lang="ts">
definePageMeta({ permission: 'module:shipping' });
</script>

<template>
  <DocList base="shipping" title="Отгрузка" icon="truck" empty-text="Заказов на отгрузку нет" />
</template>
