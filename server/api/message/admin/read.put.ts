import {MessageAdminModel} from "~/server/models/messageAdmin";
import {ErrorCode} from "~/code&message/errorCode";
import {ReturnMessage} from "~/code&message/returnMessage";

export default defineEventHandler(async (event) => {
    const userInfo = await getCookieTokenInfo(event)
    if (!userInfo) {
        return yuzuError(event, ErrorCode.LoginExpired, 205)
    }

    const uid = userInfo.uid
    await MessageAdminModel.updateMany(
        {readBy: {$ne: uid}},
        {$addToSet: {readBy: uid}}
    )
    return ReturnMessage.ReadAllAdminMessage
})