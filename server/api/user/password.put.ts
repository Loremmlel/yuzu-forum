import {isValidPassword} from "~/utils/validate";
import {UserUpdatePasswordRequestData} from "~/types/api/user";
import {UserModel} from "~/server/models/user";
import {compare, hash} from "bcrypt";
import {ErrorCode} from "~/code&message/errorCode";
import {ReturnMessage} from "~/code&message/returnMessage";

export default defineEventHandler(async (event) => {
    const {oldPassword, newPassword}: UserUpdatePasswordRequestData = await readBody(event)
    if (!isValidPassword(oldPassword) || !isValidPassword(newPassword)) {
        return yuzuError(event, ErrorCode.InvalidPasswordFormat)
    }
    const userInfo = await getCookieTokenInfo(event)
    if (!userInfo) {
        return yuzuError(event, ErrorCode.LoginExpired, 205)
    }
    const uid = userInfo.uid
    const user = await UserModel.findOne({uid})
    if (!user) {
        return yuzuError(event, ErrorCode.UserNotFound)
    }
    const isPasswordCorrect = await compare(oldPassword, user.password)
    if (!isPasswordCorrect) {
        return yuzuError(event, ErrorCode.UserPasswordIncorrect)
    }
    const hashedPassword = await hash(newPassword, 10)
    await UserModel.updateOne({uid}, {$set: {password: hashedPassword}})
    await useStorage('redis').removeItem(`refreshToken:${uid}`)
    deleteCookie(event, 'yzforum-refresh-token')
    return ReturnMessage.UpdatePassword
})