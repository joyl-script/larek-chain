// Выгружает сессию OpenCode в читаемый markdown-транскрипт.
// Использование: node scripts/export-history.mjs <session-id> [output.md]
// Требует установленный CLI `opencode` в PATH.
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { userInfo } from 'node:os'

const sessionId = process.argv[2]
const outFile = process.argv[3] ?? 'docs/ai-session.md'
if (!sessionId) {
  console.error('Укажите id сессии: node scripts/export-history.mjs ses_...')
  process.exit(1)
}

const raw = execFileSync('opencode', ['session', 'export', sessionId], {
  encoding: 'utf8',
  maxBuffer: 64 * 1024 * 1024,
  shell: process.platform === 'win32',
})
const data = JSON.parse(raw)

// Убираем домашний каталог пользователя, адреса и прочие персональные данные.
const cut = (value) =>
  String(value)
    .replace(/[A-Za-z]:\\+Users\\+[^\\\s"']+/g, 'C:\\Users\\<user>')
    .replace(/[A-Za-z]:\\+Users\\+[^\\/\s"']+/g, 'C:\\Users\\<user>')
    .replace(/[A-Za-z]:\/+Users\/+[^/\s"']+/g, 'C:/Users/<user>')
    .replace(/\/Users\/[^/\s"']+/g, '/Users/<user>')
    .replace(/\/home\/[^/\s"']+/g, '/home/<user>')
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '<email>')
    .replace(/(^|\n)\s*(name|email)=[^\n]*/g, '$1$2=<redacted>')

const truncate = (text, limit) => {
  const clean = cut(text).replace(/\r/g, '').trim()
  return clean.length > limit ? `${clean.slice(0, limit)}… (обрезано)` : clean
}

const lines = []
lines.push(`# Лог сессии OpenCode`)
lines.push('')
lines.push(`- Сессия: \`${data.info.id}\``)
lines.push(`- Агент: \`${data.info.agent}\``)
lines.push(`- Модель: \`${data.info.model.providerID}/${data.info.model.id}\``)
lines.push(`- Сообщений: ${data.messages.length}`)
lines.push('')
lines.push(
  '> Это сокращённый читаемый транскрипт: тексты сообщений, вызовы инструментов и короткие фрагменты результатов. Рассуждения модели и персональные данные не публикуются. Полный JSON можно получить командой `opencode session export ' +
    data.info.id +
    '`.',
)
lines.push('')

for (const message of data.messages) {
  if (message.type === 'compaction') {
    lines.push('---')
    lines.push('### ⚙️ Автосжатие контекста')
    lines.push('')
    lines.push('История была автоматически сжата, чтобы продолжить работу.')
    lines.push('')
    continue
  }

  if (message.type === 'user') {
    lines.push('---')
    lines.push('## 👤 Пользователь')
    lines.push('')
    lines.push(truncate(message.text ?? '', 4000))
    lines.push('')
    continue
  }

  if (message.type !== 'assistant') continue

  lines.push('## 🤖 Ассистент')
  lines.push('')

  for (const part of message.content ?? []) {
    if (part.type === 'reasoning') {
      // Рассуждения не публикуем: там бывают личные детали и черновые мысли.
      continue
    }

    if (part.type === 'text') {
      const text = truncate(part.text ?? '', 6000)
      if (text) {
        lines.push(text)
        lines.push('')
      }
      continue
    }

    if (part.type === 'tool') {
      const input = truncate(JSON.stringify(part.state?.input ?? {}), 700)
      lines.push(`\`🔧 ${part.name}\` ${input}`)
      lines.push('')
      const content = part.state?.content
      if (Array.isArray(content)) {
        for (const item of content) {
          if (item?.type === 'text' && item.text) {
            lines.push('```text')
            lines.push(truncate(item.text, 500))
            lines.push('```')
            lines.push('')
          }
        }
      } else if (part.state?.status === 'error' && part.state?.error) {
        lines.push('```text')
        lines.push(truncate(part.state.error, 500))
        lines.push('```')
        lines.push('')
      }
    }
  }
}

const readGit = (key) => {
  try {
    return execFileSync('git', ['config', '--global', '--get', key], { encoding: 'utf8' }).trim()
  } catch {
    return ''
  }
}

// Финальная зачистка: имя пользователя ОС и git-идентичность не должны попасть
// в публичный лог, даже если они встречаются внутри путей, кода или текста.
const personal = [readGit('user.email'), readGit('user.name'), userInfo().username]
  .filter((value) => value && value.length > 2)
  .sort((a, b) => b.length - a.length)

let text = lines.join('\n')
for (const value of personal) {
  const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  text = text.replace(new RegExp(escaped, 'gi'), '<redacted>')
}

writeFileSync(outFile, `${text}\n`, 'utf8')

const left = [userInfo().username, ...personal].filter((value) => value && text.includes(value))
console.log(`saved ${outFile}: ${text.length} chars, ${data.messages.length} messages`)
console.log(left.length === 0 ? 'персональные данные вычищены' : `ВНИМАНИЕ: остались: ${left.join(', ')}`)
