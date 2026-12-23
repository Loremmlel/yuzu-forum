import {MessageAdminModel} from "~/server/models/messageAdmin";
import {UserModel} from "~/server/models/user";
import {MessageAdmin} from "~/types/api/messageAdmin";
import {ErrorCode} from "~/code&message/errorCode";

export default defineEventHandler(async (event) => {
    const userInfo = await getCookieTokenInfo(event)
    if (!userInfo) {
        return yuzuError(event, ErrorCode.LoginExpired, 205)
    }
    const uid = userInfo.uid

    const messageAdmin = await MessageAdminModel.find()
        .sort({maid: -1})
        .populate('user', 'uid name avatar', UserModel)
        .lean()

    return messageAdmin.map((message) => ({
        maid: message.maid,
        time: message.time,
        status: message.readBy?.includes(uid) ? 'read' : 'unread',
        content: message.content,
        admin: {
            uid: message.user[0].uid,
            name: message.user[0].name,
            avatar: message.user[0].avatar
        }
    }) as MessageAdmin)
})