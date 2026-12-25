/** Hesap silme: cascade'e bağlı olmayan tablolar ve Redis izleri de gider, sistem görevleri kalır. */
import { beforeEach, expect, mock, test } from 'bun:test'
import { sahteDb } from '../test/sahte-db.js'

let db = sahteDb()
let silinen: string[] = []
const redis = {
  srem: async (k: string, u: string) => { silinen.push(`${k} ${u}`) },
  del: async (...k: string[]) => { silinen.push(...k) },
  scan: async (_i: string, _m: string, desen: string) => ['0', desen.startsWith('lb:closure') ? [desen.replace('*', '7')] : []],
}
mock.module('../clients/supabase.js', () => ({ supabase: { from: (t: string) => db.from(t), auth: { admin: { deleteUser: (id: string) => db.auth.admin.deleteUser(id) } } } }))
mock.module('../clients/redis.js', () => ({
  redis: null, redisSession: null,
  redisTry: async (fn: (r: unknown) => Promise<unknown>) => fn(redis), redisSessionTry: async (_f: unknown, y: unknown) => y,
}))
const { hesabiSil } = await import('./hesap-sil.js')

const TABLOLAR = ['chat_messages', 'student_memory', 'session_summaries', 'nudges', 'agent_tasks', 'user_mastery', 'roadmaps', 'question_states']
const SISTEM = '00000000-0000-0000-0000-000000000000'
beforeEach(() => {
  db = sahteDb(); silinen = []
  for (const t of TABLOLAR) db.tablolar[t] = [{ id: `${t}-u1`, user_id: 'u1' }, { id: 'sistem', user_id: SISTEM }]
})

test('sekiz tablo, hesap ve Redis anahtarları silinir; başkasının satırına dokunulmaz', async () => {
  await hesabiSil('u1')
  for (const t of TABLOLAR) expect(db.tablolar[t]).toEqual([{ id: 'sistem', user_id: SISTEM }])
  expect(db.silinenHesap).toBe('u1')
  expect(silinen).toEqual(expect.arrayContaining([
    'lb:active:compact u1', 'lb:desk:u1', 'lb:chatwin:u1', 'lb:affect:u1', 'lb:signals:u1', 'lb:lastseen:u1',
    'user:u1:context', 'yetki:kimlik:u1', 'agent:events:agent_tasks-u1', 'lb:closure:u1:7',
  ]))
})

test('bir tablo silinemezse hesap durur: kullanıcı yeniden deneyebilsin', async () => {
  db.bozuk.add('roadmaps')
  await expect(hesabiSil('u1')).rejects.toBeDefined()
  expect(db.silinenHesap).toBeNull()
})
