import {UserModel} from "~/server/models/user";
import {checkBufferSize} from "~/server/utils/checkBufferSize";
import {GameModel} from "~/server/models/game";
import mongoose from "mongoose";
import {saveGameBanner} from "~/server/api/game/utils/saveGameBanner";
import {GameHistoryModel} from "~/server/models/gameHistory";
import {ErrorCode} from "~/code&message/errorCode";
import {ReturnMessage} from "~/code&message/returnMessage";

export default defineEventHandler(async (event) => {
    const gid = getRouterParam(event, 'gid')
    if (!gid) {
        return yuzuError(event, ErrorCode.GameIdReadFailed)
    }

    const userInfo = await getCookieTokenInfo(event)
    if (!userInfo) {
        return yuzuError(event, ErrorCode.LoginExpired, 205)
    }
    const user = await UserModel.findOne({uid: userInfo.uid}).lean()
    if (!user) {
        return yuzuError(event, ErrorCode.UserNotFound)
    }

    const game = await GameModel.findOne({gid, status: {$ne: 1}}).lean()
    if (!game) {
        return yuzuError(event, ErrorCode.GameNotFound)
    }

    if (userInfo.uid !== game.uid && user.roles < 2) {
        return yuzuError(event, ErrorCode.InvalidGameGID)
    }

    const contentLength = Number(getHeader(event, 'content-length') ?? 0)
    if (Number.isFinite(contentLength) && contentLength > 11 * 1024 * 1024) {
        return yuzuError(event, ErrorCode.ImageSizeExceeded)
    }

    const bannerFile = await readMultipartFormData(event)
    const bannerData = bannerFile?.[0]?.data
    if (!bannerFile || !Array.isArray(bannerFile) || !bannerData) {
        return yuzuError(event, ErrorCode.ImageUploadEmptyError)
    }
    if (!checkBufferSize(bannerData, 10)) {
        return yuzuError(event, ErrorCode.ImageSizeExceeded)
    }

    const session = await mongoose.startSession()
    session.startTransaction()
    try {
        const res = await saveGameBanner(bannerData, Number(gid))
        if (!res) {
            return yuzuError(event, ErrorCode.UnknownImageUploadError)
        }
        if (typeof res === 'number') {
            return yuzuError(event, res)
        }

        await GameModel.updateOne(
            {gid},
            {$set: {banner: res.url}}
        )
        await GameHistoryModel.create({
            gid: Number(gid),
            uid: userInfo.uid,
            time: Date.now(),
            action: 'updated',
            type: 'banner',
            content: ''
        })
        await session.commitTransaction()
        return ReturnMessage.UpdateGameBanner
    } catch (err) {
        await session.abortTransaction()
        throw err
    } finally {
        await session.endSession()
    }
})