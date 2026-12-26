import { routedText } from '../lib/model-router.js'
import { buildPlan, type Plan } from '../lib/planner.js'
import { PUSULA_BRIEF_SYSTEM } from '../persona/pusula.charter.js'
import { kalanlariDagit, planOku, suruyorMu } from '../lib/secim-plan.js'
import { upsertBrief } from './katip.js'
import { todayISO } from '../lib/gamification.js'
import { logger } from '../utils/logger.js'
import type { AgentTask } from './bus.js'

/**
 * PUSULA — stratejist (§2.3). ESKİ 8-turlu LLM tool-loop ÖLDÜ:
 * plan artık deterministik optimizer'da (lib/planner.ts) kurulur — tekrarlanabilir,
 * ücretsiz-bütçe dostu. TEK LLM çağrısı planı Kaptan'ın masasına anlatıya çevirir.
 */

export type PusulaResult = { summary: string; turns: number }

/**
 * Planı kurar ve Koç'a anlatır. Süren seçmeli plan SİLİNMEZ, yalnız kalanı yeniden dağıtılır:
 * bu yol teşhis ve sohbetten de tetiklenir, öğrencinin kendi kurduğu plan arkasından değişmemeli.
 */
export async function runPusula(userId: string, sinavTarihi?: string): Promise<PusulaResult> {
  const onceki = await planOku(userId)
  const plan = suruyorMu(onceki) ? await kalanlariDagit(userId, onceki!, sinavTarihi) : await buildPlan(userId, sinavTarihi)
  return { summary: await kocaAnlat(userId, plan), turns: 1 }
}

export async function kocaAnlat(userId: string, plan: Plan): Promise<string> {
  const brief = await annotatePlan(plan).catch((err) => {
    logger.warn({ err }, 'plan anlatımı üretilemedi — deterministik özet kullanılıyor')
    return deterministicBrief(plan)
  })
  await upsertBrief(userId, 'pusula', brief)
  logger.info({ userId, days: plan.days.length }, 'Pusula planı kuruldu')
  return brief
}

const bugunku = (plan: Plan) => plan.days.find((d) => d.day === todayISO()) ?? plan.days[0]

/** Atölye `plan` görev işleyicisi. */
export async function runPlanTask(task: AgentTask): Promise<unknown> {
  const result = await runPusula(task.userId)
  return { summary: result.summary }
}

/** Tek anlatım çağrısı: yapısal plan → Kaptan'ın metabolize edeceği kompakt brief (≤300 token). */
async function annotatePlan(plan: Plan): Promise<string> {
  const today = bugunku(plan)
  const compact = {
    bugun: today?.blocks.map((b) => `${b.kind}:${b.title}(${b.count}s/${b.difficulty})`) ?? [],
    notlar: today?.tactic_notes ?? [],
    hafta: plan.days.length,
    girdiler: plan.inputs.tarif ? { ogrencininKendiPlani: (plan.inputs.tarif as { ad: string; bitis: string }) } : plan.inputs,
  }
  const text = await routedText('fast', {
    temperature: 0.4,
    max_tokens: 300,
    messages: [
      { role: 'system', content: PUSULA_BRIEF_SYSTEM }, // → persona/pusula.charter.ts
      { role: 'user', content: JSON.stringify(compact) },
    ],
  }, { priority: 'P1' })
  return text.trim() || deterministicBrief(plan)
}

function deterministicBrief(plan: Plan): string {
  const today = bugunku(plan)
  if (!today || today.blocks.length === 0) return 'Bugün için planlanmış blok yok — önce tanışma testi gerekli.'
  // ⚠️ Bu metin Kaptan'ın masasına girer, yani öğrencinin duyacağı cümlenin hammaddesidir:
  // buraya yazılan teknik terim üç durak sonra öğrenciye "SRS destesi" diye geri döner.
  // `kind` iç sözleşme, gösterilen ad Türkçe (aynı ayrım lib/planner.ts'te de yapıldı).
  const lines = today.blocks.map(
    (b, i) => `${i + 1}. ${b.kind === 'srs' ? 'Tekrar destesi' : b.title} — ${b.count} soru (${b.difficulty})`,
  )
  return `Bugünün rotası:\n${lines.join('\n')}${today.tactic_notes.length ? `\nNot: ${today.tactic_notes.join(' ')}` : ''}`
}
