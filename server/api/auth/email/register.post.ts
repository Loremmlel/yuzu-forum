import {RegisterCaptchaRequestData} from "~/types/api/auth";
import {escapeRegExp, isValidEmail, isValidName} from "~/utils/validate";
import {yuzuError} from "~/server/utils/YuzuError";
import {UserModel} from "~/server/models/user";
import {sendCaptchaEmail} from "~/server/utils/SendCaptchaEmail";
import {ErrorCode} from "~/code&message/errorCode";
import {ReturnMessage} from "~/code&message/returnMessage";

export default defineEventHandler(async (event) => {
    const {name, email}: RegisterCaptchaRequestData = await readBody(event)
    if (!isValidEmail(email)) {
        return yuzuError(event, ErrorCode.InvalidEmailFormat)
    }
    if (typeof name !== 'string' || !isValidName(name)) {
        return yuzuError(event, ErrorCode.InvalidUserCredentials)
    }
    const usernameCount = await UserModel.countDocuments({
        name: {$regex: new RegExp('^' + escapeRegExp(name) + '$', 'i')}
    })
    if (usernameCount > 0) {
        return yuzuError(event, ErrorCode.UsernameAlreadyRegistered)
    }
    const emailCount = await UserModel.countDocuments({email})
    if (emailCount > 0) {
        return yuzuError(event, ErrorCode.EmailAlreadyRegistered)
    }
    const result = await sendCaptchaEmail(event, email, 'register')

    if (result !== ErrorCode.NoError) {
        return yuzuError(event, result)
    }

    return ReturnMessage.RegisterVerificationCodeSend
})