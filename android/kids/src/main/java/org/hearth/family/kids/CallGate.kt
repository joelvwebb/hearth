package org.hearth.family.kids

import android.telecom.Call
import android.telecom.CallScreeningService

/** Rejects calls to and from anyone who is not on the parent's list. Needs Android's call screening role (the setup script grants it). */
class CallGate : CallScreeningService() {
    override fun onScreenCall(details: Call.Details) {
        val number = details.handle?.schemeSpecificPart
        val r = CallResponse.Builder()
        if (!Guard.callAllowed(applicationContext, number)) r.setDisallowCall(true).setRejectCall(true).setSkipNotification(true)
        respondToCall(details, r.build())
    }
}
