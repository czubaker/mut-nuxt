<template>
  <div class="empty-state card">
    <Icon name="shield" :size="34" />
    <h2>Доступ запрещён</h2>
    <p>У вас нет прав на эту страницу.</p>
    <button class="btn btn-primary" @click="navigateTo('/')">
      <Icon name="arrow-left" /> На главную
    </button>
  </div>
</template>
