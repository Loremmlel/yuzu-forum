import {UserModel} from "~/server/models/user";

const DAILY_REWARD_LIMIT = 20
const REWARD_TTL = 24 * 60 * 60

export async function awardDailyPoints(uid: number, amount: number) {
    if (!Number.isSafeInteger(uid) || uid <= 0 || amount <= 0) {
        return 0
    }
    const storage = useStorage('redis')
    const day = new Date().toISOString().slice(0, 10)
    const key = `point:daily:reward:${uid}:${day}`
    const current = (await storage.getItem<number>(key)) ?? 0
    if (current >= DAILY_REWARD_LIMIT) {
        return 0
    }
    const granted = Math.min(amount, DAILY_REWARD_LIMIT - current)
    await storage.setItem(key, current + granted, {ttl: REWARD_TTL})
    await UserModel.updateOne({uid}, {$inc: {point: granted}})
    return granted
}
