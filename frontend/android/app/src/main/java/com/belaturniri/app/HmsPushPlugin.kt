package com.belaturniri.app

import android.Manifest
import android.os.Build
import android.util.Log
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import com.google.android.gms.common.GoogleApiAvailability
import com.huawei.agconnect.AGConnectOptionsBuilder
import com.huawei.hms.aaid.HmsInstanceId
import com.huawei.hms.api.HuaweiApiAvailability
import com.huawei.hms.common.ApiException
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors

/**
 * Huawei Push Kit (HMS) transport for phones without Google Mobile Services
 * (docs/HUAWEI.md §4.2). One APK carries both FCM and HMS (D1); JS asks
 * isAvailable() once and picks FCM when GMS is there, Push Kit only when it
 * is not (D2) — so on every Google phone this plugin is just a probe.
 *
 * Contract (src/platform/hmsPushPlugin.ts codes against exactly this):
 *  - isAvailable()        → { gms, hms }, never rejects.
 *  - check/requestPermissions() → { notifications } (POST_NOTIFICATIONS,
 *    "granted" below API 33 where it is not a runtime permission).
 *  - getToken()           → { token: string | null }; rejects "UNAVAILABLE"
 *    when HMS Core is missing or agconnect-services.json was not bundled.
 *  - deleteToken()        → {} always.
 *  - events tokenReceived { token } / notificationReceived { title?, body?, data }
 *    relayed from BelaHmsMessageService through [instance].
 *
 * Tokens are never logged — only HMS status codes.
 */
@CapacitorPlugin(
    name = "BelaHmsPush",
    permissions = [
        Permission(alias = HmsPushPlugin.NOTIFICATIONS, strings = [Manifest.permission.POST_NOTIFICATIONS]),
    ],
)
class HmsPushPlugin : Plugin() {

    companion object {
        const val TAG = "BelaHmsPush"
        const val NOTIFICATIONS = "notifications"
        const val TOKEN_RECEIVED_EVENT = "tokenReceived"
        const val NOTIFICATION_RECEIVED_EVENT = "notificationReceived"
        private const val TOKEN_SCOPE = "HCM"
        private const val ERROR_UNAVAILABLE = "UNAVAILABLE"

        /**
         * The live plugin, for BelaHmsMessageService (a system-instantiated
         * component with no bridge of its own). Null while no WebView is up —
         * the service then drops the event, as there is no JS to receive it;
         * the next getToken() / app start picks the state up again.
         */
        @Volatile
        var instance: HmsPushPlugin? = null
            private set

        fun onNewToken(token: String) {
            instance?.emitToken(token)
        }

        fun onNotification(title: String?, body: String?, data: Map<String, String>) {
            instance?.emitNotification(title, body, data)
        }
    }

    // getToken/deleteToken are blocking network calls in the HMS SDK and must
    // stay off the main thread; one serial worker keeps them ordered.
    private var worker: ExecutorService? = null

    override fun load() {
        worker = Executors.newSingleThreadExecutor()
        instance = this
    }

    override fun handleOnDestroy() {
        if (instance === this) instance = null
        worker?.shutdown()
        worker = null
        super.handleOnDestroy()
    }

    @PluginMethod
    fun isAvailable(call: PluginCall) {
        val result = JSObject()
        result.put("gms", gmsAvailable())
        result.put("hms", hmsAvailable())
        call.resolve(result)
    }

