package com.belaturniri.app

import android.os.Bundle
import android.util.Log
import com.huawei.hms.push.HmsMessageService
import com.huawei.hms.push.RemoteMessage
import org.json.JSONObject

/**
 * HMS twin of BelaMessagingService (docs/HUAWEI.md §4.2). Huawei Push Kit
 * delivers com.huawei.push.action.MESSAGING_EVENT here on phones without
 * Google services; FCM phones never see it.
 *
 *  - onNewToken → HmsPushPlugin "tokenReceived" (JS re-registers the device).
 *  - "bela_live_update" data messages → LiveUpdateMessages, the same renderer
 *    the FCM path uses. Best-effort on HMS: EMUI may hold data messages while
 *    the app is killed unless AGC grants high priority (§3).
 *  - anything else is a notification the backend sent with
 *    foreground_show=false, which EMUI hands to us instead of the shade while
 *    the app is in the foreground → HmsPushPlugin "notificationReceived" (JS
 *    shows the same toast as for FCM). The backend mirrors title/body into
 *    the data map. With no live plugin (no WebView) the event is dropped.
 */
class BelaHmsMessageService : HmsMessageService() {

    override fun onNewToken(token: String?, bundle: Bundle?) {
        if (token.isNullOrEmpty()) return
        HmsPushPlugin.onNewToken(token)
    }

    override fun onMessageReceived(message: RemoteMessage?) {
        if (message == null) return
        val data = dataOf(message)

        if (data["type"] == "bela_live_update") {
            LiveUpdateMessages.handle(applicationContext, data)
            return
        }

        // Silent wake-up pushes have no title/body; forwarding them would show an empty toast.
        if (!shouldForwardNotification(data["title"], data["body"])) return
        HmsPushPlugin.onNotification(data["title"], data["body"], data)
    }

    /**
     * dataOfMap parses `data` only when it is a flat JSON object; fall back to
     * parsing it ourselves (values stringified) so nothing is silently lost.
     */
    private fun dataOf(message: RemoteMessage): Map<String, String> {
        val map = try {
            message.dataOfMap
        } catch (e: Exception) {
            null
        }
        if (!map.isNullOrEmpty()) return map

        val raw = message.data
        if (raw.isNullOrBlank()) return emptyMap()
        return try {
            val json = JSONObject(raw)
            buildMap {
                for (key in json.keys()) {
                    if (!json.isNull(key)) put(key, json.get(key).toString())
                }
            }
        } catch (e: Exception) {
            Log.w(HmsPushPlugin.TAG, "HMS message data is not a JSON object")
            emptyMap()
        }
    }
}

/** A non-live HMS message is shown only when it carries a title or a body. */
internal fun shouldForwardNotification(title: String?, body: String?): Boolean =
    !(title.isNullOrBlank() && body.isNullOrBlank())
