import sharp from "sharp";
import {checkBufferSize} from "~/server/utils/checkBufferSize";
import {UserModel} from "~/server/models/user";
import {ErrorCode} from "~/code&message/errorCode";
import path from "node:path";

async function resizeUserAvatar(name: string, avatar: Buffer, uid: number) {
    const encodedAvatar = await sharp(avatar)
        .webp({quality: 82})
        .toBuffer()
    if (!checkBufferSize(encodedAvatar, 1.0)) {
        return ErrorCode.CompressedImageSizeExceeded
    }
    const miniAvatar = await sharp(encodedAvatar)
        .resize(100, 100, {
            fit: 'contain',
            background: {r: 0, g: 0, b: 0, alpha: 0}
        })
        .webp({quality: 78})
        .toBuffer()
    if (!checkBufferSize(miniAvatar, 1.0)) {
        return ErrorCode.CompressedImageSizeExceeded
    }
    const miniAvatarName = `${name}-100`
    const bucketName = `image/avatar/user_${uid}`
    const avatarUrl = await saveImage(encodedAvatar, bucketName, `${name}.webp`)
    if (!avatarUrl) {
        return ErrorCode.CompressedImageSizeExceeded
    }
    const miniAvatarUrl = await saveImage(miniAvatar, bucketName, `${miniAvatarName}.webp`)
    if (!miniAvatarUrl) {
        return ErrorCode.CompressedImageSizeExceeded
    }
    return {
        avatarUrl,
        miniAvatarUrl
    }
}

export default defineEventHandler(async (event) => {
    const userInfo = await getCookieTokenInfo(event)
    if (!userInfo) {
        return yuzuError(event, ErrorCode.LoginExpired, 205)
    }

    const contentLength = Number(getHeader(event, 'content-length') ?? 0)
    if (Number.isFinite(contentLength) && contentLength > 11 * 1024 * 1024) {
        return yuzuError(event, ErrorCode.ImageSizeExceeded)
    }

    const avatarFile = await readMultipartFormData(event)
    const avatarData = avatarFile?.[0]?.data
    if (!avatarFile || !Array.isArray(avatarFile) || !avatarData) {
        return yuzuError(event, ErrorCode.ImageUploadEmptyError)
    }
    if (!checkBufferSize(avatarData, 10)) {
        return yuzuError(event, ErrorCode.ImageSizeExceeded)
    }

    let res
    try {
        res = await resizeUserAvatar('avatar', avatarData, userInfo.uid)
    } catch (err) {
        return yuzuError(event, ErrorCode.UnknownImageUploadError)
    }
    if (!res) {
        return yuzuError(event, ErrorCode.UnknownImageUploadError)
    }
    if (typeof res === 'number') {
        return yuzuError(event, res)
    }
    const {avatarUrl} = res
    await UserModel.updateOne(
        {uid: userInfo.uid},
        {$set: {avatar: avatarUrl}}
    )
    return avatarUrl
})