    @PluginMethod
    override fun checkPermissions(call: PluginCall) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            call.resolve(JSObject().put(NOTIFICATIONS, "granted"))
        } else {
            super.checkPermissions(call)
        }
    }

    @PluginMethod
    override fun requestPermissions(call: PluginCall) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            call.resolve(JSObject().put(NOTIFICATIONS, "granted"))
        } else if (getPermissionState(NOTIFICATIONS) == PermissionState.GRANTED) {
            checkPermissions(call)
        } else {
            requestPermissionForAlias(NOTIFICATIONS, call, "permissionsCallback")
        }
    }

    @PermissionCallback
    private fun permissionsCallback(call: PluginCall) {
        checkPermissions(call)
    }

    @PluginMethod
    fun getToken(call: PluginCall) {
        if (!hmsAvailable()) {
            call.reject("HMS Core is not available on this device", ERROR_UNAVAILABLE)
            return
        }
        val appId = readAppId()
        if (appId == null) {
            call.reject("agconnect-services.json is missing or has no client/app_id", ERROR_UNAVAILABLE)
            return
        }
        runOnWorker {
            try {
                val token = HmsInstanceId.getInstance(context).getToken(appId, TOKEN_SCOPE)
                // An empty token is legitimate on old EMUI: it then arrives
                // later through onNewToken → tokenReceived.
                call.resolve(JSObject().put("token", if (token.isNullOrEmpty()) JSObject.NULL else token))
            } catch (e: ApiException) {
                Log.w(TAG, "getToken failed, HMS status ${e.statusCode}")
                call.resolve(JSObject().put("token", JSObject.NULL))
            } catch (e: Throwable) {
                Log.w(TAG, "getToken failed: ${e.javaClass.simpleName}")
                call.resolve(JSObject().put("token", JSObject.NULL))
            }
        }
    }

    @PluginMethod
    fun deleteToken(call: PluginCall) {
        val appId = readAppId()
        if (appId == null || !hmsAvailable()) {
            call.resolve()
            return
        }
        runOnWorker {
            try {
                HmsInstanceId.getInstance(context).deleteToken(appId, TOKEN_SCOPE)
            } catch (e: ApiException) {
                Log.w(TAG, "deleteToken failed, HMS status ${e.statusCode}")
            } catch (e: Throwable) {
                Log.w(TAG, "deleteToken failed: ${e.javaClass.simpleName}")
            }
            call.resolve()
        }
    }

    internal fun emitToken(token: String) {
        notifyListeners(TOKEN_RECEIVED_EVENT, JSObject().put("token", token))
    }

    internal fun emitNotification(title: String?, body: String?, data: Map<String, String>) {
        val result = JSObject()
        if (title != null) result.put("title", title)
        if (body != null) result.put("body", body)
        val dataObj = JSObject()
        for ((k, v) in data) dataObj.put(k, v)
        result.put("data", dataObj)
        notifyListeners(NOTIFICATION_RECEIVED_EVENT, result)
    }

    // Falls back to a one-off thread if the executor is gone (a call racing
    // handleOnDestroy) so the JS promise always settles.
    private fun runOnWorker(task: () -> Unit) {
        try {
            worker?.takeUnless { it.isShutdown }?.execute(task) ?: Thread(task, TAG).start()
        } catch (e: java.util.concurrent.RejectedExecutionException) {
            Thread(task, TAG).start()
        }
    }

    /** null when agconnect-services.json was not bundled (D8) or is incomplete. */
    private fun readAppId(): String? = try {
        AGConnectOptionsBuilder().build(context).getString("client/app_id")?.takeIf { it.isNotBlank() }
    } catch (e: Throwable) {
        null
    }

    // Each probe is wrapped in Throwable: a stripped or mismatched SDK fails
    // with NoClassDefFoundError/LinkageError, which must read as "absent".
    // Play services that are installed but need an update, or are updating right
    // now, are still "present": the user can resolve it and FCM / Google sign-in
    // are the right transport. SERVICE_DISABLED is deliberately absent (a disabled
    // Play services cannot deliver FCM), as are SERVICE_MISSING / SERVICE_INVALID.
    private fun gmsAvailable(): Boolean = try {
        val result = GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(context)
        isGmsUsable(result)
    } catch (e: Throwable) {
        false
    }

    private fun hmsAvailable(): Boolean = try {
        HuaweiApiAvailability.getInstance().isHuaweiMobileServicesAvailable(context) ==
            com.huawei.hms.api.ConnectionResult.SUCCESS
    } catch (e: Throwable) {
        false
    }
}

/** Pure decision behind gmsAvailable(): which GoogleApiAvailability result codes count as "Play services present". */
internal fun isGmsUsable(code: Int): Boolean =
    code == com.google.android.gms.common.ConnectionResult.SUCCESS ||
        code == com.google.android.gms.common.ConnectionResult.SERVICE_VERSION_UPDATE_REQUIRED ||
        code == com.google.android.gms.common.ConnectionResult.SERVICE_UPDATING
