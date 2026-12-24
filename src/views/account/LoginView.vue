<script setup>
import { useRoute } from 'vue-router'
import AccountSheet from '@/components/account/AccountSheet.vue'
import InlineAlert from '@/components/account/InlineAlert.vue'
import PasswordField from '@/components/account/PasswordField.vue'
import AppButton from '@/components/ui/AppButton.vue'
import FormField from '@/components/ui/FormField.vue'
import { checkEmail, inFieldWords, only } from '@/components/account/credentials'
import { useForm } from '@/composables/useForm'
import { useSession } from '@/composables/useSession'
import { useAuthStore } from '@/stores/auth'
import { usePendingStore } from '@/stores/pending'

const route = useRoute()
const auth = useAuthStore()
const pending = usePendingStore()
const { login } = useSession()
const { values, errors, message, saving, form, submit } = useForm(
  { email: '', password: '' },
  {
    check: (v) => only({ email: checkEmail(v.email), password: v.password ? '' : '請填密碼' }),
    send: (v) => login({ ...v }),
    onError: inFieldWords,
  },
)
</script>

<template>
  <AccountSheet title="登入" owner="豆譜">
    <template #note>{{
      auth.expired ? '登入已過期，再登入一次就能繼續。' : '翻回你上次看的那一頁。'
    }}</template>
    <form ref="form" novalidate class="grid gap-5" @submit.prevent="submit">
      <InlineAlert :message="message" class="empty:hidden" />
      <FormField
        v-model="values.email"
        label="電子郵件"
        type="email"
        autocomplete="username"
        maxlength="254"
        :error="errors.email"
      />
      <PasswordField v-model="values.password" autocomplete="current-password" :error="errors.password" />
      <AppButton type="submit" block :loading="saving">{{ saving ? '登入中' : '登入' }}</AppButton>
    </form>
    <p class="mt-8 border-t border-mo pt-4">
      第一次來？<RouterLink
        v-if="!pending.item"
        :to="{ name: 'register', query: route.query }"
        class="link inline-flex min-h-11 items-center"
        >註冊新帳號</RouterLink
      ><template v-else>先註冊，豆子一樣會放進購物車。</template>
    </p>
    <AppButton
      v-if="pending.item"
      variant="line"
      block
      class="mt-3"
      :to="{ name: 'register', query: route.query }"
      >註冊新帳號</AppButton
    >
  </AccountSheet>
</template>
