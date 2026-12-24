<script setup>
import { useRoute } from 'vue-router'
import AccountSheet from '@/components/account/AccountSheet.vue'
import InlineAlert from '@/components/account/InlineAlert.vue'
import PasswordField from '@/components/account/PasswordField.vue'
import AppButton from '@/components/ui/AppButton.vue'
import FormField from '@/components/ui/FormField.vue'
import { checkEmail, inFieldWords, only } from '@/components/account/credentials'
import { useForm } from '@/composables/useForm'
import { tooLong } from '@/lib/tooLong'
import { useSession } from '@/composables/useSession'

const route = useRoute()
const { register } = useSession()
const { values, errors, message, saving, form, submit } = useForm(
  { name: '', email: '', password: '' },
  {
    check: (v) =>
      only({
        name: v.name.trim() ? tooLong(v.name, 50) : '請填名字',
        email: checkEmail(v.email) || tooLong(v.email, 254),
        password:
          v.password.length < 8
            ? '密碼至少要 8 個字'
            : v.password.length > 128
              ? `密碼最多 128 個字，現在有 ${v.password.length} 個`
              : '',
      }),
    send: (v) => register({ ...v }),
    onError: (e) => {
      const said = inFieldWords(e)
      return e.code === 'EMAIL_TAKEN' ? { fields: { email: said.message }, message: '' } : said
    },
  },
)
</script>

<template>
  <AccountSheet title="註冊" :owner="values.name" strip>
    <template #note>寫上名字，這本圖鑑就是你的。每個名字印出來的山都不一樣。</template>
    <p class="mb-6 bg-huang px-4 py-3 leading-snug">
      這是作品展示。電子郵件不用是真的，也不要用你平常的密碼。
    </p>
    <form ref="form" novalidate class="grid gap-5" @submit.prevent="submit">
      <InlineAlert :message="message" class="empty:hidden" />
      <FormField v-model="values.name" label="名字" autocomplete="name" :error="errors.name" />
      <FormField
        v-model="values.email"
        label="電子郵件"
        type="email"
        autocomplete="username"
        :error="errors.email"
      />
      <PasswordField
        v-model="values.password"
        autocomplete="new-password"
        :hint="errors.password ? '' : '至少 8 個字'"
        :error="errors.password"
      />
      <AppButton type="submit" block :loading="saving">{{ saving ? '註冊中' : '註冊' }}</AppButton>
    </form>
    <p class="mt-8 border-t border-mo pt-4">
      已經有帳號？<RouterLink
        :to="{ name: 'login', query: route.query }"
        class="link inline-flex min-h-11 items-center"
        >登入</RouterLink
      >
    </p>
  </AccountSheet>
</template>
