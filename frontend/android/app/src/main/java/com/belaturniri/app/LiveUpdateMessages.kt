package com.belaturniri.app

import android.content.Context
import org.json.JSONObject

/**
 * Renders a "bela_live_update" data message — the background/killed-app half
 * of the live game update contract — whichever push transport carried it:
 * FCM (BelaMessagingService) or Huawei Push Kit (BelaHmsMessageService).
 * Callers have already checked `data["type"] == "bela_live_update"`.
 */
object LiveUpdateMessages {

    fun handle(context: Context, data: Map<String, String>) {
        val state = data["state"]?.let { stateJson ->
            try {
                LiveGameState.fromJson(JSONObject(stateJson))
            } catch (e: Exception) {
                null
            }
        }

        if (data["event"] == "end") {
            // A remote "end" may legitimately carry no state (the server just
            // wants the ongoing notification gone). end() cancels by roomId in
            // that case rather than returning and leaving it stuck.
            LiveGameNotification.end(context, state, data["roomId"])
            return
        }

        // A non-end push with no usable state is simply nothing to draw.
        // fromForeground stays false: this can arrive with the app killed,
        // and starting a background service there throws on API 26+.
        LiveGameNotification.render(context, state ?: return)
    }
}
