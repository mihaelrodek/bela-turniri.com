package com.belaturniri.app

import com.google.android.gms.common.ConnectionResult
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class HmsDecisionsTest {

    @Test fun gmsPresentCodes() {
        assertTrue(isGmsUsable(ConnectionResult.SUCCESS))
        assertTrue(isGmsUsable(ConnectionResult.SERVICE_VERSION_UPDATE_REQUIRED))
        assertTrue(isGmsUsable(ConnectionResult.SERVICE_UPDATING))
    }

    @Test fun gmsAbsentCodes() {
        assertFalse(isGmsUsable(ConnectionResult.SERVICE_DISABLED))
        assertFalse(isGmsUsable(ConnectionResult.SERVICE_MISSING))
        assertFalse(isGmsUsable(ConnectionResult.SERVICE_INVALID))
        assertFalse(isGmsUsable(ConnectionResult.API_UNAVAILABLE))
        assertFalse(isGmsUsable(ConnectionResult.NETWORK_ERROR))
        assertFalse(isGmsUsable(-12345))
    }

    @Test fun documentedLiteralValues() {
        assertEquals(0, ConnectionResult.SUCCESS)
        assertEquals(1, ConnectionResult.SERVICE_MISSING)
        assertEquals(2, ConnectionResult.SERVICE_VERSION_UPDATE_REQUIRED)
        assertEquals(3, ConnectionResult.SERVICE_DISABLED)
        assertEquals(9, ConnectionResult.SERVICE_INVALID)
        assertEquals(18, ConnectionResult.SERVICE_UPDATING)
    }

    @Test fun forwardsWhenTitleOrBodyPresent() {
        assertTrue(shouldForwardNotification("T", "B"))
        assertTrue(shouldForwardNotification("T", null))
        assertTrue(shouldForwardNotification(null, "B"))
        assertTrue(shouldForwardNotification("T", ""))
        assertTrue(shouldForwardNotification("  ", "B"))
    }

    @Test fun silentWhenBothBlank() {
        assertFalse(shouldForwardNotification(null, null))
        assertFalse(shouldForwardNotification("", ""))
        assertFalse(shouldForwardNotification("  ", "\t\n"))
        assertFalse(shouldForwardNotification(null, " "))
        assertFalse(shouldForwardNotification("", null))
    }
}
