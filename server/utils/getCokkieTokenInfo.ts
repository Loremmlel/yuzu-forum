import {H3Event} from 'h3'
import jwt from 'jsonwebtoken'
import type {YzForumPayload} from '~/types/utils/jwt'
import {UserModel} from '~/server/models/user'

const config = useRuntimeConfig()

export async function getCookieTokenInfo(event: H3Event) {
    // cookie的键名要统一...,不然无限跳转了
    const refreshToken = getCookie(event, 'yzforum-refresh-token')
    if (!refreshToken) {
        return null
    }
    try {
        const payload = jwt.verify(
            refreshToken,
            config.JWT_SECRET
        ) as YzForumPayload
        const redisToken = await useStorage('redis').getItem<string>(`refreshToken:${payload.uid}`)
        if (!redisToken || redisToken !== refreshToken) {
            return null
        }
        const user = await UserModel.findOne({uid: payload.uid}, {status: 1}).lean()
        if (!user || user.status !== 0) {
            return null
        }
        return payload
    } catch (err) {
        return null
    }
}