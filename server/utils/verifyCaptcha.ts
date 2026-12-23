const MAX_ATTEMPTS = 5
const CAPTCHA_TTL = 60 * 10

export async function verifyCaptcha(
    email: string,
    userProvidedCode: string,
    type: 'register' | 'forgot' | 'reset'
): Promise<boolean> {
    const storage = useStorage('redis')
    const codeKey = `captcha:${type}:${email}`
    const attemptsKey = `captcha:attempts:${type}:${email}`

    const storedCode = await storage.getItem<string>(codeKey)
    if (!storedCode) {
        return false
    }

    const attempts = (await storage.getItem<number>(attemptsKey)) ?? 0
    if (attempts >= MAX_ATTEMPTS) {
        await storage.removeItem(codeKey)
        await storage.removeItem(attemptsKey)
        return false
    }

    if (storedCode !== userProvidedCode) {
        await storage.setItem(attemptsKey, attempts + 1, {ttl: CAPTCHA_TTL})
        return false
    }

    await storage.removeItem(codeKey)
    await storage.removeItem(attemptsKey)
    return true
}
