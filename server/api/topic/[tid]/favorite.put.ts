import {TopicModel} from "~/server/models/topic";
import mongoose from "mongoose";
import {UserModel} from "~/server/models/user";
import {createDeduplicatedMessage} from "~/server/utils/message";
import {ErrorCode} from "~/code&message/errorCode";
import {ReturnMessage} from "~/code&message/returnMessage";

async function updateTopicFavorite(uid: number, tid: number): Promise<ErrorCode> {
    const topic = await TopicModel.findOne({tid})
    if (!topic) {
        return ErrorCode.TopicNotFound
    }
    const isFavoriteTopic = topic.favorites.includes(uid)
    const pointAmount = isFavoriteTopic ? -1 : 1

    const session = await mongoose.startSession()
    session.startTransaction()
    try {
        const updated = await TopicModel.updateOne(
            {tid, favorites: isFavoriteTopic ? uid : {$ne: uid}},
            {[isFavoriteTopic ? '$pull' : '$addToSet']: {favorites: uid}}
        )
        if (updated.modifiedCount === 0) {
            await session.abortTransaction()
            return ErrorCode.NoError
        }
        await UserModel.updateOne(
            {uid},
            {[isFavoriteTopic ? '$pull' : '$addToSet']: {favoriteTopic: tid}}
        )
        if (uid !== topic.uid) {
            await UserModel.updateOne(
                {uid: topic.uid},
                {$inc: {point: pointAmount}}
            )

            if (!isFavoriteTopic) {
                await createDeduplicatedMessage(
                    uid,
                    topic.uid,
                    'favorite',
                    topic?.content.slice(0, 233) ?? '',
                    tid,
                    0
                )
            }
        }

        await session.commitTransaction()
        return ErrorCode.NoError
    } catch (err) {
        await session.abortTransaction()
        throw err
    } finally {
        await session.endSession()
    }
}

export default defineEventHandler(async (event) => {
    const tid = getRouterParam(event, 'tid')
    if (!tid) {
        return yuzuError(event, ErrorCode.TopicIdReadFailed)
    }

    const userInfo = await getCookieTokenInfo(event)
    if (!userInfo) {
        return yuzuError(event, ErrorCode.LoginExpired, 205)
    }

    const result = await updateTopicFavorite(userInfo.uid, Number(tid))
    if (result !== ErrorCode.NoError) {
        return yuzuError(event, result)
    }
    return ReturnMessage.FavoriteTopic
})