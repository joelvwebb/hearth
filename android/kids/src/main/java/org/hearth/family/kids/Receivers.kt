package org.hearth.family.kids

import android.app.admin.DeviceAdminReceiver
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Lets Hearth Kids be the phone's device owner, which is what makes the restrictions real. */
class AdminReceiver : DeviceAdminReceiver()

/** Starts the watcher again after a restart. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) { if (Guard.owner(ctx) || Guard.session(ctx) != null) GuardService.start(ctx) }
}
